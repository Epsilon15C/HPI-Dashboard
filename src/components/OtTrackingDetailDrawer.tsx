'use client';

import React from 'react';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Calendar,
  FileText,
  ExternalLink,
  Wrench,
} from 'lucide-react';
import { SeguimientoOTProcesado } from '@/domain/types';

interface OtTrackingDetailDrawerProps {
  otItem: SeguimientoOTProcesado | null;
  onClose: () => void;
  matchingProcurementOt?: string | null;
  onJumpToProcurement?: (codigoOt: string) => void;
}

function formatFechaBonita(fecha?: string): string {
  if (!fecha) return '—';
  const partes = fecha.split('-');
  if (partes.length !== 3) return fecha;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export const OtTrackingDetailDrawer: React.FC<OtTrackingDetailDrawerProps> = ({
  otItem,
  onClose,
  matchingProcurementOt,
  onJumpToProcurement,
}) => {
  if (!otItem) return null;

  const renderPlazoBanner = () => {
    switch (otItem.estadoPlazoCalculado) {
      case 'RETRASADA':
        return (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <div className="font-bold text-table">
                OT Retrasada por {otItem.diasAtraso}{' '}
                {otItem.diasAtraso === 1 ? 'día' : 'días'}
              </div>
              <div className="text-meta text-rose-700">
                La fecha de entrega acordada ({formatFechaBonita(otItem.fechaPorEntregar)}) ya venció.
              </div>
            </div>
          </div>
        );
      case 'POR_VENCER':
        return (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 flex items-center gap-3">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <div className="font-bold text-table">
                Entrega próxima ({otItem.diasRestantes === 0 ? 'vence hoy' : `en ${otItem.diasRestantes} días`})
              </div>
              <div className="text-meta text-amber-700">
                Fecha acordada: {formatFechaBonita(otItem.fechaPorEntregar)}.
              </div>
            </div>
          </div>
        );
      case 'EN_PLAZO':
        return (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-bold text-table">
                En fecha ({otItem.diasRestantes} días restantes)
              </div>
              <div className="text-meta text-emerald-700">
                Entrega acordada para el {formatFechaBonita(otItem.fechaPorEntregar)}.
              </div>
            </div>
          </div>
        );
      case 'SIN_FECHA_ENTREGA':
        return (
          <div className="bg-slate-100 border border-slate-200 text-slate-700 rounded-xl p-4 flex items-center gap-3">
            <Calendar className="w-5 h-5 text-slate-500 shrink-0" />
            <div>
              <div className="font-bold text-table">Sin fecha de entrega acordada</div>
              <div className="text-meta text-slate-600">
                {otItem.diasEnTaller !== null
                  ? `Lleva ${otItem.diasEnTaller} días en taller desde su ingreso.`
                  : 'Pendiente de aprobación o programación.'}
              </div>
            </div>
          </div>
        );
      case 'ENTREGADA_A_TIEMPO':
        return (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-bold text-table">Cerrada · Entregada dentro del plazo</div>
              <div className="text-meta text-emerald-700">
                Despacho / cierre dentro de la fecha comprometida.
              </div>
            </div>
          </div>
        );
      case 'ENTREGADA_FUERA_FECHA':
        return (
          <div className="bg-orange-50 border border-orange-200 text-orange-800 rounded-xl p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-orange-600 shrink-0" />
            <div>
              <div className="font-bold text-table">
                Cerrada · Entregada fuera de fecha
                {otItem.diasAtraso > 0 ? ` (+${otItem.diasAtraso} días)` : ''}
              </div>
              <div className="text-meta text-orange-700">
                Ya completada/cerrada, pero superó la fecha acordada.
              </div>
            </div>
          </div>
        );
      default:
        return (
          <div className="bg-slate-100 border border-slate-200 text-slate-700 rounded-xl p-4 flex items-center gap-3">
            <FileText className="w-5 h-5 text-slate-500 shrink-0" />
            <div>
              <div className="font-bold text-table">OT Cerrada / Inactiva</div>
              <div className="text-meta text-slate-600">Estado: {otItem.estadoEfectivo}</div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col z-10 animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xl font-black text-slate-900">
                OT {otItem.ot}
              </span>
              {otItem.esGarantia && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-meta font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Garantía
                </span>
              )}
              {otItem.prioridad && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-meta font-bold border ${
                    otItem.prioridad.toLowerCase() === 'urgente'
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : otItem.prioridad.toLowerCase() === 'alta'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  Prioridad {otItem.prioridad}
                </span>
              )}
            </div>
            <p className="text-table font-semibold text-slate-700 mt-1">
              {otItem.cliente || 'Cliente no especificado'}
            </p>
            <p className="text-meta text-slate-500">
              {otItem.componente || 'Sin descripción de componente'}{' '}
              {otItem.unidadNegocio ? `· ${otItem.unidadNegocio}` : ''}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
            aria-label="Cerrar detalle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {renderPlazoBanner()}

          {/* Estado Efectivo vs Original */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-meta font-bold uppercase tracking-wider text-slate-500">
                Estado Efectivo
              </span>
              <span className="font-bold text-table px-3 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                {otItem.estadoEfectivo || 'Sin estado'}
              </span>
            </div>
            {otItem.esGarantia &&
              otItem.estadoOriginal &&
              otItem.estadoOriginal.toLowerCase() !== 'en garantia' &&
              otItem.estadoOriginal.toLowerCase() !== 'en garantía' && (
                <p className="text-meta text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2">
                  <strong>Regla de Garantía aplicada:</strong> El Excel reportaba{' '}
                  <em>&ldquo;{otItem.estadoOriginal}&rdquo;</em>, pero al iniciar con{' '}
                  <code>G</code> se clasifica automáticamente como <strong>En Garantía</strong>.
                </p>
              )}
          </div>

          {/* Fechas Clave del Ciclo de Vida */}
          <div>
            <h3 className="text-table font-bold text-slate-800 mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Hitos y Fechas Clave</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Fecha de Ingreso</div>
                <div className="text-body font-bold text-slate-800 mt-0.5">
                  {formatFechaBonita(otItem.fechaIngreso)}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Fecha de Aprobación</div>
                <div className="text-body font-bold text-slate-800 mt-0.5">
                  {formatFechaBonita(otItem.fechaAprobacion)}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">
                  Fecha de Entrega Acordada
                </div>
                <div className="text-body font-bold text-slate-800 mt-0.5">
                  {formatFechaBonita(otItem.fechaPorEntregar)}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Plazo Comprometido</div>
                <div className="text-body font-bold text-slate-800 mt-0.5">
                  {otItem.numDias !== undefined ? `${otItem.numDias} días` : '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Fecha de Evaluación</div>
                <div className="text-table font-semibold text-slate-700 mt-0.5">
                  {formatFechaBonita(otItem.fechaEvaluacion)}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Envío Evaluación</div>
                <div className="text-table font-semibold text-slate-700 mt-0.5">
                  {formatFechaBonita(otItem.fechaEnvioEvaluacion)}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Fecha de Término</div>
                <div className="text-table font-semibold text-slate-700 mt-0.5">
                  {formatFechaBonita(otItem.fechaTermino)}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <div className="text-meta text-slate-500">Fecha de Despacho</div>
                <div className="text-table font-semibold text-slate-700 mt-0.5">
                  {formatFechaBonita(otItem.fechaDespacho)}
                </div>
              </div>
            </div>
          </div>

          {/* Fechas Proyectadas */}
          {(otItem.fechaProyectada1 ||
            otItem.fechaProyectada2 ||
            otItem.fechaProyectadaTaller) && (
            <div>
              <h3 className="text-table font-bold text-slate-800 mb-2">
                Reprogramaciones / Fechas Proyectadas
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Proyectada 1</div>
                  <div className="text-table font-semibold text-slate-800">
                    {formatFechaBonita(otItem.fechaProyectada1)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Proyectada 2</div>
                  <div className="text-table font-semibold text-slate-800">
                    {formatFechaBonita(otItem.fechaProyectada2)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Proy. Taller</div>
                  <div className="text-table font-semibold text-slate-800">
                    {formatFechaBonita(otItem.fechaProyectadaTaller)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Trazabilidad Administrativa */}
          <div>
            <h3 className="text-table font-bold text-slate-800 mb-2 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-slate-500" />
              <span>Información Comercial y Despacho</span>
            </h3>
            <div className="grid grid-cols-2 gap-3 text-table">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-meta text-slate-500 block">Cotización</span>
                <span className="font-semibold text-slate-800">
                  {otItem.cotizacion || '—'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-meta text-slate-500 block">OC Cliente</span>
                <span className="font-semibold text-slate-800">
                  {otItem.oc || '—'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-meta text-slate-500 block">Picking</span>
                <span className="font-semibold text-slate-800">
                  {otItem.picking || '—'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-meta text-slate-500 block">Facturas</span>
                <span className="font-semibold text-slate-800">
                  {otItem.facturas || '—'}
                </span>
              </div>
              {otItem.guias && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 col-span-2">
                  <span className="text-meta text-slate-500 block">Guías</span>
                  <span className="font-semibold text-slate-800">{otItem.guias}</span>
                </div>
              )}
            </div>
          </div>

          {/* Observaciones */}
          {otItem.observaciones && (
            <div>
              <h3 className="text-table font-bold text-slate-800 mb-2">
                Observaciones
              </h3>
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/70 text-table text-slate-700 whitespace-pre-wrap">
                {otItem.observaciones}
              </div>
            </div>
          )}

          {/* Cruce directo con Abastecimiento si existe */}
          {matchingProcurementOt && onJumpToProcurement && (
            <div className="pt-2">
              <button
                onClick={() => {
                  onJumpToProcurement(matchingProcurementOt);
                  onClose();
                }}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-table flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
              >
                <span>Ver Abastecimiento de {matchingProcurementOt}</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
