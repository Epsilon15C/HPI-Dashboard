"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Header } from "@/components/Header";
import { Sidebar, ActiveModule } from "@/components/Sidebar";
import { FileUploader } from "@/components/FileUploader";
import { ExecutiveDashboard } from "@/components/ExecutiveDashboard";
import { OtDetailView } from "@/components/OtDetailView";
import { OtTrackingUploader } from "@/components/OtTrackingUploader";
import { OtTrackingDashboard } from "@/components/OtTrackingDashboard";
import { ConfirmModal } from "@/components/ConfirmModal";
import {
  ItemRequerimiento,
  ItemOrdenCompra,
  ItemSalidaAlmacen,
  RegistroSeguimientoOT,
} from "@/domain/types";
import {
  calcularMetricasGerenciales,
  conciliarTodasLasOts,
  filtrarPorRangoFechas,
} from "@/core/metrics";
import {
  calcularMetricasSeguimientoOt,
  getFechaHoyLocal,
  procesarTodosSeguimientos,
} from "@/core/otTrackingMetrics";
import {
  guardarSesionEnCache,
  obtenerSesionEnCache,
  limpiarSesionEnCache,
  guardarSeguimientoEnCache,
  obtenerSeguimientoEnCache,
  limpiarSeguimientoEnCache,
} from "@/core/storage";
import { LayoutDashboard, Wrench } from "lucide-react";

const FECHA_INICIO_DEFAULT = "2026-06-01";

