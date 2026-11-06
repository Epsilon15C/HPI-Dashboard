import {
  BalanceOT,
  EstadoCobertura,
  EstadoOT,
  ItemConciliado,
  ItemOrdenCompra,
  ItemRequerimiento,
  ItemSalidaAlmacen,
} from '@/domain/types';

/**
 * Normaliza códigos (SKU, etc.) eliminando espacios y convirtiendo a mayúsculas.
 */
export function normalizarCodigo(codigo?: string | null): string {
  if (!codigo) return '';
  return String(codigo).trim().toUpperCase();
}

/**
 * Normaliza cualquier referencia de OT o Centro de Costo a su formato canónico (OT-XXXX o CC-XXXX).
 * Extrae el identificador numérico subyacente para conciliar variantes como:
 *  - "OT-2309", "2309", "OT 2309", "PARA OT - 2309", "PORA OT-2032", "OT: 3454" -> "OT-XXXX"
 *  - Si no contiene número de OT ni referencia válida (ej. "CONTEO FISICO"), retorna "".
 */
export function normalizarOt(valorRaw?: unknown): string {
  if (!valorRaw) return '';
  const str = String(valorRaw).trim().toUpperCase();

  // 1. Si ya viene con prefijo OT (ej. 'OT-2309', 'OT-G.1659.1', 'OT- 2309')
  const matchOtPrefix = str.match(/^(?:O\.?\/?T\.?|ORDEN\s*(?:DE\s*)?TRABAJO)\s*[:\-–—\.]?\s*([A-Z0-9_\.\-]+)$/i);
  if (matchOtPrefix && matchOtPrefix[1]) {
    const sufijo = matchOtPrefix[1].trim();
    if (sufijo && /\d/.test(sufijo)) {
      return `OT-${sufijo}`;
    }
  }

  // 2. Si viene embebido en texto libre (ej. 'PARA OT - 2309', 'PORA OT-2032', 'OT: 3454', 'O.T. 3454')
  const matchEmbebido = str.match(/(?:O\.?\/?T\.?|ORDEN\s*(?:DE\s*)?TRABAJO)\s*[:\-–—\.]?\s*([A-Z0-9_\.\-]+)/i);
  if (matchEmbebido && matchEmbebido[1]) {
    const sufijo = matchEmbebido[1].trim();
    if (/\d/.test(sufijo)) {
      const cleanMatch = sufijo.match(/^([A-Z0-9\.\-]+)/);
      if (cleanMatch && cleanMatch[1]) {
        return `OT-${cleanMatch[1]}`;
      }
    }
  }

  // 3. Patrones contextuales como 'PARA STOCK Y 2361' o 'Y 2361'
  const matchContexto = str.match(/(?:PARA|STOCK|Y)\s*[:\-–—]?\s*(\d{3,5})/i);
  if (matchContexto && matchContexto[1]) {
    return `OT-${matchContexto[1]}`;
  }

  // 4. Si viene únicamente como número limpio: ej. '2309', '3454'
  const matchNumeroSolo = str.match(/^(\d{2,6})$/);
  if (matchNumeroSolo && matchNumeroSolo[1]) {
    return `OT-${matchNumeroSolo[1]}`;
  }

  // 5. Centros de Costo reconocidos (ej. CC-OPERACIONES, CC-ALMACEN)
  if (str.includes('OPERACIONES')) {
    return 'CC-OPERACIONES';
  }
  if (str.startsWith('CC-')) {
    return str;
  }

  return '';
}

/**
 * Concilia los requerimientos, órdenes de compra y salidas de almacén para una OT específica.
 * Implementa las reglas de SPEC_CONCILIACION_HPI.md v1.3.0
 */
