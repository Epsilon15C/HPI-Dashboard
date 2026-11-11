import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import path from 'path';
import { RegistroSeguimientoOT } from '@/domain/types';
import {
  extraerFilasDesdeHojaSeguimiento,
  parsearSeguimientoOt,
} from '@/core/otTrackingParser';
import {
  procesarSeguimientoOt,
  procesarTodosSeguimientos,
  calcularMetricasSeguimientoOt,
  filtrarSeguimientosPorRango,
  resolverVentanaGantt,
  calcularBarraGanttOt,
  sumarDiasIso,
} from '@/core/otTrackingMetrics';

function crearOtBase(overrides: Partial<RegistroSeguimientoOT> = {}): RegistroSeguimientoOT {
  return {
    ot: '2400',
    estadoOriginal: 'En reparación',
    estadoEfectivo: 'En reparación',
    esGarantia: false,
    fechaIngreso: '2026-11-01',
    fechaAprobacion: '2026-11-02',
    fechaPorEntregar: '2026-11-15',
    ...overrides,
  };
}

describe('TDD: Motor de Estados, Plazos y Métricas de Seguimiento OT', () => {
  const FECHA_REF = '2026-11-11';

  it('TC-OT-05: OT activa con Fecha por Entregar vencida debe marcarse RETRASADA con días exactos', () => {
    const ot = crearOtBase({
      ot: '2390',
      estadoOriginal: 'En reparación',
      estadoEfectivo: 'En reparación',
      fechaPorEntregar: '2026-11-06',
    });

    const proc = procesarSeguimientoOt(ot, FECHA_REF);
    expect(proc.estaCerrada).toBe(false);
    expect(proc.macroEtapa).toBe('EN_REPARACION');
    expect(proc.estadoPlazoCalculado).toBe('RETRASADA');
    expect(proc.diasAtraso).toBe(5);
    expect(proc.diasRestantes).toBe(-5);
  });

  it('TC-OT-06: OT activa con Fecha por Entregar dentro de 0 a 2 días debe marcarse POR_VENCER', () => {
    const ot = crearOtBase({
      ot: '2397',
      fechaPorEntregar: '2026-11-13',
    });

    const proc = procesarSeguimientoOt(ot, FECHA_REF);
    expect(proc.estadoPlazoCalculado).toBe('POR_VENCER');
    expect(proc.diasAtraso).toBe(0);
    expect(proc.diasRestantes).toBe(2);
  });

  it('TC-OT-07: OT activa con Fecha por Entregar mayor a 2 días debe marcarse EN_PLAZO', () => {
    const ot = crearOtBase({
      ot: '2395',
      fechaPorEntregar: '2026-11-19',
    });

    const proc = procesarSeguimientoOt(ot, FECHA_REF);
    expect(proc.estadoPlazoCalculado).toBe('EN_PLAZO');
    expect(proc.diasAtraso).toBe(0);
    expect(proc.diasRestantes).toBe(8);
  });

  it('TC-OT-08: OT activa sin Fecha por Entregar debe marcarse SIN_FECHA_ENTREGA y calcular diasEnTaller', () => {
    const ot = crearOtBase({
      ot: '2409',
      estadoOriginal: 'En evaluación',
      estadoEfectivo: 'En evaluación',
      fechaIngreso: '2026-11-05',
      fechaAprobacion: '',
      fechaPorEntregar: '',
    });

    const proc = procesarSeguimientoOt(ot, FECHA_REF);
    expect(proc.macroEtapa).toBe('RECEPCION_EVALUACION');
    expect(proc.estadoPlazoCalculado).toBe('SIN_FECHA_ENTREGA');
    expect(proc.diasEnTaller).toBe(6);
    expect(proc.diasRestantes).toBeNull();
  });

  it('TC-OT-09: OT en estado Completado debe considerarse CERRADA para el cálculo de retraso', () => {
    const ot = crearOtBase({
      ot: '2381',
      estadoOriginal: 'Completado',
      estadoEfectivo: 'Completado',
      fechaPorEntregar: '2026-10-29',
      fechaDespacho: '',
      estadoPlazoExcel: 'Fuera de fecha',
    });

    const proc = procesarSeguimientoOt(ot, FECHA_REF);
    expect(proc.estaCerrada).toBe(true);
    expect(proc.macroEtapa).toBe('CERRADA');
    // No debe figurar como RETRASADA activa aunque no tenga despacho aún
    expect(proc.estadoPlazoCalculado).not.toBe('RETRASADA');
    expect(proc.estadoPlazoCalculado).toBe('ENTREGADA_FUERA_FECHA');
  });

  it('TC-OT-10: OT cerrada compara Fecha de Despacho vs Fecha por Entregar para OTD', () => {
    const aTiempo = crearOtBase({
      ot: '2372',
      estadoOriginal: 'Completado',
      estadoEfectivo: 'Completado',
      fechaPorEntregar: '2026-10-21',
      fechaDespacho: '2026-10-20',
    });
    const fueraDeFecha = crearOtBase({
      ot: '2371',
      estadoOriginal: 'Liquidado/Facturado',
      estadoEfectivo: 'Liquidado/Facturado',
      fechaPorEntregar: '2026-10-21',
      fechaDespacho: '2026-10-23',
    });

    const p1 = procesarSeguimientoOt(aTiempo, FECHA_REF);
    const p2 = procesarSeguimientoOt(fueraDeFecha, FECHA_REF);

    expect(p1.estadoPlazoCalculado).toBe('ENTREGADA_A_TIEMPO');
    expect(p1.diasAtraso).toBe(0);

    expect(p2.estadoPlazoCalculado).toBe('ENTREGADA_FUERA_FECHA');
    expect(p2.diasAtraso).toBe(2);
  });

  it('TC-OT-03b: OT con prefijo G.* siempre permanece como GARANTIA (activa) aun si Estado OT decía Liquidado/Facturado', () => {
    const otGarantia = crearOtBase({
      ot: 'G.2352.1',
      esGarantia: true,
      estadoOriginal: 'Liquidado/Facturado',
      estadoEfectivo: 'En Garantía',
      fechaPorEntregar: '2026-10-16',
    });

    const proc = procesarSeguimientoOt(otGarantia, FECHA_REF);
    expect(proc.esGarantia).toBe(true);
    expect(proc.macroEtapa).toBe('GARANTIA');
    expect(proc.estaCerrada).toBe(false);
    expect(proc.estadoEfectivo).toBe('En Garantía');
  });

  it('TC-OT-11: debe calcular métricas gerenciales consolidadas correctamente', () => {
    const lista: RegistroSeguimientoOT[] = [
      crearOtBase({ ot: '1', fechaPorEntregar: '2026-11-01' }), // RETRASADA (10d)
      crearOtBase({ ot: '2', fechaPorEntregar: '2026-11-12' }), // POR_VENCER
      crearOtBase({ ot: '3', fechaPorEntregar: '2026-11-20' }), // EN_PLAZO
      crearOtBase({
        ot: '4',
        estadoOriginal: 'Recibido',
        estadoEfectivo: 'Recibido',
        fechaAprobacion: '',
        fechaPorEntregar: '',
      }), // SIN_FECHA_ENTREGA, sin aprobación
      crearOtBase({
        ot: 'G.100.1',
        esGarantia: true,
        estadoOriginal: 'Liquidado/Facturado',
        estadoEfectivo: 'En Garantía',
        fechaPorEntregar: '2026-11-09',
      }), // GARANTIA, RETRASADA (2d)
      crearOtBase({
        ot: '5',
        estadoOriginal: 'Completado',
        estadoEfectivo: 'Completado',
        fechaPorEntregar: '2026-11-05',
        fechaDespacho: '2026-11-04',
      }), // CERRADA A TIEMPO
      crearOtBase({
        ot: '6',
        estadoOriginal: 'Liquidado/Facturado',
        estadoEfectivo: 'Liquidado/Facturado',
        fechaPorEntregar: '2026-11-05',
        fechaDespacho: '2026-11-08',
      }), // CERRADA FUERA FECHA
    ];

    const procesados = procesarTodosSeguimientos(lista, FECHA_REF);
    const metricas = calcularMetricasSeguimientoOt(procesados);

    expect(metricas.totalOts).toBe(7);
    expect(metricas.totalActivas).toBe(5);
    expect(metricas.totalCerradas).toBe(2);
    expect(metricas.totalRetrasadas).toBe(2); // ot 1 y G.100.1
    expect(metricas.totalPorVencer).toBe(1);
    expect(metricas.totalEnPlazo).toBe(1);
    expect(metricas.totalSinFechaEntrega).toBe(1);
    expect(metricas.totalGarantias).toBe(1);
    expect(metricas.totalSinAprobacion).toBe(1);
    expect(metricas.maxDiasAtraso).toBe(10);
    expect(metricas.promedioDiasAtraso).toBe(6); // (10 + 2) / 2
    expect(metricas.porcentajeCumplimientoOtd).toBe(50); // 1 de 2 cerradas a tiempo
  });

  it('TC-OT-12 (Integración): métricas reales sobre SEGUIMIENTO_OT.xlsx', () => {
    const filePath = path.resolve(__dirname, '../SEGUIMIENTO_OT.xlsx');
    const wb = XLSX.readFile(filePath);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const matriz = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' });

    const registros = parsearSeguimientoOt(extraerFilasDesdeHojaSeguimiento(matriz));
    const procesados = procesarTodosSeguimientos(registros, FECHA_REF);
    const metricas = calcularMetricasSeguimientoOt(procesados);

    expect(metricas.totalOts).toBe(194);
    expect(metricas.totalGarantias).toBe(8);
    expect(metricas.totalActivas + metricas.totalCerradas).toBe(194);
  });

  it('TC-OT-13: filtrado por rango de fechas en modos INGRESO, ENTREGA y SOLAPAMIENTO', () => {
    const items = procesarTodosSeguimientos(
      [
        crearOtBase({
          ot: '100',
          fechaIngreso: '2026-10-20',
          fechaAprobacion: '2026-10-25',
          fechaPorEntregar: '2026-11-05',
        }),
        crearOtBase({
          ot: '101',
          fechaIngreso: '2026-11-02',
          fechaAprobacion: '2026-11-03',
          fechaPorEntregar: '2026-11-20',
        }),
        crearOtBase({
          ot: '102',
          fechaIngreso: '2026-09-01',
          fechaAprobacion: '2026-09-05',
          fechaPorEntregar: '2026-09-20',
          estadoOriginal: 'Liquidado/Facturado',
          estadoEfectivo: 'Liquidado/Facturado',
          fechaDespacho: '2026-09-18',
        }),
      ],
      FECHA_REF
    );

    const porIngreso = filtrarSeguimientosPorRango(
      items,
      '2026-11-01',
      '2026-11-15',
      'INGRESO',
      FECHA_REF
    );
    expect(porIngreso.map((x) => x.ot)).toEqual(['101']);

    const porEntrega = filtrarSeguimientosPorRango(
      items,
      '2026-11-01',
      '2026-11-15',
      'ENTREGA',
      FECHA_REF
    );
    expect(porEntrega.map((x) => x.ot)).toEqual(['100']);

    // En SOLAPAMIENTO, la 100 está retrasada hasta FECHA_REF (2026-11-11) y la 101 cruza noviembre; la 102 cerró en septiembre
    const porSolapamiento = filtrarSeguimientosPorRango(
      items,
      '2026-11-01',
      '2026-11-15',
      'SOLAPAMIENTO',
      FECHA_REF
    );
    expect(porSolapamiento.map((x) => x.ot)).toEqual(['100', '101']);
  });

  it('TC-OT-14: cálculo de barras Gantt (espera, compromiso, retraso) y caso borde fechaAprobacion < fechaIngreso', () => {
    const ventana = resolverVentanaGantt('2026-11-01', '2026-11-10', '2026-11-08');
    expect(ventana.totalDias).toBe(10);

    // Caso 1: OT con espera (Nov 1-2), compromiso (Nov 2-6) y retraso (Nov 6-8)
    const otRetrasada = procesarSeguimientoOt(
      crearOtBase({
        ot: '200',
        fechaIngreso: '2026-11-01',
        fechaAprobacion: '2026-11-02',
        fechaPorEntregar: '2026-11-06',
      }),
      '2026-11-08'
    );

    const barra = calcularBarraGanttOt(
      otRetrasada,
      ventana.ventanaInicio,
      ventana.ventanaFin,
      '2026-11-08'
    );
    expect(barra).not.toBeNull();
    expect(barra!.segmentos.map((s) => s.tipo)).toEqual([
      'ESPERA',
      'COMPROMISO',
      'RETRASO',
    ]);
    // ESPERA Nov 1..2 => 2 días de 10 => left 0%, width 20%
    expect(barra!.segmentos[0].leftPct).toBeCloseTo(0, 2);
    expect(barra!.segmentos[0].widthPct).toBeCloseTo(20, 2);
    // RETRASO empieza después de fechaPorEntregar (Nov 7..8 => días 6..7 index) => left 60%, width 20%
    expect(barra!.segmentos[2].leftPct).toBeCloseTo(60, 2);
    expect(barra!.segmentos[2].widthPct).toBeCloseTo(20, 2);

    // Caso 2: Garantía donde fechaAprobacion es anterior a fechaIngreso (como G.2352.1)
    const otGarantiaAnomala = procesarSeguimientoOt(
      crearOtBase({
        ot: 'G.2352.1',
        esGarantia: true,
        estadoOriginal: 'Liquidado/Facturado',
        estadoEfectivo: 'En Garantía',
        fechaIngreso: '2026-11-04',
        fechaAprobacion: '2026-10-09',
        fechaPorEntregar: '2026-11-06',
      }),
      '2026-11-08'
    );
    const barraGarantia = calcularBarraGanttOt(
      otGarantiaAnomala,
      ventana.ventanaInicio,
      ventana.ventanaFin,
      '2026-11-08'
    );
    expect(barraGarantia).not.toBeNull();
    expect(barraGarantia!.segmentos.some((s) => s.tipo === 'COMPROMISO')).toBe(true);
    expect(barraGarantia!.segmentos.some((s) => s.tipo === 'RETRASO')).toBe(true);
    expect(barraGarantia!.segmentos.every((s) => s.widthPct > 0 && s.leftPct >= 0)).toBe(true);

    // Verificar sumarDiasIso
    expect(sumarDiasIso('2026-11-01', 9)).toBe('2026-11-10');
  });
});
