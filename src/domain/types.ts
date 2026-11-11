/**
 * TIPOS Y CONTRATOS DE DOMINIO (SDD)
 * Sistema de Conciliación de Abastecimiento por OT - HPI Manufacturing
 * Basado en SPEC_CONCILIACION_HPI.md v1.1.0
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

// 4. Modelo de Despacho de Almacén (Ingesta limpia desde Reporte-Ingresos-detallado)
export interface ItemSalidaAlmacen {
  idDocumento?: string;
  fechaMovimiento?: string;
  movimiento: string; // Normalizado: "Salida"
  ot: string; // Normalizado: ej. "OT-2309"
  sku: string; // Normalizado
  cantidad: number;
  articulo?: string;
  notaIngresoOriginal?: string;
}

// 5. Detalle de Ítem Conciliado (Nivel Micro / SKU dentro de la OT)
export interface ItemConciliado {
  ot: string;
  sku: string;
  descripcion: string;
  cantidadSolicitada: number;
  cantidadAlmacen: number; // Stock despachado desde almacén
  cantidadComprada: number; // Stock comprado vía OC
  cantidadAtendidaTotal: number; // Almacén + Comprada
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
  salidasAlmacen?: Array<{
    fechaMovimiento?: string;
    cantidad: number;
    notaIngresoOriginal?: string;
  }>;
}

// 6. Balance Consolidado de la OT (Nivel Macro / OT)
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

// 7. Métricas Consolidadas Gerenciales (Nivel Ejecutivo)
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

// ============================================================================
// MÓDULO DE SEGUIMIENTO DE ESTADOS Y PLAZOS DE OT (SPEC_SEGUIMIENTO_OT.md)
// ============================================================================

export type MacroEtapaOT =
  | 'RECEPCION_EVALUACION'
  | 'ESPERA_APROBACION'
  | 'EN_REPARACION'
  | 'GARANTIA'
  | 'CERRADA';

export type EstadoPlazoCalculado =
  | 'RETRASADA'
  | 'POR_VENCER'
  | 'EN_PLAZO'
  | 'SIN_FECHA_ENTREGA'
  | 'ENTREGADA_A_TIEMPO'
  | 'ENTREGADA_FUERA_FECHA'
  | 'CERRADA_OTRO';

export interface RegistroSeguimientoOT {
  ot: string; // Normalizado: mayúsculas, sin espacios extremos (ej. "2411", "G.2352.1")
  unidadNegocio?: string;
  cliente?: string;
  componente?: string;
  observaciones?: string;
  prioridad?: string;
  estadoOriginal: string; // Valor crudo en columna "Estado OT"
  estadoEfectivo: string; // "En Garantía" si ot empieza con G, si no estadoOriginal
  esGarantia: boolean;
  fechaIngreso?: string; // YYYY-MM-DD
  fechaEvaluacion?: string;
  fechaEnvioEvaluacion?: string;
  fechaAprobacion?: string; // YYYY-MM-DD
  numDias?: number;
  fechaPorEntregar?: string; // YYYY-MM-DD (Fecha de entrega acordada)
  estadoPlazoExcel?: string;
  fechaProyectada1?: string;
  fechaProyectada2?: string;
  fechaProyectadaTaller?: string;
  fechaTermino?: string;
  fechaDespacho?: string;
  oc?: string;
  cotizacion?: string;
  guias?: string;
  picking?: string;
  facturas?: string;
}

export interface SeguimientoOTProcesado extends RegistroSeguimientoOT {
  macroEtapa: MacroEtapaOT;
  estaCerrada: boolean;
  estadoPlazoCalculado: EstadoPlazoCalculado;
  diasAtraso: number; // > 0 cuando está retrasada o entregada fuera de fecha
  diasRestantes: number | null; // Positivo si aún queda plazo, negativo si venció
  diasEnTaller: number | null; // Días transcurridos desde fechaIngreso hasta fechaReferencia
}

export interface MetricasSeguimientoOT {
  totalOts: number;
  totalActivas: number;
  totalCerradas: number;
  totalRetrasadas: number;
  totalPorVencer: number;
  totalEnPlazo: number;
  totalSinFechaEntrega: number;
  totalGarantias: number;
  totalSinAprobacion: number;
  promedioDiasAtraso: number;
  maxDiasAtraso: number;
  porcentajeCumplimientoOtd: number; // 0 a 100 sobre cerradas evaluables (Completado / Liquidado)
  conteoPorMacroEtapa: Record<MacroEtapaOT, number>;
}

export type ModoFiltroFechaOT = 'SOLAPAMIENTO' | 'INGRESO' | 'ENTREGA';

export type TipoSegmentoGantt = 'ESPERA' | 'COMPROMISO' | 'RETRASO';

export interface SegmentoGantt {
  tipo: TipoSegmentoGantt;
  inicio: string; // YYYY-MM-DD (recortado a la ventana)
  fin: string; // YYYY-MM-DD (recortado a la ventana)
  leftPct: number; // 0 a 100
  widthPct: number; // 0 a 100
}

export interface BarraGanttOT {
  item: SeguimientoOTProcesado;
  inicioReal: string;
  finReal: string;
  segmentos: SegmentoGantt[];
}
