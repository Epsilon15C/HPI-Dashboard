import {
  BalanceOT,
  EstadoCobertura,
  EstadoOT,
  ItemConciliado,
  ItemOrdenCompra,
  ItemRequerimiento,
} from '@/domain/types';

/**
 * Normaliza códigos (OT, SKU, etc.) eliminando espacios y convirtiendo a mayúsculas.
 */
export function normalizarCodigo(codigo?: string | null): string {
  if (!codigo) return '';
  return String(codigo).trim().toUpperCase();
}

/**
 * Concilia los requerimientos y órdenes de compra para una Orden de Trabajo (OT) específica.
 * Implementa las reglas de SPEC_CONCILIACION_HPI.md v1.0.0
 */
export function conciliarOt(
  codigoOt: string,
  todosRqs: ItemRequerimiento[],
  todasOcs: ItemOrdenCompra[]
): BalanceOT {
  const otNorm = normalizarCodigo(codigoOt);

  // 1. Filtrar solo los registros pertenecientes a esta OT
  const rqsOt = todosRqs.filter((r) => normalizarCodigo(r.otCc) === otNorm);
  const ocsOt = todasOcs.filter((o) => normalizarCodigo(o.ccOt) === otNorm);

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

  // 3. Mapear Órdenes de Compra agrupadas por SKU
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

  // 4. Unir el universo de todos los SKUs de la OT
  const todosLosSkus = new Set<string>([...mapRq.keys(), ...mapOc.keys()]);
  const items: ItemConciliado[] = [];

  let totalSkusAtendidosCompletos = 0;
  let totalSkusAtendidosParciales = 0;
  let totalSkusPendientes = 0;

  for (const sku of todosLosSkus) {
    const rqData = mapRq.get(sku);
    const ocData = mapOc.get(sku);

    const cantidadSolicitada = rqData ? rqData.totalQty : 0;
    const cantidadComprada = ocData ? ocData.totalQty : 0;
    const ordenesCompra = ocData ? ocData.ordenes : [];
    const descripcion = rqData?.descripcion || ocData?.articulo || sku;

    let saldoPendiente = 0;
    let estadoCobertura: EstadoCobertura = 'PENDIENTE';

    if (rqData) {
      saldoPendiente = Math.max(0, cantidadSolicitada - cantidadComprada);

      if (cantidadComprada >= cantidadSolicitada) {
        estadoCobertura = 'COMPLETO';
        totalSkusAtendidosCompletos++;
      } else if (cantidadComprada > 0) {
        estadoCobertura = 'PARCIAL';
        totalSkusAtendidosParciales++;
      } else {
        estadoCobertura = 'PENDIENTE';
        totalSkusPendientes++;
      }
    } else {
      // Compra no solicitada formalmente en RQ pero asignada a la OT
      saldoPendiente = 0;
      estadoCobertura = 'COMPRA DIRECTA';
    }

    items.push({
      ot: otNorm,
      sku,
      descripcion,
      cantidadSolicitada,
      cantidadComprada,
      saldoPendiente,
      estadoCobertura,
      ordenesCompra,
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
