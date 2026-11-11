import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import path from 'path';
import {
  extraerFilasDesdeHojaSeguimiento,
  parsearSeguimientoOt,
} from '@/core/otTrackingParser';

describe('TDD: Parser de Seguimiento de OT (SPEC_SEGUIMIENTO_OT.md)', () => {
  it('TC-OT-01: debe detectar la fila real de cabeceras saltando la fila agrupada', () => {
    const matriz = [
      ['RECEPCIÓN DEL COMPONENTE', null, null, 'PLANEAMIENTO'],
      ['', 'Unidad de Negocio', 'OT', 'Cliente', 'Estado OT', 'Fecha de Ingreso'],
      ['1', 'Hidráulica', '2411', 'CLIENTE A', 'Recibido', '2026-11-10'],
      ['2', 'Hidráulica', '', 'FILA SIN OT', '', ''], // tiene datos pero sin OT: parser la descarta
    ];

    const filas = extraerFilasDesdeHojaSeguimiento(matriz);
    expect(filas).toHaveLength(2);
    expect(filas[0]['OT']).toBe('2411');

    const registros = parsearSeguimientoOt(filas);
    expect(registros).toHaveLength(1);
    expect(registros[0].ot).toBe('2411');
    expect(registros[0].unidadNegocio).toBe('Hidráulica');
    expect(registros[0].fechaIngreso).toBe('2026-11-10');
  });

  it('TC-OT-02: debe descartar fechas inválidas 0000-00-00 y normalizar timestamps a YYYY-MM-DD', () => {
    const filas = [
      {
        OT: '2385',
        'Estado OT': 'En reparación',
        'Fecha de Ingreso': '2026-10-27',
        'Fecha Aprobación': '0000-00-00 00:00:00',
        'Fecha por Entregar': '',
      },
      {
        OT: '2397',
        'Estado OT': 'En reparación',
        'Fecha de Ingreso': '2026-11-09',
        'Fecha Aprobación': '2026-11-09 14:42:41',
        'Fecha por Entregar': '2026-11-11 14:42:41',
      },
    ];

    const registros = parsearSeguimientoOt(filas);
    expect(registros).toHaveLength(2);

    expect(registros[0].fechaAprobacion).toBe('');
    expect(registros[0].fechaPorEntregar).toBe('');

    expect(registros[1].fechaAprobacion).toBe('2026-11-09');
    expect(registros[1].fechaPorEntregar).toBe('2026-11-11');
  });

  it('TC-OT-03: Regla de Garantía — si OT empieza con G debe ignorar Estado OT y asumir En Garantía', () => {
    const filas = [
      {
        OT: 'G.2352.1',
        Cliente: 'JYA HYDRAULIC PERU S.A.C.',
        'Estado OT': 'Liquidado/Facturado',
        'Fecha de Ingreso': '2026-10-14',
        'Fecha Aprobación': '2026-10-09 15:36:49',
        'Fecha por Entregar': '2026-10-16 15:36:49',
        Facturas: 'F001-00002360',
      },
      {
        OT: '2399',
        Cliente: 'CLIENTE B',
        'Estado OT': 'Liquidado/Facturado',
        'Fecha de Ingreso': '2026-11-09',
      },
    ];

    const registros = parsearSeguimientoOt(filas);
    expect(registros).toHaveLength(2);

    expect(registros[0].esGarantia).toBe(true);
    expect(registros[0].estadoEfectivo).toBe('En Garantía');
    expect(registros[0].estadoOriginal).toBe('Liquidado/Facturado');
    expect(registros[0].facturas).toBe('F001-00002360');

    expect(registros[1].esGarantia).toBe(false);
    expect(registros[1].estadoEfectivo).toBe('Liquidado/Facturado');
  });

  it('TC-OT-04: Regla de Garantía insensible a mayúsculas y espacios', () => {
    const filas = [
      {
        OT: ' g.2070.1 ',
        'Estado OT': 'Completado',
        Prioridad: 'Seleccione',
      },
    ];

    const registros = parsearSeguimientoOt(filas);
    expect(registros).toHaveLength(1);
    expect(registros[0].ot).toBe('G.2070.1');
    expect(registros[0].esGarantia).toBe(true);
    expect(registros[0].estadoEfectivo).toBe('En Garantía');
    expect(registros[0].prioridad).toBeUndefined();
  });

  it('TC-OT-12 (Parser real): debe leer los 194 registros de SEGUIMIENTO_OT.xlsx y forzar las 8 OTs G.* a En Garantía', () => {
    const filePath = path.resolve(__dirname, '../SEGUIMIENTO_OT.xlsx');
    const wb = XLSX.readFile(filePath);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const matriz = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' });

    const filas = extraerFilasDesdeHojaSeguimiento(matriz);
    const registros = parsearSeguimientoOt(filas);

    expect(registros).toHaveLength(194);

    const garantias = registros.filter((r) => r.esGarantia);
    expect(garantias).toHaveLength(8);
    expect(garantias.every((g) => g.estadoEfectivo === 'En Garantía')).toBe(true);

    const g2352 = registros.find((r) => r.ot === 'G.2352.1');
    expect(g2352).toBeDefined();
    expect(g2352!.estadoOriginal).toBe('Liquidado/Facturado');
    expect(g2352!.estadoEfectivo).toBe('En Garantía');
  });
});
