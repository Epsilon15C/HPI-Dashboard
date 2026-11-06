import { describe, it, expect } from 'vitest';
import { ItemRequerimiento, ItemOrdenCompra } from '@/domain/types';
import { calcularMetricasGerenciales, conciliarTodasLasOts, filtrarPorRangoFechas } from '@/core/metrics';

describe('TDD Suite: Métricas Gerenciales y Semáforos de OT (SPEC Grupos 3 y 4)', () => {
  const rqsBase: ItemRequerimiento[] = [
    // OT-1: Completa (1 SKU solicitado, 1 SKU comprado)
    {
      idRq: '1',
      fechaRq: '2026-01-10',
      estadoRq: 'Aceptado',
      otCc: 'OT-1',
      sku: 'SKU-1',
      descripcion: 'Item 1',
      cantidad: 5,
    },
    // OT-2: En Proceso (2 SKUs solicitados: 1 completo, 1 pendiente)
    {
      idRq: '2',
      fechaRq: '2026-01-15',
      estadoRq: 'Aceptado',
      otCc: 'OT-2',
      sku: 'SKU-2A',
      descripcion: 'Item 2A',
      cantidad: 10,
    },
    {
      idRq: '3',
      fechaRq: '2026-01-16',
      estadoRq: 'Aceptado',
      otCc: 'OT-2',
      sku: 'SKU-2B',
      descripcion: 'Item 2B',
      cantidad: 8,
    },
    // OT-3: Sin Atención (1 SKU solicitado, 0 comprado)
    {
      idRq: '4',
      fechaRq: '2026-02-05',
      estadoRq: 'Aceptado',
      otCc: 'OT-3',
      sku: 'SKU-3',
      descripcion: 'Item 3',
      cantidad: 4,
    },
  ];

  const ocsBase: ItemOrdenCompra[] = [
    // Compra para OT-1 (Soles)
    {
      idOc: 'OC-1',
      fechaEmision: '2026-01-12',
      ccOt: 'OT-1',
      sku: 'SKU-1',
      articulo: 'Item 1',
      cantidad: 5,
      precio: 100, // Total: 5 * 100 = 500 SOLES
      moneda: 'SOLES',
      estado: 'Aprobado',
    },
    // Compra para OT-2 SKU-2A (Dólares)
    {
      idOc: 'OC-2',
      fechaEmision: '2026-01-18',
      ccOt: 'OT-2',
      sku: 'SKU-2A',
      articulo: 'Item 2A',
      cantidad: 10,
      precio: 50, // Total: 10 * 50 = 500 DOLARES
      moneda: 'DOLARES',
      estado: 'Emitido',
    },
  ];

  it('TC-12, TC-13, TC-14: debe clasificar adecuadamente las OTs en COMPLETA, EN PROCESO y SIN ATENCION', () => {
    const balances = conciliarTodasLasOts(rqsBase, ocsBase);

    expect(balances).toHaveLength(3);

    const ot1 = balances.find((b) => b.codigoOt === 'OT-1');
    expect(ot1?.estadoOt).toBe('COMPLETA');
    expect(ot1?.porcentajeCoberturaItems).toBe(100);

    const ot2 = balances.find((b) => b.codigoOt === 'OT-2');
    expect(ot2?.estadoOt).toBe('EN PROCESO');
    expect(ot2?.porcentajeCoberturaItems).toBe(50); // 1 de 2 SKUs completo

    const ot3 = balances.find((b) => b.codigoOt === 'OT-3');
    expect(ot3?.estadoOt).toBe('SIN ATENCION');
    expect(ot3?.porcentajeCoberturaItems).toBe(0);
  });

  it('TC-15: debe filtrar por rango de fechas inclusivo', () => {
    // Filtrar solo Enero 2026
    const { rqsFiltrados, ocsFiltradas } = filtrarPorRangoFechas(
      rqsBase,
      ocsBase,
      '2026-01-01',
      '2026-01-31'
    );

    // OT-3 tiene fecha 2026-02-05, no debe incluirse
    expect(rqsFiltrados).toHaveLength(3);
    expect(rqsFiltrados.some((r) => r.otCc === 'OT-3')).toBe(false);

    expect(ocsFiltradas).toHaveLength(2);
  });

  it('TC-16: debe calcular montos multimoneda separados (Soles y Dólares)', () => {
    const metricas = calcularMetricasGerenciales(rqsBase, ocsBase);

    expect(metricas.totalOts).toBe(3);
    expect(metricas.totalOtsCompletas).toBe(1);
    expect(metricas.totalOtsEnProceso).toBe(1);
    expect(metricas.totalOtsSinAtencion).toBe(1);

    expect(metricas.montoTotalSoles).toBe(500); // 5 * 100
    expect(metricas.montoTotalDolares).toBe(500); // 10 * 50
  });
});
