import {
  BarraGanttOT,
  EstadoPlazoCalculado,
  MacroEtapaOT,
  MetricasSeguimientoOT,
  ModoFiltroFechaOT,
  RegistroSeguimientoOT,
  SegmentoGantt,
  SeguimientoOTProcesado,
  TipoSegmentoGantt,
} from '@/domain/types';

const MS_POR_DIA = 86_400_000;
const DIAS_UMBRAL_POR_VENCER = 2;

const ESTADOS_CERRADOS_NORMALIZADOS = new Set([
  'completado',
  'liquidado/facturado',
  'anulado',
  'devolucion',
  'devolución',
  'no aprobado',
]);

const ESTADOS_ENTREGA_EVALUABLE = new Set([
  'completado',
  'liquidado/facturado',
]);

export function getFechaHoyLocal(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function parseIsoUtcMs(fecha?: string): number | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const [y, m, d] = fecha.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Retorna la diferencia en días calendario (fechaA - fechaB).
 */
export function diffDiasCalendario(fechaA?: string, fechaB?: string): number | null {
  const msA = parseIsoUtcMs(fechaA);
  const msB = parseIsoUtcMs(fechaB);
  if (msA === null || msB === null) return null;
  return Math.round((msA - msB) / MS_POR_DIA);
}

export function clasificarMacroEtapa(estadoEfectivo: string): MacroEtapaOT {
  const norm = estadoEfectivo.trim().toLowerCase();

  if (norm === 'en garantía' || norm === 'en garantia') {
    return 'GARANTIA';
  }
  if (ESTADOS_CERRADOS_NORMALIZADOS.has(norm)) {
    return 'CERRADA';
  }
  if (norm === 'en reparación' || norm === 'en reparacion') {
    return 'EN_REPARACION';
  }
  if (
    norm === 'en cotizacion' ||
    norm === 'en cotización' ||
    norm === 'espera v.b. comercial' ||
    norm === 'v.b comercial'
  ) {
    return 'ESPERA_APROBACION';
  }
  return 'RECEPCION_EVALUACION';
}

export function procesarSeguimientoOt(
  registro: RegistroSeguimientoOT,
  fechaReferencia: string = getFechaHoyLocal()
): SeguimientoOTProcesado {
  const normEstado = registro.estadoEfectivo.trim().toLowerCase();
  const estaCerrada = ESTADOS_CERRADOS_NORMALIZADOS.has(normEstado);
  const macroEtapa = clasificarMacroEtapa(registro.estadoEfectivo);

  const diasEnTaller = registro.fechaIngreso
    ? diffDiasCalendario(fechaReferencia, registro.fechaIngreso)
    : null;

  let estadoPlazoCalculado: EstadoPlazoCalculado;
  let diasAtraso = 0;
  let diasRestantes: number | null = null;

  if (estaCerrada) {
    if (!ESTADOS_ENTREGA_EVALUABLE.has(normEstado)) {
      estadoPlazoCalculado = 'CERRADA_OTRO';
    } else {
      const fechaRealEntrega = registro.fechaDespacho || registro.fechaTermino;
      const diffEntrega = diffDiasCalendario(fechaRealEntrega, registro.fechaPorEntregar);

      if (diffEntrega !== null) {
        if (diffEntrega > 0) {
          estadoPlazoCalculado = 'ENTREGADA_FUERA_FECHA';
          diasAtraso = diffEntrega;
        } else {
          estadoPlazoCalculado = 'ENTREGADA_A_TIEMPO';
        }
      } else {
        const plazoExcel = (registro.estadoPlazoExcel ?? '').toLowerCase();
        if (plazoExcel.includes('fuera de fecha')) {
          estadoPlazoCalculado = 'ENTREGADA_FUERA_FECHA';
        } else if (plazoExcel.includes('en plazo') || plazoExcel.includes('en fecha')) {
          estadoPlazoCalculado = 'ENTREGADA_A_TIEMPO';
        } else {
          estadoPlazoCalculado = 'CERRADA_OTRO';
        }
      }
    }
  } else if (!registro.fechaPorEntregar) {
    estadoPlazoCalculado = 'SIN_FECHA_ENTREGA';
  } else {
    const diff = diffDiasCalendario(registro.fechaPorEntregar, fechaReferencia);
    diasRestantes = diff;
    if (diff === null) {
      estadoPlazoCalculado = 'SIN_FECHA_ENTREGA';
    } else if (diff < 0) {
      estadoPlazoCalculado = 'RETRASADA';
      diasAtraso = Math.abs(diff);
    } else if (diff <= DIAS_UMBRAL_POR_VENCER) {
      estadoPlazoCalculado = 'POR_VENCER';
    } else {
      estadoPlazoCalculado = 'EN_PLAZO';
    }
  }

  return {
    ...registro,
    macroEtapa,
    estaCerrada,
    estadoPlazoCalculado,
    diasAtraso,
    diasRestantes,
    diasEnTaller,
  };
}

export function procesarTodosSeguimientos(
  registros: RegistroSeguimientoOT[],
  fechaReferencia: string = getFechaHoyLocal()
): SeguimientoOTProcesado[] {
  return registros.map((r) => procesarSeguimientoOt(r, fechaReferencia));
}

export function calcularMetricasSeguimientoOt(
  procesados: SeguimientoOTProcesado[]
): MetricasSeguimientoOT {
  const conteoPorMacroEtapa: Record<MacroEtapaOT, number> = {
    RECEPCION_EVALUACION: 0,
    ESPERA_APROBACION: 0,
    EN_REPARACION: 0,
    GARANTIA: 0,
    CERRADA: 0,
  };

  let totalActivas = 0;
  let totalCerradas = 0;
  let totalRetrasadas = 0;
  let totalPorVencer = 0;
  let totalEnPlazo = 0;
  let totalSinFechaEntrega = 0;
  let totalGarantias = 0;
  let totalSinAprobacion = 0;

  let sumaDiasAtrasoActivas = 0;
  let maxDiasAtraso = 0;

  let cerradasATiempo = 0;
  let cerradasEvaluables = 0;

  for (const item of procesados) {
    conteoPorMacroEtapa[item.macroEtapa] += 1;

    if (item.esGarantia) {
      totalGarantias += 1;
    }

    if (item.estaCerrada) {
      totalCerradas += 1;
      if (item.estadoPlazoCalculado === 'ENTREGADA_A_TIEMPO') {
        cerradasATiempo += 1;
        cerradasEvaluables += 1;
      } else if (item.estadoPlazoCalculado === 'ENTREGADA_FUERA_FECHA') {
        cerradasEvaluables += 1;
      }
    } else {
      totalActivas += 1;
      if (!item.fechaAprobacion) {
        totalSinAprobacion += 1;
      }
      switch (item.estadoPlazoCalculado) {
        case 'RETRASADA':
          totalRetrasadas += 1;
          sumaDiasAtrasoActivas += item.diasAtraso;
          if (item.diasAtraso > maxDiasAtraso) {
            maxDiasAtraso = item.diasAtraso;
          }
          break;
        case 'POR_VENCER':
          totalPorVencer += 1;
          break;
        case 'EN_PLAZO':
          totalEnPlazo += 1;
          break;
        case 'SIN_FECHA_ENTREGA':
          totalSinFechaEntrega += 1;
          break;
      }
    }
  }

  const promedioDiasAtraso =
    totalRetrasadas > 0
      ? Number((sumaDiasAtrasoActivas / totalRetrasadas).toFixed(1))
      : 0;

  const porcentajeCumplimientoOtd =
    cerradasEvaluables > 0
      ? Number(((cerradasATiempo / cerradasEvaluables) * 100).toFixed(1))
      : 0;

  return {
    totalOts: procesados.length,
    totalActivas,
    totalCerradas,
    totalRetrasadas,
    totalPorVencer,
    totalEnPlazo,
    totalSinFechaEntrega,
    totalGarantias,
    totalSinAprobacion,
    promedioDiasAtraso,
    maxDiasAtraso,
    porcentajeCumplimientoOtd,
    conteoPorMacroEtapa,
  };
}

/**
 * Suma (o resta) días calendario a una fecha ISO YYYY-MM-DD.
 */
export function sumarDiasIso(fechaIso: string, dias: number): string {
  const ms = parseIsoUtcMs(fechaIso);
  if (ms === null) return fechaIso;
  const d = new Date(ms + dias * MS_POR_DIA);
  return d.toISOString().slice(0, 10);
}

function obtenerIntervaloOt(
  item: SeguimientoOTProcesado,
  fechaReferencia: string
): { inicio: string; fin: string } | null {
  const candidatosInicio = [
    item.fechaIngreso,
    item.fechaAprobacion,
    item.fechaPorEntregar,
  ].filter((f): f is string => Boolean(f && /^\d{4}-\d{2}-\d{2}$/.test(f)));

  if (candidatosInicio.length === 0) return null;

  const inicio = item.fechaIngreso || candidatosInicio.sort()[0];

  const finCandidatos = [
    item.fechaDespacho,
    item.fechaTermino,
    item.fechaPorEntregar,
    !item.estaCerrada ? fechaReferencia : undefined,
    inicio,
  ].filter((f): f is string => Boolean(f && /^\d{4}-\d{2}-\d{2}$/.test(f)));

  const finReal = item.estaCerrada
    ? item.fechaDespacho || item.fechaTermino || item.fechaPorEntregar || inicio
    : finCandidatos.sort()[finCandidatos.length - 1];

  return inicio <= finReal ? { inicio, fin: finReal } : { inicio: finReal, fin: inicio };
}

/**
 * Filtra una lista procesada de OTs según rango de fechas y modo.
 */
export function filtrarSeguimientosPorRango(
  items: SeguimientoOTProcesado[],
  fechaInicio?: string,
  fechaFin?: string,
  modo: ModoFiltroFechaOT = 'SOLAPAMIENTO',
  fechaReferencia: string = getFechaHoyLocal()
): SeguimientoOTProcesado[] {
  if (!fechaInicio && !fechaFin) return items;

  const desde = fechaInicio || '0000-01-01';
  const hasta = fechaFin || '9999-12-31';

  return items.filter((item) => {
    if (modo === 'INGRESO') {
      if (!item.fechaIngreso) return false;
      return item.fechaIngreso >= desde && item.fechaIngreso <= hasta;
    }
    if (modo === 'ENTREGA') {
      if (!item.fechaPorEntregar) return false;
      return item.fechaPorEntregar >= desde && item.fechaPorEntregar <= hasta;
    }
    const intervalo = obtenerIntervaloOt(item, fechaReferencia);
    if (!intervalo) return false;
    return intervalo.inicio <= hasta && intervalo.fin >= desde;
  });
}

/**
 * Resuelve la ventana temporal finita para el diagrama de Gantt.
 * Si falta algún extremo, usa por defecto [hoy - 15d, hoy + 15d].
 */
export function resolverVentanaGantt(
  fechaInicio?: string,
  fechaFin?: string,
  fechaReferencia: string = getFechaHoyLocal()
): { ventanaInicio: string; ventanaFin: string; totalDias: number } {
  const defaultInicio = sumarDiasIso(fechaReferencia, -15);
  const defaultFin = sumarDiasIso(fechaReferencia, 15);

  let ventanaInicio = fechaInicio || defaultInicio;
  let ventanaFin = fechaFin || defaultFin;

  if (ventanaInicio > ventanaFin) {
    const tmp = ventanaInicio;
    ventanaInicio = ventanaFin;
    ventanaFin = tmp;
  }

  const diff = diffDiasCalendario(ventanaFin, ventanaInicio);
  const totalDias = diff !== null && diff >= 0 ? diff + 1 : 1;

  return { ventanaInicio, ventanaFin, totalDias };
}

function construirSegmentoRecortado(
  tipo: TipoSegmentoGantt,
  segInicio: string,
  segFin: string,
  ventanaInicio: string,
  ventanaFin: string,
  totalDias: number
): SegmentoGantt | null {
  if (!segInicio || !segFin || segInicio > segFin) return null;
  if (segFin < ventanaInicio || segInicio > ventanaFin) return null;

  const inicio = segInicio < ventanaInicio ? ventanaInicio : segInicio;
  const fin = segFin > ventanaFin ? ventanaFin : segFin;

  const offsetDias = diffDiasCalendario(inicio, ventanaInicio) ?? 0;
  const duracionDias = (diffDiasCalendario(fin, inicio) ?? 0) + 1;

  return {
    tipo,
    inicio,
    fin,
    leftPct: Number(((offsetDias / totalDias) * 100).toFixed(4)),
    widthPct: Number(((duracionDias / totalDias) * 100).toFixed(4)),
  };
}

/**
 * Calcula las barras proporcionales (Espera, Compromiso, Retraso) de una OT dentro de la ventana Gantt.
 */
export function calcularBarraGanttOt(
  item: SeguimientoOTProcesado,
  ventanaInicio: string,
  ventanaFin: string,
  fechaReferencia: string = getFechaHoyLocal()
): BarraGanttOT | null {
  const intervalo = obtenerIntervaloOt(item, fechaReferencia);
  if (!intervalo) return null;
  if (intervalo.fin < ventanaInicio || intervalo.inicio > ventanaFin) return null;

  const totalDias = (diffDiasCalendario(ventanaFin, ventanaInicio) ?? 0) + 1;
  if (totalDias <= 0) return null;

  const segmentosCrudos: Array<{ tipo: TipoSegmentoGantt; inicio: string; fin: string }> = [];

  const inicioBase = item.fechaIngreso || item.fechaAprobacion || item.fechaPorEntregar;
  if (!inicioBase) return null;

  const aprobacionValida =
    item.fechaAprobacion && item.fechaAprobacion >= inicioBase
      ? item.fechaAprobacion
      : null;

  if (!item.fechaPorEntregar) {
    // OT sin fecha de entrega programada: tramo de espera desde ingreso hasta referencia/cierre
    const finEspera = item.estaCerrada
      ? item.fechaDespacho || item.fechaTermino || inicioBase
      : fechaReferencia >= inicioBase
      ? fechaReferencia
      : inicioBase;
    segmentosCrudos.push({ tipo: 'ESPERA', inicio: inicioBase, fin: finEspera });
  } else {
    let inicioCompromiso = inicioBase;

    if (aprobacionValida && aprobacionValida > inicioBase) {
      if (item.fechaPorEntregar > aprobacionValida) {
        segmentosCrudos.push({
          tipo: 'ESPERA',
          inicio: inicioBase,
          fin: aprobacionValida,
        });
        inicioCompromiso = sumarDiasIso(aprobacionValida, 1);
      } else {
        const finEspera = sumarDiasIso(aprobacionValida, -1);
        if (finEspera >= inicioBase) {
          segmentosCrudos.push({
            tipo: 'ESPERA',
            inicio: inicioBase,
            fin: finEspera,
          });
        }
        inicioCompromiso = aprobacionValida;
      }
    }

    if (item.fechaPorEntregar >= inicioCompromiso) {
      segmentosCrudos.push({
        tipo: 'COMPROMISO',
        inicio: inicioCompromiso,
        fin: item.fechaPorEntregar,
      });
    } else {
      // Caso borde: fechaPorEntregar previa a fechaIngreso (reingreso en garantía)
      segmentosCrudos.push({
        tipo: 'COMPROMISO',
        inicio: item.fechaPorEntregar,
        fin: item.fechaPorEntregar,
      });
    }

    // Tramo de retraso si venció y sigue activa, o si cerró fuera de fecha con fecha real posterior
    if (!item.estaCerrada && item.estadoPlazoCalculado === 'RETRASADA') {
      const inicioRetraso = sumarDiasIso(item.fechaPorEntregar, 1);
      if (fechaReferencia >= inicioRetraso) {
        segmentosCrudos.push({
          tipo: 'RETRASO',
          inicio: inicioRetraso,
          fin: fechaReferencia,
        });
      }
    } else if (
      item.estaCerrada &&
      item.estadoPlazoCalculado === 'ENTREGADA_FUERA_FECHA'
    ) {
      const fechaReal = item.fechaDespacho || item.fechaTermino;
      if (fechaReal && fechaReal > item.fechaPorEntregar) {
        segmentosCrudos.push({
          tipo: 'RETRASO',
          inicio: sumarDiasIso(item.fechaPorEntregar, 1),
          fin: fechaReal,
        });
      }
    }
  }

  const segmentos: SegmentoGantt[] = [];
  for (const seg of segmentosCrudos) {
    const recortado = construirSegmentoRecortado(
      seg.tipo,
      seg.inicio,
      seg.fin,
      ventanaInicio,
      ventanaFin,
      totalDias
    );
    if (recortado) {
      segmentos.push(recortado);
    }
  }

  if (segmentos.length === 0) return null;

  return {
    item,
    inicioReal: intervalo.inicio,
    finReal: intervalo.fin,
    segmentos,
  };
}