export default function Home() {
  // Navegación modular
  const [activeModule, setActiveModule] =
    useState<ActiveModule>("ABASTECIMIENTO");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Estado Módulo 1: Abastecimiento por OT
  const [rqs, setRqs] = useState<ItemRequerimiento[]>([]);
  const [ocs, setOcs] = useState<ItemOrdenCompra[]>([]);
  const [salidasAlmacen, setSalidasAlmacen] = useState<ItemSalidaAlmacen[]>([]);
  const [tabActiva, setTabActiva] = useState<"GERENCIAL" | "OPERATIVO">(
    "GERENCIAL",
  );
  const [fechaInicio, setFechaInicio] = useState<string>(FECHA_INICIO_DEFAULT);
  const [fechaFin, setFechaFin] = useState<string>(getFechaHoyLocal());
  const [selectedOt, setSelectedOt] = useState<string>("");

  // Estado Módulo 2: Seguimiento de OT
  const [seguimientosRaw, setSeguimientosRaw] = useState<
    RegistroSeguimientoOT[]
  >([]);

  // Modales de protección contra pérdida de información
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [showRestoreModal, setShowRestoreModal] = useState<boolean>(false);
  const [cachedAbastecimiento, setCachedAbastecimiento] = useState<{
    rqs: ItemRequerimiento[];
    ocs: ItemOrdenCompra[];
    salidasAlmacen?: ItemSalidaAlmacen[];
    timestamp: string;
  } | null>(null);
  const [cachedSeguimiento, setCachedSeguimiento] = useState<{
    seguimientoOts: RegistroSeguimientoOT[];
    timestamp: string;
  } | null>(null);

  const hasAbastecimientoData = rqs.length > 0 && ocs.length > 0;
  const hasSeguimientoData = seguimientosRaw.length > 0;
  const hasAnyData = hasAbastecimientoData || hasSeguimientoData;

  // 1. Protección contra recarga accidental del navegador (F5 / Cerrar pestaña)
  useEffect(() => {
    if (!hasAnyData) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasAnyData]);

  // 2. Al iniciar la app, verificar sesiones previas en caché para restaurar
  useEffect(() => {
    async function verificarSesionesPrevias() {
      const [sesionAbast, sesionSeg] = await Promise.all([
        obtenerSesionEnCache(),
        obtenerSeguimientoEnCache(),
      ]);

      const tieneAbast =
        Boolean(sesionAbast?.rqs?.length) && Boolean(sesionAbast?.ocs?.length);
      const tieneSeg = Boolean(sesionSeg?.seguimientoOts?.length);

      if (tieneAbast) setCachedAbastecimiento(sesionAbast);
      if (tieneSeg) setCachedSeguimiento(sesionSeg);

      if (tieneAbast || tieneSeg) {
        setShowRestoreModal(true);
      }
    }
    verificarSesionesPrevias();
  }, []);

  // Cálculos Módulo 1: Abastecimiento
  const { rqsFiltrados, ocsFiltradas, salidasFiltradas } = useMemo(() => {
    if (!hasAbastecimientoData)
      return { rqsFiltrados: [], ocsFiltradas: [], salidasFiltradas: [] };
    return filtrarPorRangoFechas(
      rqs,
      ocs,
      fechaInicio,
      fechaFin,
      salidasAlmacen,
    );
  }, [rqs, ocs, salidasAlmacen, fechaInicio, fechaFin, hasAbastecimientoData]);

  const balances = useMemo(() => {
    if (!hasAbastecimientoData) return [];
    return conciliarTodasLasOts(rqsFiltrados, ocsFiltradas, salidasFiltradas);
  }, [rqsFiltrados, ocsFiltradas, salidasFiltradas, hasAbastecimientoData]);

  const metricas = useMemo(() => {
    if (!hasAbastecimientoData) {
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
  }, [rqsFiltrados, ocsFiltradas, salidasFiltradas, hasAbastecimientoData]);

  // Cálculos Módulo 2: Seguimiento OT
  const seguimientosProcesados = useMemo(() => {
    if (!hasSeguimientoData) return [];
    return procesarTodosSeguimientos(seguimientosRaw);
  }, [seguimientosRaw, hasSeguimientoData]);

  const metricasSeguimiento = useMemo(() => {
    return calcularMetricasSeguimientoOt(seguimientosProcesados);
  }, [seguimientosProcesados]);

  // Handlers de carga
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
    await guardarSesionEnCache(loadedRqs, loadedOcs, loadedSalidas);
  };

  const handleSeguimientoLoaded = async (
    registros: RegistroSeguimientoOT[],
  ) => {
    setSeguimientosRaw(registros);
    await guardarSeguimientoEnCache(registros);
  };

  // Reinicio contextualizado por módulo activo
  const handleRequestReset = () => {
    setShowResetModal(true);
  };

  const handleConfirmReset = async () => {
    if (activeModule === "ABASTECIMIENTO") {
      setRqs([]);
      setOcs([]);
      setSalidasAlmacen([]);
      setFechaInicio(FECHA_INICIO_DEFAULT);
      setFechaFin(getFechaHoyLocal());
      setSelectedOt("");
      await limpiarSesionEnCache();
    } else {
      setSeguimientosRaw([]);
      await limpiarSeguimientoEnCache();
    }
    setShowResetModal(false);
  };

  const handleRestoreSession = () => {
    if (cachedAbastecimiento) {
      setRqs(cachedAbastecimiento.rqs);
      setOcs(cachedAbastecimiento.ocs);
      setSalidasAlmacen(cachedAbastecimiento.salidasAlmacen || []);
      if (cachedAbastecimiento.rqs.length > 0) {
        setSelectedOt(cachedAbastecimiento.rqs[0].otCc);
      }
    }
    if (cachedSeguimiento) {
      setSeguimientosRaw(cachedSeguimiento.seguimientoOts);
      if (!cachedAbastecimiento) {
        setActiveModule("SEGUIMIENTO_OT");
      }
    }
    setShowRestoreModal(false);
  };

  const handleDiscardSession = async () => {
    setShowRestoreModal(false);
    setCachedAbastecimiento(null);
    setCachedSeguimiento(null);
    await Promise.all([limpiarSesionEnCache(), limpiarSeguimientoEnCache()]);
  };

  const handleSelectOtFromDashboard = (ot: string) => {
    setSelectedOt(ot);
    setTabActiva("OPERATIVO");
  };

  const handleJumpToProcurement = (codigoOt: string) => {
    setSelectedOt(codigoOt);
    setActiveModule("ABASTECIMIENTO");
    setTabActiva("OPERATIVO");
  };

  const activeModuleHasData =
    activeModule === "ABASTECIMIENTO"
      ? hasAbastecimientoData
      : hasSeguimientoData;

  const restoreMessageParts: string[] = [];
  if (cachedAbastecimiento) {
    restoreMessageParts.push(
      `${cachedAbastecimiento.rqs.length.toLocaleString()} requerimientos y ${cachedAbastecimiento.ocs.length.toLocaleString()} órdenes de compra`,
    );
  }
  if (cachedSeguimiento) {
    restoreMessageParts.push(
      `${cachedSeguimiento.seguimientoOts.length.toLocaleString()} OTs en Seguimiento de Taller`,
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        hasAbastecimientoData={hasAbastecimientoData}
        totalAbastecimientoOts={balances.length}
        hasSeguimientoData={hasSeguimientoData}
        totalSeguimientoOts={seguimientosProcesados.length}
        totalRetrasadas={metricasSeguimiento.totalRetrasadas}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0 flex flex-col">
        <Header
          activeModule={activeModule}
          hasData={activeModuleHasData}
          onReset={handleRequestReset}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeModule === "ABASTECIMIENTO" ? (
            !hasAbastecimientoData ? (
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
            )
          ) : !hasSeguimientoData ? (
            <OtTrackingUploader onDataLoaded={handleSeguimientoLoaded} />
          ) : (
            <OtTrackingDashboard
              seguimientos={seguimientosProcesados}
              metricas={metricasSeguimiento}
              balancesAbastecimiento={balances}
              onJumpToProcurement={handleJumpToProcurement}
            />
          )}
        </div>

        <footer className="mt-auto py-4 text-center text-meta text-slate-400 border-t border-slate-200 bg-white">
          HPI Manufacturing S.A.C. &bull; Sistema Integral de Abastecimiento y
          Seguimiento de OT
        </footer>
      </main>

      {/* Modal 1: Confirmación de Reinicio / Cargar otros archivos del módulo activo */}
      <ConfirmModal
        isOpen={showResetModal}
        title={
          activeModule === "ABASTECIMIENTO"
            ? "¿Reiniciar datos de Abastecimiento?"
            : "¿Reiniciar datos de Seguimiento OT?"
        }
        message={
          activeModule === "ABASTECIMIENTO"
            ? "Se cerrarán los reportes de RQ, OC y Almacén para cargar archivos nuevos. Tu módulo de Seguimiento OT permanecerá intacto."
            : "Se cerrará el archivo actual de Seguimiento OT para cargar una nueva versión. Tus datos de Abastecimiento permanecerán intactos."
        }
        confirmText="Sí, cargar nuevos"
        cancelText="Continuar en la sesión"
        variant="warning"
        onConfirm={handleConfirmReset}
        onCancel={() => setShowResetModal(false)}
      />

      {/* Modal 2: Detección y Restauración de Sesión Previa tras recargar */}
      <ConfirmModal
        isOpen={showRestoreModal && !hasAnyData}
        title="Sesión Previa Detectada"
        message={`Se encontraron ${restoreMessageParts.join(" y ")} guardados en la memoria local de tu navegador. ¿Deseas restaurar la información o cargar archivos nuevos?`}
        confirmText="Restaurar Información"
        cancelText="Descartar Caché"
        variant="info"
        onConfirm={handleRestoreSession}
        onCancel={handleDiscardSession}
      />
    </div>
  );
}
