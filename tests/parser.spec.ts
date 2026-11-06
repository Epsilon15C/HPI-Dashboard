import { describe, it, expect } from 'vitest';
import {
  parsearRequerimientos,
  parsearOrdenesCompra,
  parsearMovimientosAlmacen,
} from '@/core/parser';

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

  it('TC-18: debe parsear únicamente salidas de almacén y extraer correctamente la OT desde NOTA INGRESO', () => {
    const rawRows = [
      {
        'N° DOCUMENTO': 'REL-5505',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-12375',
        ARTICULO: 'BACKUPRING',
        CANTIDAD: 4.0,
        'NOTA INGRESO': 'PARA OT - 2309',
      },
      {
        'N° DOCUMENTO': 'REL-5504',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-12391',
        ARTICULO: 'STUD',
        CANTIDAD: 1.0,
        'NOTA INGRESO': 'OT- 2309',
      },
      {
        'N° DOCUMENTO': 'REL-5503',
        'FECHA DE MOVIMIENTO': '05-11-2026',
        MOVIMIENTO: 'Ajuste', // Debe ignorarse
        SKU: 'REP-20200',
        ARTICULO: 'U-SEAL',
        CANTIDAD: 3.0,
        'NOTA INGRESO': 'CONTEO FISICO',
      },
      {
        'N° DOCUMENTO': 'REL-5502',
        'FECHA DE MOVIMIENTO': '05-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-20201',
        ARTICULO: 'ORING',
        CANTIDAD: 1.0,
        'NOTA INGRESO': 'PARA OPERACIONES', // Es un centro de costo CC-OPERACIONES
      },
    ];

    const result = parsearMovimientosAlmacen(rawRows);
    expect(result).toHaveLength(3);
    expect(result[0].ot).toBe('OT-2309');
    expect(result[0].sku).toBe('REP-12375');
    expect(result[0].cantidad).toBe(4);
    expect(result[1].ot).toBe('OT-2309');
    expect(result[2].ot).toBe('CC-OPERACIONES');
  });

  it('TC-19: debe normalizar robustamente notas de ingreso con variaciones tipográficas ("PORA OT-2032", "OT 2325", "O.T. 2325", etc.)', () => {
    const rawRows = [
      {
        'N° DOCUMENTO': 'REL-1',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-01',
        CANTIDAD: 5,
        'NOTA INGRESO': 'PORA OT-2032',
      },
      {
        'N° DOCUMENTO': 'REL-2',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-02',
        CANTIDAD: 2,
        'NOTA INGRESO': 'OT 2325',
      },
      {
        'N° DOCUMENTO': 'REL-3',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-03',
        CANTIDAD: 3,
        'NOTA INGRESO': 'O.T. 2325',
      },
      {
        'N° DOCUMENTO': 'REL-4',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-04',
        CANTIDAD: 4,
        'NOTA INGRESO': 'OT: 2325',
      },
      {
        'N° DOCUMENTO': 'REL-5',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-05',
        CANTIDAD: 1,
        'NOTA INGRESO': 'PARA STOCK Y 2361',
      },
    ];

    const result = parsearMovimientosAlmacen(rawRows);
    expect(result).toHaveLength(5);
    expect(result[0].ot).toBe('OT-2032');
    expect(result[1].ot).toBe('OT-2325');
    expect(result[2].ot).toBe('OT-2325');
    expect(result[3].ot).toBe('OT-2325');
    expect(result[4].ot).toBe('OT-2361');
  });

  it('TC-20: debe descartar movimientos de salida si NOTA INGRESO no contiene ningún número de OT ni CC válido', () => {
    const rawRows = [
      {
        'N° DOCUMENTO': 'REL-10',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-01',
        CANTIDAD: 10,
        'NOTA INGRESO': 'CONTEO FISICO', // Sin OT
      },
      {
        'N° DOCUMENTO': 'REL-11',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-02',
        CANTIDAD: 5,
        'NOTA INGRESO': 'ERROR DE CONTEO', // Sin OT
      },
      {
        'N° DOCUMENTO': 'REL-12',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-03',
        CANTIDAD: 2,
        'NOTA INGRESO': 'PARA STOCK', // Sin OT
      },
      {
        'N° DOCUMENTO': 'REL-13',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-04',
        CANTIDAD: 1,
        'NOTA INGRESO': '', // Vacío
      },
      {
        'N° DOCUMENTO': 'REL-14',
        'FECHA DE MOVIMIENTO': '06-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-05',
        CANTIDAD: 8,
        'NOTA INGRESO': 'OT- 2309', // Con OT válida
      },
    ];

    const result = parsearMovimientosAlmacen(rawRows);
    expect(result).toHaveLength(1);
    expect(result[0].ot).toBe('OT-2309');
    expect(result[0].sku).toBe('REP-05');
    expect(result[0].cantidad).toBe(8);
  });

  it('TC-21: debe normalizar OTs escritas como número puro ("3454") en RQ, OC y Almacén al formato canónico "OT-3454"', () => {
    const rawRqs = [
      {
        'N° DE RQ': 1,
        'FECHA DE RQ': '02/01/2026',
        'ESTADO RQ': 'Aceptado',
        'OT / CC': '3454', // Número puro
        SKU: 'REP-100',
        CANTIDAD: 10,
      },
    ];

    const rawOcs = [
      {
        'N° DE OC': 1,
        'FECHA DE EMISIÓN': '03/01/2026',
        ESTADO: 'Emitido',
        'CC / OT': '3454', // Número puro
        SKU: 'REP-100',
        CANTIDAD: 6,
        MONEDA: 'SOLES',
      },
    ];

    const rawAlm = [
      {
        'N° DOCUMENTO': 'REL-99',
        'FECHA DE MOVIMIENTO': '04-11-2026',
        MOVIMIENTO: 'Salida',
        SKU: 'REP-100',
        CANTIDAD: 4,
        'NOTA INGRESO': 'PORA OT-3454', // Con typo y texto
      },
    ];

    const parsedRq = parsearRequerimientos(rawRqs);
    const parsedOc = parsearOrdenesCompra(rawOcs);
    const parsedAlm = parsearMovimientosAlmacen(rawAlm);

    expect(parsedRq[0].otCc).toBe('OT-3454');
    expect(parsedOc[0].ccOt).toBe('OT-3454');
    expect(parsedAlm[0].ot).toBe('OT-3454');
  });
});
