/**
 * TIPOS Y CONTRATOS DE DOMINIO (SDD)
 * Sistema de Conciliación de Abastecimiento por OT - HPI Manufacturing
 * Basado en SPEC_CONCILIACION_HPI.md v1.0.0
 */

// 1. Estados Canónicos
export type EstadoCobertura = 'COMPLETO' | 'PARCIAL' | 'PENDIENTE' | 'COMPRA DIRECTA';

export type EstadoOT = 'COMPLETA' | 'EN PROCESO' | 'SIN ATENCION';

// 2. Modelo de Requerimiento (Ingesta limpia desde REPORTE_RQ)
export interface ItemRequerimiento {
  idRq: string;
  fechaRq: string; // YYYY-MM-DD
  fechaAprobacion?: string;
  cliente?: string;
  area?: string;
  solicitante?: string;
  estadoRq: string; // Normalizado: "Aceptado"
  unidadNegocio?: string;
  nombreComponente?: string;
  otCc: string; // Normalizado: ej. "OT-1659"
  sku: string; // Normalizado: ej. "HPI-7066"
  numParte?: string;
  descripcion: string;
  cantidad: number;
}

// 3. Modelo de Orden de Compra (Ingesta limpia desde REPORTE_OC)
export interface ItemOrdenCompra {
  idOc: string;
  fechaEmision: string; // YYYY-MM-DD
  fechaAprobacion?: string;
  tipoCompra?: string;
  proveedor?: string;
  condicionPago?: string;
  sku: string; // Normalizado
  articulo: string;
  cantidad: number;
  um?: string;
  precio?: number;
  moneda: 'SOLES' | 'DOLARES' | string;
  ccOt: string; // Normalizado: ej. "OT-1659"
  comprador?: string;
  estado: string; // Normalizado: "Aprobado" | "Emitido"
  rqSolpedRef?: string;
}

// 4. Detalle de Ítem Conciliado (Nivel Micro / SKU dentro de la OT)
export interface ItemConciliado {
  ot: string;
  sku: string;
  descripcion: string;
  cantidadSolicitada: number;
  cantidadComprada: number;
  saldoPendiente: number;
  estadoCobertura: EstadoCobertura;
  ordenesCompra: Array<{
    idOc: string;
    proveedor?: string;
    fechaEmision: string;
    cantidad: number;
    precio?: number;
    moneda: string;
    comprador?: string;
  }>;
}

// 5. Balance Consolidado de la OT (Nivel Macro / OT)
export interface BalanceOT {
  codigoOt: string;
  cliente?: string;
  unidadNegocio?: string;
  totalSkusRequeridos: number;
  totalSkusAtendidosCompletos: number;
  totalSkusAtendidosParciales: number;
  totalSkusPendientes: number;
  porcentajeCoberturaItems: number; // 0 a 100
  estadoOt: EstadoOT;
  items: ItemConciliado[];
}

// 6. Métricas Consolidadas Gerenciales (Nivel Ejecutivo)
export interface MetricasGerenciales {
  totalOts: number;
  totalOtsCompletas: number;
  totalOtsEnProceso: number;
  totalOtsSinAtencion: number;
  totalSkusRequeridos: number;
  totalSkusComprados: number;
  porcentajeCoberturaGlobal: number; // 0 a 100
  montoTotalSoles: number;
  montoTotalDolares: number;
}
