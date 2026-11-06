import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import path from 'path';
import { parsearRequerimientos, parsearOrdenesCompra } from '@/core/parser';
import { conciliarTodasLasOts, calcularMetricasGerenciales } from '@/core/metrics';

describe('TDD Integration Test: Archivos Reales de HPI', () => {
  it('debe leer y conciliar exitosamente los archivos reales REPORTE_RQ.xlsx y REPORTE_OC.xlsx', () => {
    const rqPath = path.resolve(__dirname, '../REPORTE_RQ.xlsx');
    const ocPath = path.resolve(__dirname, '../REPORTE_OC.xlsx');

    // Leer libros con SheetJS
    const wbRq = XLSX.readFile(rqPath);
    const wsRq = wbRq.Sheets[wbRq.SheetNames[0]];
    const rawRqs = XLSX.utils.sheet_to_json<Record<string, any>>(wsRq);

    const wbOc = XLSX.readFile(ocPath);
    const wsOc = wbOc.Sheets[wbOc.SheetNames[0]];
    const rawOcs = XLSX.utils.sheet_to_json<Record<string, any>>(wsOc);

    expect(rawRqs.length).toBeGreaterThan(10000);
    expect(rawOcs.length).toBeGreaterThan(5000);

    // Parsear
    const rqs = parsearRequerimientos(rawRqs);
    const ocs = parsearOrdenesCompra(rawOcs);

    expect(rqs.length).toBeGreaterThan(10000);
    expect(ocs.length).toBeGreaterThan(5000);

    // Validar que solo hay "Aceptado" en RQ
    expect(rqs.every((r) => r.estadoRq === 'Aceptado')).toBe(true);

    // Validar que solo hay "Aprobado" y "Emitido" en OC
    expect(ocs.every((o) => o.estado === 'Aprobado' || o.estado === 'Emitido')).toBe(true);

    // Conciliar OTs
    const balances = conciliarTodasLasOts(rqs, ocs);
    expect(balances.length).toBeGreaterThan(350);

    // Métricas gerenciales
    const metricas = calcularMetricasGerenciales(rqs, ocs);
    expect(metricas.totalOts).toBe(balances.length);
    expect(metricas.porcentajeCoberturaGlobal).toBeGreaterThan(0);
    expect(metricas.montoTotalSoles).toBeGreaterThan(0);

    // Tomar una OT de muestra
    const muestra = balances.find((b) => b.codigoOt === 'OT-2050');
    expect(muestra).toBeDefined();
    expect(muestra!.items.length).toBeGreaterThan(0);
  });
});
