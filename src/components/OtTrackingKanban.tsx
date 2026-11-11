'use client';

import React from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { MacroEtapaOT, SeguimientoOTProcesado } from '@/domain/types';

interface OtTrackingKanbanProps {
  items: SeguimientoOTProcesado[];
  incluirCerradas: boolean;
  onSelectOt: (item: SeguimientoOTProcesado) => void;
}

interface ColumnaKanbanConfig {
  key: MacroEtapaOT;
  titulo: string;
  subtitulo: string;
  headerBg: string;
  dotColor: string;
}

const COLUMNAS_ACTIVAS: ColumnaKanbanConfig[] = [
  {
    key: 'RECEPCION_EVALUACION',
    titulo: 'Recepción / Evaluación',
    subtitulo: 'Recibido, En evaluación, Eval. OK',
    headerBg: 'bg-slate-100 border-slate-200 text-slate-800',
    dotColor: 'bg-slate-500',
  },
  {
    key: 'ESPERA_APROBACION',
    titulo: 'Espera Aprobación',
    subtitulo: 'Cotización y V.B. Comercial',
    headerBg: 'bg-amber-50 border-amber-200 text-amber-900',
    dotColor: 'bg-amber-500',
  },
  {
    key: 'EN_REPARACION',
    titulo: 'En Reparación',
    subtitulo: 'Ejecución en taller',
    headerBg: 'bg-blue-50 border-blue-200 text-blue-900',
    dotColor: 'bg-blue-600',
  },
  {
    key: 'GARANTIA',
    titulo: 'En Garantía (G.*)',
    subtitulo: 'Atención de garantías',
    headerBg: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    dotColor: 'bg-indigo-600',
  },
];

const COLUMNA_CERRADA: ColumnaKanbanConfig = {
  key: 'CERRADA',
  titulo: 'Cerradas / Completadas',
  subtitulo: 'Completado, Liquidado, Anulado',
  headerBg: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  dotColor: 'bg-emerald-600',
};

function formatFechaCorta(fecha?: string): string {
  if (!fecha) return '—';
  const partes = fecha.split('-');
  if (partes.length !== 3) return fecha;
  return `${partes[2]}/${partes[1]}/${partes[0].slice(2)}`;
}

function getCardUrgenciaScore(item: SeguimientoOTProcesado): number {
  if (item.estadoPlazoCalculado === 'RETRASADA') return 10000 + item.diasAtraso;
  if (item.estadoPlazoCalculado === 'POR_VENCER') return 5000 - (item.diasRestantes ?? 0);
  if (item.estadoPlazoCalculado === 'EN_PLAZO') return 1000 - (item.diasRestantes ?? 0);
  if (item.estadoPlazoCalculado === 'SIN_FECHA_ENTREGA') return item.diasEnTaller ?? 0;
  return -1;
}

