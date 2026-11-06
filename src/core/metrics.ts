import {
  BalanceOT,
  ItemOrdenCompra,
  ItemRequerimiento,
  ItemSalidaAlmacen,
  MetricasGerenciales,
} from '@/domain/types';
import { conciliarOt, normalizarCodigo } from './matcher';

/**
 * Concilia todas las OTs encontradas en requerimientos, órdenes de compra y salidas de almacén.
 */
export function conciliarTodasLasOts(
  todosRqs: ItemRequerimiento[],
  todasOcs: ItemOrdenCompra[],
  salidasAlmacen: ItemSalidaAlmacen[] = []
): BalanceOT[] {
  const codigosOts = new Set<string>();

  for (const rq of todosRqs) {
    const ot = normalizarCodigo(rq.otCc);
    if (ot) codigosOts.add(ot);
  }

  for (const oc of todasOcs) {
    const ot = normalizarCodigo(oc.ccOt);
    if (ot) codigosOts.add(ot);
  }

  for (const s of salidasAlmacen) {
    const ot = normalizarCodigo(s.ot);
    if (ot) codigosOts.add(ot);
  }

  const balances: BalanceOT[] = [];

  for (const ot of codigosOts) {
    balances.push(conciliarOt(ot, todosRqs, todasOcs, salidasAlmacen));
  }

  // Ordenar OTs por criticidad: primero SIN ATENCION, luego EN PROCESO, finalmente COMPLETA
  const pesoEstado = {
    'SIN ATENCION': 1,
    'EN PROCESO': 2,
    COMPLETA: 3,
  };

  balances.sort((a, b) => {
    const diff = pesoEstado[a.estadoOt] - pesoEstado[b.estadoOt];
    if (diff !== 0) return diff;
    return a.codigoOt.localeCompare(b.codigoOt);
  });

  return balances;
}

/**
 * Filtra los conjuntos de datos de RQ, OC y Almacén por rango de fechas (YYYY-MM-DD).
 */
export function filtrarPorRangoFechas(
  rqs: ItemRequerimiento[],
  ocs: ItemOrdenCompra[],
  fechaInicio?: string,
  fechaFin?: string,
  salidasAlmacen: ItemSalidaAlmacen[] = []
): {
  rqsFiltrados: ItemRequerimiento[];
  ocsFiltradas: ItemOrdenCompra[];
  salidasFiltradas: ItemSalidaAlmacen[];
} {
  let rqsFiltrados = rqs;
  let ocsFiltradas = ocs;
  let salidasFiltradas = salidasAlmacen;

  if (fechaInicio) {
    rqsFiltrados = rqsFiltrados.filter((r) => !r.fechaRq || r.fechaRq >= fechaInicio);
    ocsFiltradas = ocsFiltradas.filter((o) => !o.fechaEmision || o.fechaEmision >= fechaInicio);
    salidasFiltradas = salidasFiltradas.filter(
      (s) => !s.fechaMovimiento || s.fechaMovimiento >= fechaInicio
    );
  }

  if (fechaFin) {
    rqsFiltrados = rqsFiltrados.filter((r) => !r.fechaRq || r.fechaRq <= fechaFin);
    ocsFiltradas = ocsFiltradas.filter((o) => !o.fechaEmision || o.fechaEmision <= fechaFin);
    salidasFiltradas = salidasFiltradas.filter(
      (s) => !s.fechaMovimiento || s.fechaMovimiento <= fechaFin
    );
  }

  return { rqsFiltrados, ocsFiltradas, salidasFiltradas };
}

/**
 * Calcula los indicadores consolidados para el Dashboard Gerencial (Nivel Resumen)
 */
export function calcularMetricasGerenciales(
  rqs: ItemRequerimiento[],
  ocs: ItemOrdenCompra[],
  salidasAlmacen: ItemSalidaAlmacen[] = []
): MetricasGerenciales {
  const balances = conciliarTodasLasOts(rqs, ocs, salidasAlmacen);

  let totalOtsCompletas = 0;
  let totalOtsEnProceso = 0;
  let totalOtsSinAtencion = 0;
  let totalSkusRequeridos = 0;
  let totalSkusComprados = 0;

  for (const b of balances) {
    if (b.estadoOt === 'COMPLETA') totalOtsCompletas++;
    else if (b.estadoOt === 'EN PROCESO') totalOtsEnProceso++;
    else if (b.estadoOt === 'SIN ATENCION') totalOtsSinAtencion++;

    totalSkusRequeridos += b.totalSkusRequeridos;
    totalSkusComprados += b.totalSkusAtendidosCompletos;
  }

  const porcentajeCoberturaGlobal =
    totalSkusRequeridos > 0
      ? Math.round((totalSkusComprados / totalSkusRequeridos) * 100)
      : 100;

  let montoTotalSoles = 0;
  let montoTotalDolares = 0;

  for (const oc of ocs) {
    const subtotal = (Number(oc.cantidad) || 0) * (Number(oc.precio) || 0);
    if (oc.moneda === 'DOLARES') {
      montoTotalDolares += subtotal;
    } else {
      montoTotalSoles += subtotal;
    }
  }

  return {
    totalOts: balances.length,
    totalOtsCompletas,
    totalOtsEnProceso,
    totalOtsSinAtencion,
    totalSkusRequeridos,
    totalSkusComprados,
    porcentajeCoberturaGlobal,
    montoTotalSoles: Math.round(montoTotalSoles * 100) / 100,
    montoTotalDolares: Math.round(montoTotalDolares * 100) / 100,
  };
}
