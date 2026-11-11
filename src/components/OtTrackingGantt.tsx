'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  ShieldCheck,
} from 'lucide-react';
import {
  BarraGanttOT,
  SeguimientoOTProcesado,
  TipoSegmentoGantt,
} from '@/domain/types';
import {
  calcularBarraGanttOt,
  diffDiasCalendario,
  getFechaHoyLocal,
  resolverVentanaGantt,
  sumarDiasIso,
} from '@/core/otTrackingMetrics';

interface OtTrackingGanttProps {
  items: SeguimientoOTProcesado[];
  fechaInicio: string;
  fechaFin: string;
  onSelectOt: (item: SeguimientoOTProcesado) => void;
}

function formatDiaMes(fechaIso: string): string {
  const partes = fechaIso.split('-');
  if (partes.length !== 3) return fechaIso;
  return `${partes[2]}/${partes[1]}`;
}

function getSegmentoStyle(tipo: TipoSegmentoGantt): {
  bg: string;
  label: string;
} {
  switch (tipo) {
    case 'ESPERA':
      return {
        bg: 'bg-amber-300/90 border border-amber-400',
        label: 'Evaluación / Espera Aprobación',
      };
    case 'COMPROMISO':
      return {
        bg: 'bg-blue-500 border border-blue-600',
        label: 'Plazo Comprometido',
      };
    case 'RETRASO':
      return {
        bg: 'bg-rose-500 border border-rose-600',
        label: 'Exceso / Retraso',
      };
  }
}

