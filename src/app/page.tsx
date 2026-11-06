'use client';

import React, { useState, useMemo } from 'react';
import { Header } from '@/components/Header';
import { FileUploader } from '@/components/FileUploader';
import { ExecutiveDashboard } from '@/components/ExecutiveDashboard';
import { OtDetailView } from '@/components/OtDetailView';
import { ItemRequerimiento, ItemOrdenCompra } from '@/domain/types';
import {
  calcularMetricasGerenciales,
  conciliarTodasLasOts,
  filtrarPorRangoFechas,
} from '@/core/metrics';
import { LayoutDashboard, Wrench } from 'lucide-react';

export default function Home() {
  const [rqs, setRqs] = useState<ItemRequerimiento[]>([]);
  const [ocs, setOcs] = useState<ItemOrdenCompra[]>([]);
  const [tabActiva, setTabActiva] = useState<'GERENCIAL' | 'OPERATIVO'>('GERENCIAL');

  const [fechaInicio, setFechaInicio] = useState<string>('');
  const [fechaFin, setFechaFin] = useState<string>('');
  const [selectedOt, setSelectedOt] = useState<string>('');

  const hasData = rqs.length > 0 && ocs.length > 0;

  // Filtrado por fecha si el usuario selecciona rango
  const { rqsFiltrados, ocsFiltradas } = useMemo(() => {
    if (!hasData) return { rqsFiltrados: [], ocsFiltradas: [] };
    return filtrarPorRangoFechas(rqs, ocs, fechaInicio, fechaFin);
  }, [rqs, ocs, fechaInicio, fechaFin, hasData]);

  // Conciliación de todas las OTs con los datos filtrados
  const balances = useMemo(() => {
    if (!hasData) return [];
    return conciliarTodasLasOts(rqsFiltrados, ocsFiltradas);
  }, [rqsFiltrados, ocsFiltradas, hasData]);

  // Métricas gerenciales consolidadas
  const metricas = useMemo(() => {
    if (!hasData) {
      return {
        totalOts: 0,
        totalOtsCompletas: 0,
        totalOtsEnProceso: 0,
        totalOtsSinAtencion: 0,
        totalSkusRequeridos: 0,
        totalSkusComprados: 0,
        porcentajeCoberturaGlobal: 0,
        montoTotalSoles: 0,
        montoTotalDolares: 0,
      };
    }
    return calcularMetricasGerenciales(rqsFiltrados, ocsFiltradas);
  }, [rqsFiltrados, ocsFiltradas, hasData]);

  const handleDataLoaded = (loadedRqs: ItemRequerimiento[], loadedOcs: ItemOrdenCompra[]) => {
    setRqs(loadedRqs);
    setOcs(loadedOcs);
    // Establecer la primera OT disponible si existe
    if (loadedRqs.length > 0) {
      setSelectedOt(loadedRqs[0].otCc);
    }
  };

  const handleReset = () => {
    setRqs([]);
    setOcs([]);
    setFechaInicio('');
    setFechaFin('');
    setSelectedOt('');
  };

  const handleSelectOtFromDashboard = (ot: string) => {
    setSelectedOt(ot);
    setTabActiva('OPERATIVO');
  };

  return (
    <main className="min-h-screen flex flex-col bg-slate-50">
      <Header hasData={hasData} onReset={handleReset} />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!hasData ? (
          <FileUploader onDataLoaded={handleDataLoaded} />
        ) : (
          <div className="space-y-6">
            {/* Pestañas de Navegación */}
            <div className="flex border-b border-slate-200">
              <button
                onClick={() => setTabActiva('GERENCIAL')}
                className={`flex items-center gap-2 py-3 px-6 text-sm font-bold border-b-2 transition-all ${
                  tabActiva === 'GERENCIAL'
                    ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Vista Gerencial (Resumen Macro)</span>
              </button>

              <button
                onClick={() => setTabActiva('OPERATIVO')}
                className={`flex items-center gap-2 py-3 px-6 text-sm font-bold border-b-2 transition-all ${
                  tabActiva === 'OPERATIVO'
                    ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-xl'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>Control Taller por OT ({balances.length} OTs)</span>
              </button>
            </div>

            {/* Contenido de la Vista Activa */}
            {tabActiva === 'GERENCIAL' ? (
              <ExecutiveDashboard
                metricas={metricas}
                balances={balances}
                fechaInicio={fechaInicio}
                fechaFin={fechaFin}
                onFechaInicioChange={setFechaInicio}
                onFechaFinChange={setFechaFin}
                onSelectOt={handleSelectOtFromDashboard}
              />
            ) : (
              <OtDetailView
                balances={balances}
                selectedOt={selectedOt}
                onSelectOt={setSelectedOt}
              />
            )}
          </div>
        )}
      </div>

      <footer className="mt-auto py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        HPI Manufacturing S.A.C. &bull; Sistema de Trazabilidad y Control de Abastecimiento por OT
      </footer>
    </main>
  );
}
