import { describe, it, expect } from 'vitest';
import { ItemRequerimiento, ItemOrdenCompra, ItemSalidaAlmacen } from '@/domain/types';
import { conciliarOt } from '@/core/matcher';

describe('TDD Suite: Conciliador de OT y SKU (SPEC Grupo 2)', () => {
  it('TC-05: debe consolidar múltiples RQs del mismo SKU dentro de una misma OT', () => {
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-100',
        sku: 'HPI-01',
        descripcion: 'PERNO M5',
        cantidad: 3,
      },
      {
        idRq: '2',
        fechaRq: '2026-01-11',
        estadoRq: 'Aceptado',
        otCc: 'OT-100',
        sku: 'HPI-01',
        descripcion: 'PERNO M5',
        cantidad: 2,
      },
    ];

    const ocs: ItemOrdenCompra[] = [];

    const balance = conciliarOt('OT-100', rqs, ocs);

    expect(balance.items).toHaveLength(1);
    expect(balance.items[0].sku).toBe('HPI-01');
    expect(balance.items[0].cantidadSolicitada).toBe(5);
    expect(balance.items[0].cantidadComprada).toBe(0);
    expect(balance.items[0].saldoPendiente).toBe(5);
    expect(balance.items[0].estadoCobertura).toBe('PENDIENTE');
  });

  it('TC-06: debe consolidar múltiples OCs del mismo SKU (entregas parciales)', () => {
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-100',
        sku: 'HPI-01',
        descripcion: 'PERNO M5',
        cantidad: 10,
      },
    ];

    const ocs: ItemOrdenCompra[] = [
      {
        idOc: 'OC-101',
        fechaEmision: '2026-01-12',
        ccOt: 'OT-100',
        sku: 'HPI-01',
        articulo: 'PERNO M5',
        cantidad: 4,
        moneda: 'SOLES',
        estado: 'Aprobado',
      },
      {
        idOc: 'OC-102',
        fechaEmision: '2026-01-14',
        ccOt: 'OT-100',
        sku: 'HPI-01',
        articulo: 'PERNO M5',
        cantidad: 6,
        moneda: 'SOLES',
        estado: 'Emitido',
      },
    ];

    const balance = conciliarOt('OT-100', rqs, ocs);

    expect(balance.items).toHaveLength(1);
    expect(balance.items[0].cantidadSolicitada).toBe(10);
    expect(balance.items[0].cantidadComprada).toBe(10);
    expect(balance.items[0].saldoPendiente).toBe(0);
    expect(balance.items[0].estadoCobertura).toBe('COMPLETO');
    expect(balance.items[0].ordenesCompra).toHaveLength(2);
  });

  it('TC-07: debe marcar como COMPLETO cuando Qty_OC >= Qty_RQ', () => {
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-200',
        sku: 'HPI-9432',
        descripcion: 'PERNO HEXAGONAL',
        cantidad: 2,
      },
    ];
    const ocs: ItemOrdenCompra[] = [
      {
        idOc: 'OC-201',
        fechaEmision: '2026-01-15',
        ccOt: 'OT-200',
        sku: 'HPI-9432',
        articulo: 'PERNO HEXAGONAL',
        cantidad: 2,
        moneda: 'SOLES',
        estado: 'Aprobado',
      },
    ];

    const balance = conciliarOt('OT-200', rqs, ocs);
    expect(balance.items[0].estadoCobertura).toBe('COMPLETO');
    expect(balance.items[0].saldoPendiente).toBe(0);
  });

  it('TC-08: debe marcar como PARCIAL cuando 0 < Qty_OC < Qty_RQ', () => {
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-300',
        sku: 'HPI-A1',
        descripcion: 'VALVULA HIDRAULICA',
        cantidad: 10,
      },
    ];
    const ocs: ItemOrdenCompra[] = [
      {
        idOc: 'OC-301',
        fechaEmision: '2026-01-15',
        ccOt: 'OT-300',
        sku: 'HPI-A1',
        articulo: 'VALVULA HIDRAULICA',
        cantidad: 4,
        moneda: 'SOLES',
        estado: 'Aprobado',
      },
    ];

    const balance = conciliarOt('OT-300', rqs, ocs);
    expect(balance.items[0].estadoCobertura).toBe('PARCIAL');
    expect(balance.items[0].saldoPendiente).toBe(6);
  });

  it('TC-09: debe marcar como PENDIENTE cuando Qty_OC == 0', () => {
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-400',
        sku: 'HPI-PEND',
        descripcion: 'FILTRO DE ACEITE',
        cantidad: 3,
      },
    ];
    const ocs: ItemOrdenCompra[] = [];

    const balance = conciliarOt('OT-400', rqs, ocs);
    expect(balance.items[0].estadoCobertura).toBe('PENDIENTE');
    expect(balance.items[0].saldoPendiente).toBe(3);
  });

  it('TC-10: debe manejar sobreatención (Qty_OC > Qty_RQ) sin saldos negativos', () => {
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-500',
        sku: 'HPI-EXTRA',
        descripcion: 'ARANDELA',
        cantidad: 2,
      },
    ];
    const ocs: ItemOrdenCompra[] = [
      {
        idOc: 'OC-501',
        fechaEmision: '2026-01-15',
        ccOt: 'OT-500',
        sku: 'HPI-EXTRA',
        articulo: 'ARANDELA',
        cantidad: 5,
        moneda: 'SOLES',
        estado: 'Aprobado',
      },
    ];

    const balance = conciliarOt('OT-500', rqs, ocs);
    expect(balance.items[0].estadoCobertura).toBe('COMPLETO');
    expect(balance.items[0].saldoPendiente).toBe(0);
    expect(balance.items[0].cantidadComprada).toBe(5);
  });

  it('TC-11: debe registrar COMPRA DIRECTA si un ítem fue comprado para la OT sin tener RQ', () => {
    const rqs: ItemRequerimiento[] = [];
    const ocs: ItemOrdenCompra[] = [
      {
        idOc: 'OC-601',
        fechaEmision: '2026-01-15',
        ccOt: 'OT-600',
        sku: 'HPI-DIRECT',
        articulo: 'REPUESTO URGENTE TALLER',
        cantidad: 1,
        moneda: 'SOLES',
        estado: 'Aprobado',
      },
    ];

    const balance = conciliarOt('OT-600', rqs, ocs);
    expect(balance.items).toHaveLength(1);
    expect(balance.items[0].sku).toBe('HPI-DIRECT');
    expect(balance.items[0].estadoCobertura).toBe('COMPRA DIRECTA');
    expect(balance.items[0].cantidadSolicitada).toBe(0);
    expect(balance.items[0].cantidadComprada).toBe(1);
    expect(balance.items[0].saldoPendiente).toBe(0);
  });

  it('TC-17: debe marcar como COMPLETO cuando Stock Almacén + Compra OC cubren la solicitud', () => {
    // Requerimiento: 20 unidades
    const rqs: ItemRequerimiento[] = [
      {
        idRq: '1',
        fechaRq: '2026-01-10',
        estadoRq: 'Aceptado',
        otCc: 'OT-2309',
        sku: 'REP-100',
        descripcion: 'VALVULA',
        cantidad: 20,
      },
    ];

    // Almacén: 4 unidades despachadas
    const salidasAlmacen: ItemSalidaAlmacen[] = [
      {
        idDocumento: 'REL-5505',
        movimiento: 'Salida',
        ot: 'OT-2309',
        sku: 'REP-100',
        cantidad: 4,
      },
    ];

    // Compra: 16 unidades compradas
    const ocs: ItemOrdenCompra[] = [
      {
        idOc: 'OC-901',
        fechaEmision: '2026-01-15',
        ccOt: 'OT-2309',
        sku: 'REP-100',
        articulo: 'VALVULA',
        cantidad: 16,
        moneda: 'SOLES',
        estado: 'Aprobado',
      },
    ];

    const balance = conciliarOt('OT-2309', rqs, ocs, salidasAlmacen);

    expect(balance.items).toHaveLength(1);
    const item = balance.items[0];
    expect(item.cantidadSolicitada).toBe(20);
    expect(item.cantidadAlmacen).toBe(4);
    expect(item.cantidadComprada).toBe(16);
    expect(item.cantidadAtendidaTotal).toBe(20);
    expect(item.saldoPendiente).toBe(0);
    expect(item.estadoCobertura).toBe('COMPLETO');
  });
});