export function conciliarOt(
  codigoOt: string,
  todosRqs: ItemRequerimiento[],
  todasOcs: ItemOrdenCompra[],
  salidasAlmacen: ItemSalidaAlmacen[] = []
): BalanceOT {
  const otNorm = normalizarOt(codigoOt) || normalizarCodigo(codigoOt);

  // 1. Filtrar solo los registros pertenecientes a esta OT
  const rqsOt = todosRqs.filter((r) => (normalizarOt(r.otCc) || normalizarCodigo(r.otCc)) === otNorm);
  const ocsOt = todasOcs.filter((o) => (normalizarOt(o.ccOt) || normalizarCodigo(o.ccOt)) === otNorm);
  const salidasOt = salidasAlmacen.filter((s) => (normalizarOt(s.ot) || normalizarCodigo(s.ot)) === otNorm);

  // Extraer metadatos descriptivos (cliente, unidad de negocio) si existen en los RQs
  const cliente = rqsOt.find((r) => r.cliente)?.cliente;
  const unidadNegocio = rqsOt.find((r) => r.unidadNegocio)?.unidadNegocio;

  // 2. Mapear Requerimientos agrupados por SKU
  const mapRq = new Map<string, { totalQty: number; descripcion: string }>();
  for (const rq of rqsOt) {
    const skuNorm = normalizarCodigo(rq.sku);
    if (!skuNorm) continue;

    const actual = mapRq.get(skuNorm) || {
      totalQty: 0,
      descripcion: rq.descripcion || '',
    };
    actual.totalQty += Number(rq.cantidad) || 0;
    if (!actual.descripcion && rq.descripcion) {
      actual.descripcion = rq.descripcion;
    }
    mapRq.set(skuNorm, actual);
  }

  // 3. Mapear Despachos de Almacén agrupados por SKU
  const mapAlmacen = new Map<
    string,
    {
      totalQty: number;
      articulo: string;
      salidas: Array<{
        fechaMovimiento?: string;
        cantidad: number;
        notaIngresoOriginal?: string;
      }>;
    }
  >();
  for (const salida of salidasOt) {
    const skuNorm = normalizarCodigo(salida.sku);
    if (!skuNorm) continue;

    const actual = mapAlmacen.get(skuNorm) || {
      totalQty: 0,
      articulo: salida.articulo || '',
      salidas: [],
    };
    const qty = Number(salida.cantidad) || 0;
    actual.totalQty += qty;
    actual.salidas.push({
      fechaMovimiento: salida.fechaMovimiento,
      cantidad: qty,
      notaIngresoOriginal: salida.notaIngresoOriginal,
    });
    mapAlmacen.set(skuNorm, actual);
  }

  // 4. Mapear Órdenes de Compra agrupadas por SKU
  const mapOc = new Map<
    string,
    {
      totalQty: number;
      articulo: string;
      ordenes: ItemConciliado['ordenesCompra'];
    }
  >();

  for (const oc of ocsOt) {
    const skuNorm = normalizarCodigo(oc.sku);
    if (!skuNorm) continue;

    const actual = mapOc.get(skuNorm) || {
      totalQty: 0,
      articulo: oc.articulo || '',
      ordenes: [],
    };
    const qty = Number(oc.cantidad) || 0;
    actual.totalQty += qty;
    actual.ordenes.push({
      idOc: String(oc.idOc),
      proveedor: oc.proveedor,
      fechaEmision: oc.fechaEmision,
      cantidad: qty,
      precio: oc.precio,
      moneda: oc.moneda,
      comprador: oc.comprador,
    });
    mapOc.set(skuNorm, actual);
  }

  // 5. Unir el universo de todos los SKUs de la OT (Requerimientos, Almacén, OCs)
  const todosLosSkus = new Set<string>([
    ...mapRq.keys(),
    ...mapAlmacen.keys(),
    ...mapOc.keys(),
  ]);
  const items: ItemConciliado[] = [];

  let totalSkusAtendidosCompletos = 0;
  let totalSkusAtendidosParciales = 0;
  let totalSkusPendientes = 0;

  for (const sku of todosLosSkus) {
    const rqData = mapRq.get(sku);
    const almacenData = mapAlmacen.get(sku);
    const ocData = mapOc.get(sku);

    const cantidadSolicitada = rqData ? rqData.totalQty : 0;
    const cantidadAlmacen = almacenData ? almacenData.totalQty : 0;
    const cantidadComprada = ocData ? ocData.totalQty : 0;
    const cantidadAtendidaTotal = cantidadAlmacen + cantidadComprada;

    const ordenesCompra = ocData ? ocData.ordenes : [];
    const descripcion = rqData?.descripcion || ocData?.articulo || almacenData?.articulo || sku;

    let saldoPendiente = 0;
    let estadoCobertura: EstadoCobertura = 'PENDIENTE';

    if (rqData) {
      saldoPendiente = Math.max(0, cantidadSolicitada - cantidadAtendidaTotal);

      if (cantidadAtendidaTotal >= cantidadSolicitada) {
        estadoCobertura = 'COMPLETO';
        totalSkusAtendidosCompletos++;
      } else if (cantidadAtendidaTotal > 0) {
        estadoCobertura = 'PARCIAL';
        totalSkusAtendidosParciales++;
      } else {
        estadoCobertura = 'PENDIENTE';
        totalSkusPendientes++;
      }
    } else {
      // Stock o compra asignada a la OT sin requerimiento formal
      saldoPendiente = 0;
      estadoCobertura = 'COMPRA DIRECTA';
    }

    items.push({
      ot: otNorm,
      sku,
      descripcion,
      cantidadSolicitada,
      cantidadAlmacen,
      cantidadComprada,
      cantidadAtendidaTotal,
      saldoPendiente,
      estadoCobertura,
      ordenesCompra,
      salidasAlmacen: almacenData ? almacenData.salidas : [],
    });
  }

  // Ordenar items: primero PENDIENTES, luego PARCIALES, luego COMPLETOS
  items.sort((a, b) => {
    const pesos: Record<EstadoCobertura, number> = {
      PENDIENTE: 1,
      PARCIAL: 2,
      'COMPRA DIRECTA': 3,
      COMPLETO: 4,
    };
    return pesos[a.estadoCobertura] - pesos[b.estadoCobertura];
  });

  const totalSkusRequeridos = mapRq.size;
  const porcentajeCoberturaItems =
    totalSkusRequeridos > 0
      ? Math.round((totalSkusAtendidosCompletos / totalSkusRequeridos) * 100)
      : 100;

  let estadoOt: EstadoOT = 'EN PROCESO';
  if (totalSkusRequeridos === 0 || totalSkusAtendidosCompletos === totalSkusRequeridos) {
    estadoOt = 'COMPLETA';
  } else if (totalSkusPendientes === totalSkusRequeridos) {
    estadoOt = 'SIN ATENCION';
  } else {
    estadoOt = 'EN PROCESO';
  }

  return {
    codigoOt: otNorm,
    cliente,
    unidadNegocio,
    totalSkusRequeridos,
    totalSkusAtendidosCompletos,
    totalSkusAtendidosParciales,
    totalSkusPendientes,
    porcentajeCoberturaItems,
    estadoOt,
    items,
  };
}
