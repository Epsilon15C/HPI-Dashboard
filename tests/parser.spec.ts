import { describe, it, expect } from 'vitest';
import { parsearRequerimientos, parsearOrdenesCompra } from '@/core/parser';

describe('TDD Suite: Parser e Ingesta de Datos (SPEC Grupo 1)', () => {
  it('TC-01: debe filtrar únicamente filas con ESTADO RQ == "Aceptado"', () => {
    const rawRows = [
      {
        'N° DE RQ': 1,
        'FECHA DE RQ': '02/01/2026',
        'ESTADO RQ': 'Aceptado',
        'OT / CC': 'OT-100',
        SKU: 'HPI-01',
        'DESCRIPCIÓN DEL ITEM': 'PERNO',
        CANTIDAD: 10,
      },
      {
        'N° DE RQ': 2,
        'FECHA DE RQ': '03/01/2026',
        'ESTADO RQ': 'Anulado',
        'OT / CC': 'OT-100',
        SKU: 'HPI-02',
        'DESCRIPCIÓN DEL ITEM': 'TUERCA',
        CANTIDAD: 5,
      },
      {
        'N° DE RQ': 3,
        'FECHA DE RQ': '04/01/2026',
        'ESTADO RQ': 'Emitido',
        'OT / CC': 'OT-100',
        SKU: 'HPI-03',
        'DESCRIPCIÓN DEL ITEM': 'ARANDELA',
        CANTIDAD: 8,
      },
    ];

    const result = parsearRequerimientos(rawRows);
    expect(result).toHaveLength(1);
    expect(result[0].idRq).toBe('1');
    expect(result[0].estadoRq).toBe('Aceptado');
    expect(result[0].sku).toBe('HPI-01');
  });

  it('TC-02: debe ignorar la columna "ORDEN COMPRA" en el reporte de RQ', () => {
    const rawRows = [
      {
        'N° DE RQ': 10,
        'FECHA DE RQ': '02/01/2026',
        'ESTADO RQ': 'Aceptado',
        'OT / CC': 'OT-100',
        SKU: 'HPI-01',
        'DESCRIPCIÓN DEL ITEM': 'PERNO',
        CANTIDAD: 10,
        'ORDEN COMPRA': 'OC-FALSA-999', // Debe ignorarse totalmente
      },
    ];

    const result = parsearRequerimientos(rawRows);
    expect(result).toHaveLength(1);
    expect((result[0] as any).ordenCompra).toBeUndefined();
  });

  it('TC-03: debe incluir OCs con ESTADO en ["Aprobado", "Emitido"] y descartar "Anulado"', () => {
    const rawRows = [
      {
        'N° DE OC': 100,
        'FECHA DE EMISIÓN': '10/01/2026',
        ESTADO: 'Aprobado',
        'CC / OT': 'OT-100',
        SKU: 'HPI-01',
        ARTICULO: 'PERNO',
        CANTIDAD: 10,
        MONEDA: 'SOLES',
      },
      {
        'N° DE OC': 101,
        'FECHA DE EMISIÓN': '11/01/2026',
        ESTADO: 'Emitido',
        'CC / OT': 'OT-100',
        SKU: 'HPI-02',
        ARTICULO: 'TUERCA',
        CANTIDAD: 4,
        MONEDA: 'DOLARES',
      },
      {
        'N° DE OC': 102,
        'FECHA DE EMISIÓN': '12/01/2026',
        ESTADO: 'Anulado',
        'CC / OT': 'OT-100',
        SKU: 'HPI-03',
        ARTICULO: 'ARANDELA',
        CANTIDAD: 1,
        MONEDA: 'SOLES',
      },
    ];

    const result = parsearOrdenesCompra(rawRows);
    expect(result).toHaveLength(2);
    expect(result.map((r) => r.idOc)).toEqual(['100', '101']);
  });

  it('TC-04: debe normalizar códigos con espacios o minúsculas', () => {
    const rawRows = [
      {
        'N° DE RQ': ' 15 ',
        'FECHA DE RQ': '02/01/2026',
        'ESTADO RQ': ' Aceptado ',
        'OT / CC': ' ot-500 ',
        SKU: ' hpi-abc ',
        'DESCRIPCIÓN DEL ITEM': 'TEST',
        CANTIDAD: ' 2 ',
      },
    ];

    const result = parsearRequerimientos(rawRows);
    expect(result[0].otCc).toBe('OT-500');
    expect(result[0].sku).toBe('HPI-ABC');
    expect(result[0].cantidad).toBe(2);
  });
});
