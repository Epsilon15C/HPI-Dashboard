import { RegistroSeguimientoOT } from '@/domain/types';
import { normalizarFecha } from './parser';

function limpiarTexto(valor: unknown): string | undefined {
  if (valor === null || valor === undefined) return undefined;
  const texto = String(valor).trim();
  return texto.length > 0 ? texto : undefined;
}

/**
 * Normaliza fechas del reporte de Seguimiento OT, descartando fechas corruptas tipo 0000-00-00.
 */
export function normalizarFechaSeguimiento(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor).trim();
  if (!texto || texto.startsWith('0000-00-00') || texto.startsWith('00/00/0000')) {
    return '';
  }
  const normalizada = normalizarFecha(valor);
  if (!normalizada || normalizada.startsWith('0000-')) {
    return '';
  }
  return normalizada;
}

/**
 * Convierte una matriz bidimensional de Excel (sheet_to_json(..., { header: 1 }))
 * en objetos usando la fila real de cabeceras (donde aparecen "OT" y "Estado OT").
 */
export function extraerFilasDesdeHojaSeguimiento(
  matriz: unknown[][]
): Record<string, any>[] {
  if (!Array.isArray(matriz) || matriz.length === 0) return [];

  let headerRowIdx = -1;
  const maxScan = Math.min(10, matriz.length);

  for (let i = 0; i < maxScan; i++) {
    const fila = matriz[i];
    if (!Array.isArray(fila)) continue;
    const celdas = fila.map((c) => String(c ?? '').trim().toLowerCase());
    if (celdas.includes('ot') && (celdas.includes('estado ot') || celdas.includes('estado'))) {
      headerRowIdx = i;
      break;
    }
  }

  if (headerRowIdx === -1) {
    headerRowIdx = matriz.length > 1 ? 1 : 0;
  }

  const headers = (matriz[headerRowIdx] || []).map((h) => String(h ?? '').trim());
  const resultado: Record<string, any>[] = [];

  for (let r = headerRowIdx + 1; r < matriz.length; r++) {
    const fila = matriz[r];
    if (!Array.isArray(fila)) continue;

    const obj: Record<string, any> = {};
    let tieneContenido = false;

    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const val = fila[c];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        tieneContenido = true;
      }
      obj[key] = val ?? '';
    }

    if (tieneContenido) {
      resultado.push(obj);
    }
  }

  return resultado;
}

/**
 * Parsea registros crudos de SEGUIMIENTO_OT.xlsx aplicando las reglas SDD:
 * - Si el código OT comienza con "G", se ignora Estado OT y se asume "En Garantía".
 * - Se normalizan fechas clave y se descartan filas sin identificador OT.
 */
export function parsearSeguimientoOt(
  filasCrudas: Record<string, any>[]
): RegistroSeguimientoOT[] {
  const resultado: RegistroSeguimientoOT[] = [];

  for (const fila of filasCrudas) {
    const otRaw = fila['OT'] ?? fila['Ot'] ?? fila['ot'];
    const ot = String(otRaw ?? '').trim().toUpperCase();
    if (!ot) continue;

    const esGarantia = ot.startsWith('G');
    const estadoOriginal = String(
      fila['Estado OT'] ?? fila['ESTADO OT'] ?? fila['Estado'] ?? ''
    ).trim();
    const estadoEfectivo = esGarantia ? 'En Garantía' : estadoOriginal;

    const prioridadRaw = limpiarTexto(fila['Prioridad'] ?? fila['PRIORIDAD']);
    const prioridad =
      prioridadRaw && prioridadRaw.toLowerCase() !== 'seleccione'
        ? prioridadRaw
        : undefined;

    const numDiasRaw = fila['N° Días'] ?? fila['N° Dias'] ?? fila['Dias'];
    const numDiasParsed =
      numDiasRaw !== undefined && numDiasRaw !== null && String(numDiasRaw).trim() !== ''
        ? Number(String(numDiasRaw).trim())
        : NaN;
    const numDias =
      !Number.isNaN(numDiasParsed) && numDiasParsed >= 0
        ? Math.round(numDiasParsed)
        : undefined;

    resultado.push({
      ot,
      unidadNegocio: limpiarTexto(fila['Unidad de Negocio']),
      cliente: limpiarTexto(fila['Cliente']),
      componente: limpiarTexto(fila['Pieza / Componente'] ?? fila['Componente']),
      observaciones: limpiarTexto(fila['Observaciones']),
      prioridad,
      estadoOriginal,
      estadoEfectivo,
      esGarantia,
      fechaIngreso: normalizarFechaSeguimiento(fila['Fecha de Ingreso']),
      fechaEvaluacion: normalizarFechaSeguimiento(fila['Fecha Evaluación']),
      fechaEnvioEvaluacion: normalizarFechaSeguimiento(fila['Fecha Envío Evaluación']),
      fechaAprobacion: normalizarFechaSeguimiento(fila['Fecha Aprobación']),
      numDias,
      fechaPorEntregar: normalizarFechaSeguimiento(fila['Fecha por Entregar']),
      estadoPlazoExcel: limpiarTexto(fila['Estado de Plazo']),
      fechaProyectada1: normalizarFechaSeguimiento(fila['Fecha Proyectada 1']),
      fechaProyectada2: normalizarFechaSeguimiento(fila['Fecha Proyectada 2']),
      fechaProyectadaTaller: normalizarFechaSeguimiento(fila['Fecha Proyectada Taller']),
      fechaTermino: normalizarFechaSeguimiento(fila['Fecha de Término']),
      fechaDespacho: normalizarFechaSeguimiento(fila['Fecha de Despacho']),
      oc: limpiarTexto(fila['OC']),
      cotizacion: limpiarTexto(fila['Cotización']),
      guias: limpiarTexto(fila['Guías']),
      picking: limpiarTexto(fila['Picking']),
      facturas: limpiarTexto(fila['Facturas']),
    });
  }

  return resultado;
}