export const OtTrackingGantt: React.FC<OtTrackingGanttProps> = ({
  items,
  fechaInicio,
  fechaFin,
  onSelectOt,
}) => {
  const [soloConFechaEntrega, setSoloConFechaEntrega] = useState<boolean>(true);
  const fechaHoy = useMemo(() => getFechaHoyLocal(), []);

  const ventana = useMemo(
    () => resolverVentanaGantt(fechaInicio, fechaFin, fechaHoy),
    [fechaInicio, fechaFin, fechaHoy]
  );

  // Construir marcas de eje X (cada día si <= 35d, o cada 3/7 días si la ventana es más larga)
  const ticks = useMemo(() => {
    const paso =
      ventana.totalDias <= 32 ? 1 : ventana.totalDias <= 70 ? 3 : 7;
    const lista: Array<{ fecha: string; label: string; leftPct: number }> = [];
    for (let i = 0; i < ventana.totalDias; i += paso) {
      const f = sumarDiasIso(ventana.ventanaInicio, i);
      lista.push({
        fecha: f,
        label: formatDiaMes(f),
        leftPct: (i / ventana.totalDias) * 100,
      });
    }
    return lista;
  }, [ventana]);

  // Posición de línea vertical "Hoy"
  const hoyPct = useMemo(() => {
    if (fechaHoy < ventana.ventanaInicio || fechaHoy > ventana.ventanaFin) {
      return null;
    }
    const diff = diffDiasCalendario(fechaHoy, ventana.ventanaInicio) ?? 0;
    return ((diff + 0.5) / ventana.totalDias) * 100;
  }, [fechaHoy, ventana]);

  // Calcular barras Gantt y ordenar por urgencia/inicio
  const barras: BarraGanttOT[] = useMemo(() => {
    const list: BarraGanttOT[] = [];
    for (const item of items) {
      if (soloConFechaEntrega && !item.fechaPorEntregar) continue;
      const b = calcularBarraGanttOt(
        item,
        ventana.ventanaInicio,
        ventana.ventanaFin,
        fechaHoy
      );
      if (b) list.push(b);
    }

    return list.sort((a, b) => {
      // Retrasadas primero, luego por fechaPorEntregar o inicioReal
      const aRet = a.item.estadoPlazoCalculado === 'RETRASADA' ? 0 : 1;
      const bRet = b.item.estadoPlazoCalculado === 'RETRASADA' ? 0 : 1;
      if (aRet !== bRet) return aRet - bRet;
      if (aRet === 0) return b.item.diasAtraso - a.item.diasAtraso;
      return (a.item.fechaPorEntregar || a.inicioReal).localeCompare(
        b.item.fechaPorEntregar || b.inicioReal
      );
    });
  }, [items, soloConFechaEntrega, ventana, fechaHoy]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Toolbar y Leyenda */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-meta">
          <div className="flex items-center gap-1.5 font-bold text-slate-700">
            <CalendarRange className="w-4 h-4 text-blue-600" />
            <span>
              Ventana: {formatDiaMes(ventana.ventanaInicio)} al{' '}
              {formatDiaMes(ventana.ventanaFin)} ({ventana.totalDias} días)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-amber-300 border border-amber-400 inline-block" />
              Espera / Evaluación
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-blue-500 border border-blue-600 inline-block" />
              Plazo Comprometido
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-rose-500 border border-rose-600 inline-block" />
              Retraso
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-0.5 h-3.5 bg-rose-600 inline-block" />
              Hoy ({formatDiaMes(fechaHoy)})
            </span>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-table font-semibold text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={soloConFechaEntrega}
            onChange={(e) => setSoloConFechaEntrega(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Solo OTs con fecha de entrega programada</span>
        </label>
      </div>

      {/* Cuerpo del Gantt */}
      {barras.length === 0 ? (
        <div className="py-14 px-6 text-center text-slate-500 text-table">
          No hay OTs que se solapen con el rango{' '}
          <strong>
            {ventana.ventanaInicio} a {ventana.ventanaFin}
          </strong>{' '}
          con los filtros actuales. Prueba ampliar el rango de fechas o desactivar el filtro de fecha programada.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[880px]">
            {/* Cabecera del Eje Temporal */}
            <div className="flex border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
              <div className="w-64 shrink-0 px-4 py-2.5 border-r border-slate-200">
                OT / Cliente ({barras.length})
              </div>
              <div className="flex-1 relative h-9">
                {ticks.map((t) => (
                  <div
                    key={t.fecha}
                    style={{ left: `${t.leftPct}%` }}
                    className="absolute top-0 bottom-0 border-l border-slate-200/80 pl-1 flex items-center whitespace-nowrap"
                  >
                    {t.label}
                  </div>
                ))}
                {hoyPct !== null && (
                  <div
                    style={{ left: `${hoyPct}%` }}
                    className="absolute top-0 bottom-0 border-l-2 border-rose-500 z-10 pointer-events-none"
                  >
                    <span className="bg-rose-600 text-white text-[9px] font-black px-1 py-0.5 rounded-b">
                      HOY
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Filas de OTs */}
            <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
              {barras.map(({ item, segmentos }) => {
                const esRetrasada = item.estadoPlazoCalculado === 'RETRASADA';

                return (
                  <div
                    key={`${item.ot}-${item.fechaIngreso ?? ''}`}
                    onClick={() => onSelectOt(item)}
                    className={`flex items-center hover:bg-blue-50/40 transition-colors cursor-pointer ${
                      esRetrasada ? 'bg-rose-50/20' : ''
                    }`}
                  >
                    {/* Columna fija izquierda */}
                    <div className="w-64 shrink-0 px-4 py-2.5 border-r border-slate-200 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-black text-table text-slate-900 truncate">
                          OT {item.ot}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.esGarantia && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800">
                              <ShieldCheck className="w-3 h-3 mr-0.5" />G
                            </span>
                          )}
                          {esRetrasada && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                              <AlertTriangle className="w-3 h-3 mr-0.5" />+
                              {item.diasAtraso}d
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className="text-[11px] text-slate-500 truncate mt-0.5"
                        title={item.cliente}
                      >
                        {item.cliente || item.estadoEfectivo}
                      </div>
                    </div>

                    {/* Carril del Gantt */}
                    <div className="flex-1 relative h-11">
                      {/* Líneas guía verticales */}
                      {ticks.map((t) => (
                        <div
                          key={t.fecha}
                          style={{ left: `${t.leftPct}%` }}
                          className="absolute top-0 bottom-0 border-l border-slate-100 pointer-events-none"
                        />
                      ))}

                      {/* Línea vertical Hoy */}
                      {hoyPct !== null && (
                        <div
                          style={{ left: `${hoyPct}%` }}
                          className="absolute top-0 bottom-0 border-l-2 border-rose-500/70 z-10 pointer-events-none"
                        />
                      )}

                      {/* Barras de segmentos */}
                      {segmentos.map((seg, idx) => {
                        const style = getSegmentoStyle(seg.tipo);
                        return (
                          <div
                            key={`${seg.tipo}-${idx}`}
                            style={{
                              left: `${seg.leftPct}%`,
                              width: `${Math.max(seg.widthPct, 0.8)}%`,
                            }}
                            title={`OT ${item.ot} · ${style.label}: ${seg.inicio} → ${seg.fin}`}
                            className={`absolute top-1/2 -translate-y-1/2 h-5 rounded-sm shadow-xs ${style.bg} transition-opacity hover:opacity-90`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