export const OtTrackingKanban: React.FC<OtTrackingKanbanProps> = ({
  items,
  incluirCerradas,
  onSelectOt,
}) => {
  const columnas = incluirCerradas
    ? [...COLUMNAS_ACTIVAS, COLUMNA_CERRADA]
    : COLUMNAS_ACTIVAS;

  return (
    <div className="overflow-x-auto pb-2">
      <div
        className={`grid gap-4 min-w-[920px] ${
          incluirCerradas ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {columnas.map((col) => {
          const tarjetas = items
            .filter((it) => it.macroEtapa === col.key)
            .sort((a, b) => getCardUrgenciaScore(b) - getCardUrgenciaScore(a));

          const retrasadasEnCol = tarjetas.filter(
            (t) => t.estadoPlazoCalculado === 'RETRASADA'
          ).length;

          return (
            <div
              key={col.key}
              className="bg-slate-100/70 border border-slate-200 rounded-2xl flex flex-col max-h-[72vh]"
            >
              {/* Header de columna */}
              <div
                className={`px-4 py-3 rounded-t-2xl border-b ${col.headerBg} flex items-start justify-between gap-2`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dotColor}`} />
                    <h3 className="text-table font-black truncate">{col.titulo}</h3>
                  </div>
                  <p className="text-[11px] opacity-75 truncate mt-0.5">
                    {col.subtitulo}
                  </p>
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="px-2 py-0.5 rounded-full text-meta font-black bg-white/80 text-slate-900 border border-black/10">
                    {tarjetas.length}
                  </span>
                  {retrasadasEnCol > 0 && (
                    <span className="mt-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">
                      {retrasadasEnCol} atr.
                    </span>
                  )}
                </div>
              </div>

              {/* Lista de tarjetas */}
              <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                {tarjetas.length === 0 ? (
                  <div className="text-center py-8 text-meta text-slate-400">
                    Sin OTs en esta etapa
                  </div>
                ) : (
                  tarjetas.map((item) => {
                    const esRetrasada = item.estadoPlazoCalculado === 'RETRASADA';
                    const esPorVencer = item.estadoPlazoCalculado === 'POR_VENCER';

                    return (
                      <button
                        key={`${item.ot}-${item.fechaIngreso ?? ''}`}
                        onClick={() => onSelectOt(item)}
                        className={`w-full text-left bg-white rounded-xl p-3 border shadow-xs hover:shadow-md transition-all cursor-pointer space-y-2 ${
                          esRetrasada
                            ? 'border-rose-300 border-l-4 border-l-rose-500'
                            : esPorVencer
                            ? 'border-amber-300 border-l-4 border-l-amber-500'
                            : 'border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        {/* Cabecera tarjeta */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-table text-slate-900">
                            OT {item.ot}
                          </span>
                          <div className="flex items-center gap-1">
                            {item.esGarantia && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800">
                                <ShieldCheck className="w-3 h-3" />
                                G
                              </span>
                            )}
                            {item.prioridad && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  item.prioridad.toLowerCase() === 'urgente'
                                    ? 'bg-rose-100 text-rose-700'
                                    : item.prioridad.toLowerCase() === 'alta'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.prioridad}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Cliente y componente */}
                        <div>
                          <div
                            className="text-meta font-bold text-slate-800 truncate"
                            title={item.cliente}
                          >
                            {item.cliente || 'Cliente sin especificar'}
                          </div>
                          <div
                            className="text-[11px] text-slate-500 line-clamp-2 mt-0.5"
                            title={item.componente}
                          >
                            {item.componente || 'Sin componente'}
                          </div>
                        </div>

                        {/* Estado específico y fechas */}
                        <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                          <span className="font-semibold text-slate-600 truncate">
                            {item.estadoEfectivo}
                          </span>
                          {item.unidadNegocio && (
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] shrink-0">
                              {item.unidadNegocio}
                            </span>
                          )}
                        </div>

                        {/* Fechas clave */}
                        <div className="grid grid-cols-3 gap-1 text-[10px] bg-slate-50 rounded-lg p-1.5 text-slate-600">
                          <div>
                            <span className="text-slate-400 block">Ing.</span>
                            <span className="font-semibold tabular-nums">
                              {formatFechaCorta(item.fechaIngreso)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Apr.</span>
                            <span className="font-semibold tabular-nums">
                              {item.fechaAprobacion ? (
                                formatFechaCorta(item.fechaAprobacion)
                              ) : (
                                <span className="text-amber-600">Pend.</span>
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Ent.</span>
                            <span className="font-bold text-slate-800 tabular-nums">
                              {formatFechaCorta(item.fechaPorEntregar)}
                            </span>
                          </div>
                        </div>

                        {/* Semáforo inferior */}
                        <div className="flex items-center justify-between">
                          {esRetrasada ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Retrasada {item.diasAtraso}d
                            </span>
                          ) : esPorVencer ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                              <Clock className="w-3.5 h-3.5" />
                              {item.diasRestantes === 0
                                ? 'Vence hoy'
                                : `Vence en ${item.diasRestantes}d`}
                            </span>
                          ) : item.estadoPlazoCalculado === 'EN_PLAZO' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              En plazo ({item.diasRestantes}d)
                            </span>
                          ) : item.estadoPlazoCalculado === 'SIN_FECHA_ENTREGA' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <Calendar className="w-3 h-3" />
                              {item.diasEnTaller !== null
                                ? `${item.diasEnTaller}d en taller`
                                : 'Sin fecha'}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">
                              Cerrada
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
