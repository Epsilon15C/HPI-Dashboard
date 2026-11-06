import { ItemRequerimiento, ItemOrdenCompra, ItemSalidaAlmacen } from '@/domain/types';
import { normalizarCodigo, normalizarOt } from './matcher';

/**
 * Normaliza fechas procedentes de Excel (strings DD/MM/YYYY, YYYY-MM-DD o números seriales de Excel)
 */
export function normalizarFecha(valor: unknown): string {
  if (!valor) return '';
  if (typeof valor === 'string') {
    const v = valor.trim();
    // Si viene en formato DD/MM/YYYY o DD-MM-YYYY
    const partes = v.split(/[\/\-]/);
    if (partes.length === 3) {
      if (partes[0].length === 4) {
        // YYYY-MM-DD
        return `${partes[0]}-${partes[1].padStart(2, '0')}-${partes[2].slice(0, 2).padStart(2, '0')}`;
      }
      if (partes[2].length >= 4) {
        // DD/MM/YYYY
        const anio = partes[2].slice(0, 4);
        return `${anio}-${partes[1].padStart(2, '0')}-${partes[0].padStart(2, '0')}`;
      }
    }
    return v.slice(0, 10);
  }

  if (typeof valor === 'number') {
    // Serial de fecha Excel
    const fecha = new Date(Math.round((valor - 25569) * 86400 * 1000));
    return fecha.toISOString().slice(0, 10);
  }

  if (valor instanceof Date) {
    return valor.toISOString().slice(0, 10);
  }

  return String(valor);
}

/**
 * Parser de registros de Requerimientos (REPORTE_RQ)
 * Reglas:
 *  - Filtrar solo ESTADO RQ == "Aceptado"
 *  - Ignorar columna ORDEN COMPRA
 */
export function parsearRequerimientos(filasCrudas: Record<string, any>[]): ItemRequerimiento[] {
  const resultado: ItemRequerimiento[] = [];

  for (const fila of filasCrudas) {
    // Buscar la columna de estado
    const estadoRqRaw = fila['ESTADO RQ'] ?? fila['ESTADO'] ?? fila['Estado RQ'];
    const estadoRq = String(estadoRqRaw ?? '').trim();

    // Regla TC-01: Solo procesar "Aceptado"
    if (estadoRq.toLowerCase() !== 'aceptado') {
      continue;
    }

    const otCcRaw = fila['OT / CC'] ?? fila['OT/CC'] ?? fila['OT'] ?? fila['CC'];
    const skuRaw = fila['SKU'] ?? fila['Sku'];
    const cantidadRaw = fila['CANTIDAD'] ?? fila['Cantidad'] ?? 0;
    const idRqRaw = fila['N° DE RQ'] ?? fila['N° RQ'] ?? fila['N°'] ?? fila['ID'];

    const otCc = normalizarOt(otCcRaw) || normalizarCodigo(otCcRaw);
    const sku = normalizarCodigo(skuRaw);
    const cantidad = Number(String(cantidadRaw).trim()) || 0;

    // Regla TC-02: Se mapean solo los campos del contrato, ignorando explícitamente "ORDEN COMPRA"
    resultado.push({
      idRq: String(idRqRaw ?? '').trim(),
      fechaRq: normalizarFecha(fila['FECHA DE RQ'] ?? fila['FECHA']),
      fechaAprobacion: normalizarFecha(fila['FECHA DE APROBACIÓN'] ?? fila['FECHA DE APROBACION']),
      cliente: fila['CLIENTE'] ? String(fila['CLIENTE']).trim() : undefined,
      area: fila['AREA'] ? String(fila['AREA']).trim() : undefined,
      solicitante: fila['SOLICITANTE'] ? String(fila['SOLICITANTE']).trim() : undefined,
      estadoRq: 'Aceptado',
      unidadNegocio: fila['UNIDAD DE NEGOCIO'] ? String(fila['UNIDAD DE NEGOCIO']).trim() : undefined,
      nombreComponente: fila['NOMBRE COMPONENTE'] ? String(fila['NOMBRE COMPONENTE']).trim() : undefined,
      otCc,
      sku,
      numParte: fila['NUM PARTE'] ? String(fila['NUM PARTE']).trim() : undefined,
      descripcion: String(fila['DESCRIPCIÓN DEL ITEM'] ?? fila['DESCRIPCION DEL ITEM'] ?? sku).trim(),
      cantidad,
    });
  }

  return resultado;
}

/**
 * Parser de registros de Órdenes de Compra (REPORTE_OC)
 * Reglas:
 *  - Filtrar solo ESTADO en ["Aprobado", "Emitido"]
 *  - Descartar "Anulado"
 */
