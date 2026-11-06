"use client";

import React from "react";
import {
  Calendar,
  Layers,
  CheckCircle,
  Clock,
  AlertTriangle,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { MetricasGerenciales, BalanceOT } from "@/domain/types";

interface ExecutiveDashboardProps {
  metricas: MetricasGerenciales;
  balances: BalanceOT[];
  fechaInicio: string;
  fechaFin: string;
  onFechaInicioChange: (fecha: string) => void;
  onFechaFinChange: (fecha: string) => void;
  onSelectOt: (ot: string) => void;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  metricas,
  balances,
  fechaInicio,
  fechaFin,
  onFechaInicioChange,
  onFechaFinChange,
  onSelectOt,
}) => {
  // Top 5 OTs con más ítems pendientes
  const otsCriticas = [...balances]
    .filter((b) => b.totalSkusPendientes > 0)
    .sort((a, b) => b.totalSkusPendientes - a.totalSkusPendientes)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Barra de Filtros Temporales */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-section-title font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            <span>Resumen Gerencial de Abastecimiento</span>
          </h2>
          <p className="text-table text-slate-500 mt-0.5">
            Filtra por período de solicitud o emisión para evaluar el ritmo de
            compras.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-table font-semibold text-slate-500">
              Desde:
            </span>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => onFechaInicioChange(e.target.value)}
              className="bg-transparent text-body font-bold text-slate-700 outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-table font-semibold text-slate-500">
              Hasta:
            </span>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => onFechaFinChange(e.target.value)}
              className="bg-transparent text-body font-bold text-slate-700 outline-none cursor-pointer"
            />
          </div>

          {(fechaInicio || fechaFin) && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  const hoy = new Date();
                  const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
                  onFechaInicioChange("2026-06-01");
                  onFechaFinChange(hoyStr);
                }}
                className="text-table font-bold text-blue-600 hover:text-blue-700 hover:underline px-2 py-1"
                title="Restablecer a 01/06/2026 hasta hoy"
              >
                Restablecer Rango
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => {
                  onFechaInicioChange("");
                  onFechaFinChange("");
                }}
                className="text-table font-semibold text-slate-500 hover:text-slate-800 hover:underline px-2 py-1"
                title="Ver todo el historial sin filtro de fecha"
              >
                Ver Todo
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Grid de KPIs Gerenciales */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        {/* Total OTs */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              Total OTs
            </span>
            <Layers className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-kpi font-black text-slate-900">
            {metricas.totalOts.toLocaleString()}
          </p>
          <span className="text-meta text-slate-400">Proyectos evaluados</span>
        </div>

        {/* OTs Completas */}
        <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200/80 shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              Completadas
            </span>
            <CheckCircle className="w-4 h-4" />
          </div>
          <p className="text-kpi font-black text-emerald-700">
            {metricas.totalOtsCompletas.toLocaleString()}
          </p>
          <span className="text-meta text-emerald-600 font-medium">
            100% materiales con OC
          </span>
        </div>

        {/* OTs En Proceso */}
        <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/80 shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              En Proceso
            </span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-kpi font-black text-amber-700">
            {metricas.totalOtsEnProceso.toLocaleString()}
          </p>
          <span className="text-meta text-amber-600 font-medium">
            Compras parciales
          </span>
        </div>

        {/* OTs Sin Atención */}
        <div className="bg-rose-50/60 p-4 rounded-xl border border-rose-200/80 shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-rose-600 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              Sin Atención
            </span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-kpi font-black text-rose-700">
            {metricas.totalOtsSinAtencion.toLocaleString()}
          </p>
          <span className="text-meta text-rose-600 font-medium">
            0% compras emitidas
          </span>
        </div>

        {/* Cobertura Global */}
        <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200/80 shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              % Cobertura
            </span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-kpi font-black text-blue-700">
            {metricas.porcentajeCoberturaGlobal}%
          </p>
          <span className="text-meta text-blue-600 font-medium">
            {metricas.totalSkusComprados.toLocaleString()} /{" "}
            {metricas.totalSkusRequeridos.toLocaleString()} SKUs
          </span>
        </div>

        {/* Monto Soles */}
        <div className="bg-slate-900 text-white p-4 rounded-xl shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              Comprometido S/
            </span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-kpi font-black text-white">
            S/{" "}
            {metricas.montoTotalSoles.toLocaleString(undefined, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </p>
          <span className="text-meta text-slate-400">Total en Soles</span>
        </div>

        {/* Monto Dólares */}
        <div className="bg-slate-900 text-white p-4 rounded-xl shadow-sm col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-meta font-bold uppercase tracking-wider">
              Comprometido US$
            </span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-kpi font-black text-white">
            $
            {metricas.montoTotalDolares.toLocaleString(undefined, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </p>
          <span className="text-meta text-slate-400">Total en Dólares</span>
        </div>
      </div>

      {/* Distribución y Alertas Críticas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Barra de progreso de OTs */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-1">
          <h3 className="text-body font-bold text-slate-800 mb-4">
            Estado Global de Órdenes de Trabajo
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-table mb-1">
                <span className="font-semibold text-emerald-700">
                  Completadas
                </span>
                <span className="font-bold text-slate-700">
                  {metricas.totalOts > 0
                    ? Math.round(
                        (metricas.totalOtsCompletas / metricas.totalOts) * 100,
                      )
                    : 0}
                  %
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-2.5 rounded-full"
                  style={{
                    width: `${metricas.totalOts > 0 ? (metricas.totalOtsCompletas / metricas.totalOts) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-table mb-1">
                <span className="font-semibold text-amber-700">En Proceso</span>
                <span className="font-bold text-slate-700">
                  {metricas.totalOts > 0
                    ? Math.round(
                        (metricas.totalOtsEnProceso / metricas.totalOts) * 100,
                      )
                    : 0}
                  %
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-amber-500 h-2.5 rounded-full"
                  style={{
                    width: `${metricas.totalOts > 0 ? (metricas.totalOtsEnProceso / metricas.totalOts) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-table mb-1">
                <span className="font-semibold text-rose-700">
                  Sin Atención
                </span>
                <span className="font-bold text-slate-700">
                  {metricas.totalOts > 0
                    ? Math.round(
                        (metricas.totalOtsSinAtencion / metricas.totalOts) *
                          100,
                      )
                    : 0}
                  %
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-rose-500 h-2.5 rounded-full"
                  style={{
                    width: `${metricas.totalOts > 0 ? (metricas.totalOtsSinAtencion / metricas.totalOts) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Top 5 OTs con más pendientes */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-body font-bold text-slate-800">
                Top OTs con Mayor Cantidad de Repuestos Pendientes
              </h3>
              <p className="text-table text-slate-500">
                Haz clic en cualquier OT para abrir de inmediato su detalle
                operativo.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {otsCriticas.length === 0 ? (
              <p className="text-table text-slate-400 py-4 text-center">
                ¡Excelente! No hay OTs con ítems pendientes en este rango.
              </p>
            ) : (
              otsCriticas.map((ot) => (
                <div
                  key={ot.codigoOt}
                  onClick={() => onSelectOt(ot.codigoOt)}
                  className="py-3 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-body font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                      {ot.codigoOt}
                    </span>
                    <div>
                      <p className="text-table font-semibold text-slate-800">
                        {ot.cliente || "Sin Cliente Especificado"}
                      </p>
                      <p className="text-meta text-slate-400">
                        {ot.unidadNegocio || "General"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <span className="text-table font-bold text-rose-600 block">
                        {ot.totalSkusPendientes} SKUs pendientes
                      </span>
                      <span className="text-meta text-slate-400">
                        {ot.porcentajeCoberturaItems}% cubierto
                      </span>
                    </div>
                    <span className="text-table font-semibold text-blue-600 hover:underline">
                      Ver detalle &rarr;
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
