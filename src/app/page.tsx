"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Header } from "@/components/Header";
import { FileUploader } from "@/components/FileUploader";
import { ExecutiveDashboard } from "@/components/ExecutiveDashboard";
import { OtDetailView } from "@/components/OtDetailView";
import { ConfirmModal } from "@/components/ConfirmModal";
import {
  ItemRequerimiento,
  ItemOrdenCompra,
  ItemSalidaAlmacen,
} from "@/domain/types";
import {
  calcularMetricasGerenciales,
  conciliarTodasLasOts,
  filtrarPorRangoFechas,
} from "@/core/metrics";
import {
  guardarSesionEnCache,
  obtenerSesionEnCache,
  limpiarSesionEnCache,
} from "@/core/storage";
import { LayoutDashboard, Wrench } from "lucide-react";

function getFechaHoy(): string {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

const FECHA_INICIO_DEFAULT = "2026-06-01";

export default function Home() {
  const [rqs, setRqs] = useState<ItemRequerimiento[]>([]);
  const [ocs, setOcs] = useState<ItemOrdenCompra[]>([]);
  const [salidasAlmacen, setSalidasAlmacen] = useState<ItemSalidaAlmacen[]>([]);
  const [tabActiva, setTabActiva] = useState<"GERENCIAL" | "OPERATIVO">(
    "GERENCIAL",
  );

  // Valores por defecto: Desde 01/06/2026 hasta hoy
  const [fechaInicio, setFechaInicio] = useState<string>(FECHA_INICIO_DEFAULT);
  const [fechaFin, setFechaFin] = useState<string>(getFechaHoy());
  const [selectedOt, setSelectedOt] = useState<string>("");

  // Modales de protección contra pérdida de información
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [showRestoreModal, setShowRestoreModal] = useState<boolean>(false);
  const [cachedData, setCachedData] = useState<{
    rqs: ItemRequerimiento[];
    ocs: ItemOrdenCompra[];
    salidasAlmacen?: ItemSalidaAlmacen[];
    timestamp: string;
  } | null>(null);

  const hasData = rqs.length > 0 && ocs.length > 0;

  // 1. Protección contra recarga accidental del navegador (F5 / Cerrar pestaña)
  useEffect(() => {
    if (!hasData) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasData]);

  // 2. Al iniciar la app, verificar si existen datos de una sesión previa para restaurar
  useEffect(() => {
    async function verificarSesionPrevia() {
      const sesion = await obtenerSesionEnCache();
      if (sesion && sesion.rqs?.length > 0 && sesion.ocs?.length > 0) {
        setCachedData(sesion);
        setShowRestoreModal(true);
      }
    }
    verificarSesionPrevia();
  }, []);

  // Filtrado por fecha si el usuario selecciona rango (incluyendo despachos de almacén)
  const { rqsFiltrados, ocsFiltradas, salidasFiltradas } = useMemo(() => {
    if (!hasData)
      return { rqsFiltrados: [], ocsFiltradas: [], salidasFiltradas: [] };
    return filtrarPorRangoFechas(
      rqs,
      ocs,
      fechaInicio,
      fechaFin,
      salidasAlmacen,
    );
  }, [rqs, ocs, salidasAlmacen, fechaInicio, fechaFin, hasData]);

  // Conciliación de todas las OTs con los datos filtrados (RQ + OC + Almacén)
  const balances = useMemo(() => {
    if (!hasData) return [];
    return conciliarTodasLasOts(rqsFiltrados, ocsFiltradas, salidasFiltradas);
  }, [rqsFiltrados, ocsFiltradas, salidasFiltradas, hasData]);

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
    return calcularMetricasGerenciales(
      rqsFiltrados,
      ocsFiltradas,
      salidasFiltradas,
    );
  }, [rqsFiltrados, ocsFiltradas, salidasFiltradas, hasData]);

  const handleDataLoaded = async (
    loadedRqs: ItemRequerimiento[],
    loadedOcs: ItemOrdenCompra[],
    loadedSalidas: ItemSalidaAlmacen[] = [],
  ) => {
    setRqs(loadedRqs);
    setOcs(loadedOcs);
    setSalidasAlmacen(loadedSalidas);
    if (loadedRqs.length > 0) {
      setSelectedOt(loadedRqs[0].otCc);
    }
    // Guardar en almacenamiento seguro del navegador
    await guardarSesionEnCache(loadedRqs, loadedOcs, loadedSalidas);
  };

  // Solicitar confirmación antes de reiniciar o cambiar archivos
  const handleRequestReset = () => {
    setShowResetModal(true);
  };

  const handleConfirmReset = async () => {
    setRqs([]);
    setOcs([]);
    setSalidasAlmacen([]);
    setFechaInicio(FECHA_INICIO_DEFAULT);
    setFechaFin(getFechaHoy());
    setSelectedOt("");
    setShowResetModal(false);
    await limpiarSesionEnCache();
  };

  const handleRestoreSession = () => {
    if (cachedData) {
      setRqs(cachedData.rqs);
      setOcs(cachedData.ocs);
      setSalidasAlmacen(cachedData.salidasAlmacen || []);
      if (cachedData.rqs.length > 0) {
        setSelectedOt(cachedData.rqs[0].otCc);
      }
    }
    setShowRestoreModal(false);
  };

  const handleDiscardSession = async () => {
    setShowRestoreModal(false);
    setCachedData(null);
    await limpiarSesionEnCache();
  };

  const handleSelectOtFromDashboard = (ot: string) => {
    setSelectedOt(ot);
    setTabActiva("OPERATIVO");
  };

  return (
    <main className="min-h-screen flex flex-col bg-slate-50">
      <Header hasData={hasData} onReset={handleRequestReset} />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!hasData ? (
          <FileUploader onDataLoaded={handleDataLoaded} />
        ) : (
          <div className="space-y-6">
            {/* Pestañas de Navegación */}
            <div className="flex border-b border-slate-200">
              <button
                onClick={() => setTabActiva("GERENCIAL")}
                className={`flex items-center gap-2 py-3 px-6 text-body font-bold border-b-2 transition-all cursor-pointer ${
                  tabActiva === "GERENCIAL"
                    ? "border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-xl"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Resumen Macro</span>
              </button>

              <button
                onClick={() => setTabActiva("OPERATIVO")}
                className={`flex items-center gap-2 py-3 px-6 text-body font-bold border-b-2 transition-all cursor-pointer ${
                  tabActiva === "OPERATIVO"
                    ? "border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-xl"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>Control Taller por OT ({balances.length} OTs)</span>
              </button>
            </div>

            {/* Contenido de la Vista Activa */}
            {tabActiva === "GERENCIAL" ? (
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

      {/* Modal 1: Confirmación de Reinicio / Cargar otros archivos */}
      <ConfirmModal
        isOpen={showResetModal}
        title="¿Deseas reiniciar la información?"
        message="Se cerrará la vista actual y tendrás que volver a cargar los archivos Excel para un nuevo análisis. Los datos procesados no se conservarán."
        confirmText="Sí, reiniciar"
        cancelText="Continuar en la sesión"
        variant="warning"
        onConfirm={handleConfirmReset}
        onCancel={() => setShowResetModal(false)}
      />

      {/* Modal 2: Detección y Restauración de Sesión Previa tras recargar */}
      <ConfirmModal
        isOpen={showRestoreModal && !hasData}
        title="Sesión Previa Detectada"
        message={`Se encontraron ${cachedData?.rqs.length.toLocaleString()} requerimientos y ${cachedData?.ocs.length.toLocaleString()} órdenes de compra guardadas en la memoria local de tu navegador. ¿Deseas restaurar la información o cargar archivos nuevos?`}
        confirmText="Restaurar Información"
        cancelText="Cargar Nuevos Archivos"
        variant="info"
        onConfirm={handleRestoreSession}
        onCancel={handleDiscardSession}
      />

      <footer className="mt-auto py-4 text-center text-meta text-slate-400 border-t border-slate-200 bg-white">
        HPI Manufacturing S.A.C. &bull; Sistema de Trazabilidad y Control de
        Abastecimiento por OT
      </footer>
    </main>
  );
}
