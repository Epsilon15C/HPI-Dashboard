import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import path from 'path';
import {
  parsearRequerimientos,
  parsearOrdenesCompra,
  parsearMovimientosAlmacen,
} from '@/core/parser';
import { conciliarTodasLasOts, calcularMetricasGerenciales } from '@/core/metrics';

describe('TDD Integration Test: Archivos Reales de HPI', () => {
  it('debe leer y conciliar exitosamente los 3 archivos reales: REPORTE_RQ, REPORTE_OC y Reporte-Ingresos-detallado', () => {
    const rqPath = path.resolve(__dirname, '../REPORTE_RQ.xlsx');
    const ocPath = path.resolve(__dirname, '../REPORTE_OC.xlsx');
    const almPath = path.resolve(__dirname, '../Reporte-Ingresos-detallado.xlsx');

    // Leer libros con SheetJS
    const wbRq = XLSX.readFile(rqPath);
    const wsRq = wbRq.Sheets[wbRq.SheetNames[0]];
    const rawRqs = XLSX.utils.sheet_to_json<Record<string, any>>(wsRq);

    const wbOc = XLSX.readFile(ocPath);
    const wsOc = wbOc.Sheets[wbOc.SheetNames[0]];
    const rawOcs = XLSX.utils.sheet_to_json<Record<string, any>>(wsOc);

    const wbAlm = XLSX.readFile(almPath);
    const wsAlm = wbAlm.Sheets[wbAlm.SheetNames[0]];
    const rawAlm = XLSX.utils.sheet_to_json<Record<string, any>>(wsAlm);

    expect(rawRqs.length).toBeGreaterThan(10000);
    expect(rawOcs.length).toBeGreaterThan(5000);
    expect(rawAlm.length).toBeGreaterThan(100);

    // Parsear
    const rqs = parsearRequerimientos(rawRqs);
    const ocs = parsearOrdenesCompra(rawOcs);
    const salidasAlmacen = parsearMovimientosAlmacen(rawAlm);

    expect(rqs.length).toBeGreaterThan(10000);
    expect(ocs.length).toBeGreaterThan(5000);
    expect(salidasAlmacen.length).toBeGreaterThan(100);

    // Conciliar OTs integrando Almacén
    const balances = conciliarTodasLasOts(rqs, ocs, salidasAlmacen);
    expect(balances.length).toBeGreaterThan(350);

    // Métricas gerenciales
    const metricas = calcularMetricasGerenciales(rqs, ocs, salidasAlmacen);
    expect(metricas.totalOts).toBe(balances.length);
    expect(metricas.porcentajeCoberturaGlobal).toBeGreaterThan(0);

    // Verificar OT-2309 (que tiene salidas en Reporte-Ingresos-detallado)
    const ot2309 = balances.find((b) => b.codigoOt === 'OT-2309');
    expect(ot2309).toBeDefined();
    expect(ot2309!.items.some((i) => i.cantidadAlmacen > 0)).toBe(true);
  });
});