export function parsearOrdenesCompra(filasCrudas: Record<string, any>[]): ItemOrdenCompra[] {
  const resultado: ItemOrdenCompra[] = [];

  for (const fila of filasCrudas) {
    const estadoRaw = fila['ESTADO'] ?? fila['Estado'] ?? '';
    const estado = String(estadoRaw).trim();

    // Regla TC-03: Solo "Aprobado" y "Emitido"
    const estadoLower = estado.toLowerCase();
    if (estadoLower !== 'aprobado' && estadoLower !== 'emitido') {
      continue;
    }

    const ccOtRaw = fila['CC / OT'] ?? fila['CC/OT'] ?? fila['OT / CC'] ?? fila['OT'];
    const skuRaw = fila['SKU'] ?? fila['Sku'];
    const cantidadRaw = fila['CANTIDAD'] ?? fila['Cantidad'] ?? 0;
    const idOcRaw = fila['N° DE OC'] ?? fila['N° OC'] ?? fila['N°'] ?? fila['OC'];

    const ccOt = normalizarOt(ccOtRaw) || normalizarCodigo(ccOtRaw);
    const sku = normalizarCodigo(skuRaw);
    const cantidad = Number(String(cantidadRaw).trim()) || 0;
    const precio = fila['PRECIO'] !== undefined && fila['PRECIO'] !== null ? Number(fila['PRECIO']) : undefined;

    const monedaRaw = String(fila['MONEDA'] ?? fila['Moneda'] ?? 'SOLES').trim().toUpperCase();
    const moneda = monedaRaw.includes('DOL') || monedaRaw === 'USD' ? 'DOLARES' : 'SOLES';

    resultado.push({
      idOc: String(idOcRaw ?? '').trim(),
      fechaEmision: normalizarFecha(fila['FECHA DE EMISIÓN'] ?? fila['FECHA DE EMISION'] ?? fila['FECHA']),
      fechaAprobacion: normalizarFecha(fila['FECHA DE APROBACIÓN'] ?? fila['FECHA DE APROBACION']),
      tipoCompra: fila['TIPO COMPRA'] ? String(fila['TIPO COMPRA']).trim() : undefined,
      proveedor: fila['PROVEEDOR'] ? String(fila['PROVEEDOR']).trim() : undefined,
      condicionPago: fila['CONDICIÓN DE PAGO'] ? String(fila['CONDICIÓN DE PAGO']).trim() : undefined,
      sku,
      articulo: String(fila['ARTICULO'] ?? fila['ARTÍCULO'] ?? sku).trim(),
      cantidad,
      um: fila['UM'] ? String(fila['UM']).trim() : undefined,
      precio,
      moneda,
      ccOt,
      comprador: fila['COMPRADOR'] ? String(fila['COMPRADOR']).trim() : undefined,
      estado: estadoLower === 'aprobado' ? 'Aprobado' : 'Emitido',
      rqSolpedRef: fila['REQUERIMIENTO  / SOLPED'] ? String(fila['REQUERIMIENTO  / SOLPED']).trim() : undefined,
    });
  }

  return resultado;
}

/**
 * Extrae y normaliza el código de OT o Centro de Costo desde el campo NOTA INGRESO.
 * Si no contiene número de OT ni referencia válida (ej. "CONTEO FISICO"), retorna "".
 */
export function extraerOtDesdeNota(notaRaw?: unknown): string {
  return normalizarOt(notaRaw);
}

/**
 * Parser de movimientos de almacén (Reporte-Ingresos-detallado)
 * Reglas:
 *  - Filtrar solo MOVIMIENTO == "Salida"
 *  - Extraer código de OT desde NOTA INGRESO
 */
export function parsearMovimientosAlmacen(filasCrudas: Record<string, any>[]): ItemSalidaAlmacen[] {
  const resultado: ItemSalidaAlmacen[] = [];

  for (const fila of filasCrudas) {
    const movimiento = String(fila['MOVIMIENTO'] ?? fila['Movimiento'] ?? '').trim().toLowerCase();

    // Solo procesar movimientos de Salida (despachos a OTs)
    if (movimiento !== 'salida') {
      continue;
    }

    const notaRaw = fila['NOTA INGRESO'] ?? fila['NOTA_INGRESO'] ?? fila['REFERENCIA'] ?? '';
    const ot = extraerOtDesdeNota(notaRaw);
    if (!ot) continue;

    const sku = normalizarCodigo(fila['SKU'] ?? fila['Sku']);
    if (!sku) continue;

    const cantidadRaw = fila['CANTIDAD'] ?? fila['Cantidad'] ?? 0;
    const cantidad = Number(String(cantidadRaw).trim()) || 0;

    resultado.push({
      idDocumento: fila['N° DOCUMENTO'] ? String(fila['N° DOCUMENTO']).trim() : undefined,
      fechaMovimiento: normalizarFecha(fila['FECHA DE MOVIMIENTO'] ?? fila['FECHA']),
      movimiento: 'Salida',
      ot,
      sku,
      cantidad,
      articulo: fila['ARTICULO'] ? String(fila['ARTICULO']).trim() : undefined,
      notaIngresoOriginal: String(notaRaw).trim(),
    });
  }

  return resultado;
}
