'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Filter,
  GanttChartSquare,
  KanbanSquare,
  Search,
  ShieldCheck,
  Table2,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import {
  BalanceOT,
  EstadoPlazoCalculado,
  MacroEtapaOT,
  MetricasSeguimientoOT,
  ModoFiltroFechaOT,
  SeguimientoOTProcesado,
} from '@/domain/types';
import {
  calcularMetricasSeguimientoOt,
  filtrarSeguimientosPorRango,
  getFechaHoyLocal,
  sumarDiasIso,
} from '@/core/otTrackingMetrics';
import { OtTrackingDetailDrawer } from './OtTrackingDetailDrawer';
import { OtTrackingKanban } from './OtTrackingKanban';
import { OtTrackingGantt } from './OtTrackingGantt';

interface OtTrackingDashboardProps {
  seguimientos: SeguimientoOTProcesado[];
  metricas: MetricasSeguimientoOT;
  balancesAbastecimiento?: BalanceOT[];
  onJumpToProcurement?: (codigoOt: string) => void;
}

type VistaSeguimiento = 'TABLA' | 'KANBAN' | 'GANTT';

type FiltroPlazo =
  | 'TODOS'
  | 'RETRASADA'
  | 'POR_VENCER'
  | 'EN_PLAZO'
  | 'SIN_FECHA_ENTREGA'
  | 'GARANTIA'
  | 'SIN_APROBACION';

type SortField = 'URGENCIA' | 'OT' | 'INGRESO' | 'APROBACION' | 'ENTREGA' | 'ATRASO';

const MACRO_ETAPAS_CONFIG: Array<{
  key: MacroEtapaOT;
  label: string;
  colorClass: string;
  activeClass: string;
}> = [
  {
    key: 'RECEPCION_EVALUACION',
    label: 'Recepción / Evaluación',
    colorClass: 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100',
    activeClass: 'bg-slate-800 border-slate-900 text-white',
  },
  {
    key: 'ESPERA_APROBACION',
    label: 'Espera Aprobación',
    colorClass: 'bg-amber-50/70 border-amber-200 text-amber-900 hover:bg-amber-100/70',
    activeClass: 'bg-amber-600 border-amber-700 text-white',
  },
  {
    key: 'EN_REPARACION',
    label: 'En Reparación',
    colorClass: 'bg-blue-50/70 border-blue-200 text-blue-900 hover:bg-blue-100/70',
    activeClass: 'bg-blue-600 border-blue-700 text-white',
  },
  {
    key: 'GARANTIA',
    label: 'En Garantía (G.*)',
    colorClass: 'bg-indigo-50/70 border-indigo-200 text-indigo-900 hover:bg-indigo-100/70',
    activeClass: 'bg-indigo-600 border-indigo-700 text-white',
  },
  {
    key: 'CERRADA',
    label: 'Cerradas / Completadas',
    colorClass: 'bg-emerald-50/60 border-emerald-200 text-emerald-900 hover:bg-emerald-100/60',
    activeClass: 'bg-emerald-600 border-emerald-700 text-white',
  },
];

function formatFechaCorta(fecha?: string): string {
  if (!fecha) return '—';
  const partes = fecha.split('-');
  if (partes.length !== 3) return fecha;
  return `${partes[2]}/${partes[1]}/${partes[0].slice(2)}`;
}

function getUrgenciaRank(item: SeguimientoOTProcesado): number {
  if (!item.estaCerrada) {
    if (item.estadoPlazoCalculado === 'RETRASADA') return 1;
    if (item.estadoPlazoCalculado === 'POR_VENCER') return 2;
    if (item.estadoPlazoCalculado === 'EN_PLAZO') return 3;
    return 4; // SIN_FECHA_ENTREGA
  }
  return 5;
}

function renderBadgePlazo(item: SeguimientoOTProcesado) {
  const map: Record<
    EstadoPlazoCalculado,
    { label: string; classes: string; icon?: React.ReactNode }
  > = {
    RETRASADA: {
      label: `Retrasada ${item.diasAtraso}d`,
      classes: 'bg-rose-100 text-rose-800 border-rose-200',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
    },
    POR_VENCER: {
      label:
        item.diasRestantes === 0
          ? 'Vence hoy'
          : `Vence en ${item.diasRestantes}d`,
      classes: 'bg-amber-100 text-amber-800 border-amber-200',
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    EN_PLAZO: {
      label: `En plazo (${item.diasRestantes}d)`,
      classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    SIN_FECHA_ENTREGA: {
      label:
        item.diasEnTaller !== null
          ? `Sin fecha (${item.diasEnTaller}d en taller)`
          : 'Sin fecha acordada',
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
    },
    ENTREGADA_A_TIEMPO: {
      label: 'Cerrada · En plazo',
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    ENTREGADA_FUERA_FECHA: {
      label:
        item.diasAtraso > 0
          ? `Cerrada · +${item.diasAtraso}d`
          : 'Cerrada · Fuera de fecha',
      classes: 'bg-orange-50 text-orange-700 border-orange-200',
    },
    CERRADA_OTRO: {
      label: 'Cerrada',
      classes: 'bg-slate-100 text-slate-600 border-slate-200',
    },
  };

  const cfg = map[item.estadoPlazoCalculado];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-meta font-bold border whitespace-nowrap ${cfg.classes}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}

function renderEstadoEfectivoBadge(item: SeguimientoOTProcesado) {
  if (item.esGarantia) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-meta font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>En Garantía</span>
      </span>
    );
  }

  const norm = item.estadoEfectivo.toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (norm.includes('reparación') || norm.includes('reparacion')) {
    cls = 'bg-blue-100 text-blue-800 border-blue-200';
  } else if (norm.includes('espera') || norm.includes('cotiz') || norm.includes('v.b')) {
    cls = 'bg-amber-100 text-amber-800 border-amber-200';
  } else if (norm.includes('completado') || norm.includes('liquidado')) {
    cls = 'bg-emerald-100 text-emerald-800 border-emerald-200';
  } else if (norm.includes('anulado') || norm.includes('no aprobado') || norm.includes('devolucion')) {
    cls = 'bg-slate-200 text-slate-600 border-slate-300';
  }

  return (
    <span className={`inline-flex px-2.5 py-1 rounded-full text-meta font-bold border whitespace-nowrap ${cls}`}>
      {item.estadoEfectivo || 'Sin estado'}
    </span>
  );
}

export const OtTrackingDashboard: React.FC<OtTrackingDashboardProps> = ({
  seguimientos,
  metricas: metricasGlobales,
  balancesAbastecimiento = [],
  onJumpToProcurement,
}) => {
  const [vistaActiva, setVistaActiva] = useState<VistaSeguimiento>('TABLA');
  const [fechaInicio, setFechaInicio] = useState<string>('');
  const [fechaFin, setFechaFin] = useState<string>('');
  const [modoFecha, setModoFecha] = useState<ModoFiltroFechaOT>('SOLAPAMIENTO');

  const [busqueda, setBusqueda] = useState<string>('');
  const [soloActivas, setSoloActivas] = useState<boolean>(true);
  const [filtroPlazo, setFiltroPlazo] = useState<FiltroPlazo>('TODOS');
  const [filtroMacroEtapa, setFiltroMacroEtapa] = useState<MacroEtapaOT | 'TODAS'>('TODAS');
  const [filtroUnidad, setFiltroUnidad] = useState<string>('TODAS');
  const [sortField, setSortField] = useState<SortField>('URGENCIA');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedOt, setSelectedOt] = useState<SeguimientoOTProcesado | null>(null);

  const fechaHoy = useMemo(() => getFechaHoyLocal(), []);

  const itemsEnRango = useMemo(() => {
    if (!fechaInicio && !fechaFin) return seguimientos;
    return filtrarSeguimientosPorRango(
      seguimientos,
      fechaInicio,
      fechaFin,
      modoFecha,
      fechaHoy
    );
  }, [seguimientos, fechaInicio, fechaFin, modoFecha, fechaHoy]);

  const metricas = useMemo(() => {
    if (!fechaInicio && !fechaFin) return metricasGlobales;
    return calcularMetricasSeguimientoOt(itemsEnRango);
  }, [fechaInicio, fechaFin, metricasGlobales, itemsEnRango]);

  const handleCambiarVista = (vista: VistaSeguimiento) => {
    setVistaActiva(vista);
    if (vista === 'GANTT' && !fechaInicio && !fechaFin) {
      setFechaInicio(sumarDiasIso(fechaHoy, -15));
      setFechaFin(sumarDiasIso(fechaHoy, 15));
      setModoFecha('SOLAPAMIENTO');
    }
  };

  const aplicarRangoPreset = (preset: '15D' | 'MES' | 'TODO') => {
    if (preset === 'TODO') {
      setFechaInicio('');
      setFechaFin('');
      return;
    }
    if (preset === '15D') {
      setFechaInicio(sumarDiasIso(fechaHoy, -15));
      setFechaFin(sumarDiasIso(fechaHoy, 15));
      return;
    }
    // Mes actual
    const [anio, mes] = fechaHoy.split('-').map(Number);
    const ultimoDia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
    setFechaInicio(`${anio}-${String(mes).padStart(2, '0')}-01`);
    setFechaFin(`${anio}-${String(mes).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`);
  };

  const unidadesDisponibles = useMemo(() => {
    const set = new Set<string>();
    for (const s of seguimientos) {
      if (s.unidadNegocio) set.add(s.unidadNegocio);
    }
    return Array.from(set).sort();
  }, [seguimientos]);

  const procurementOtSet = useMemo(() => {
    return new Set(balancesAbastecimiento.map((b) => b.codigoOt));
  }, [balancesAbastecimiento]);

  const findMatchingProcurementOt = (otRaw: string): string | null => {
    const candidates = [`OT-${otRaw}`, otRaw];
    for (const c of candidates) {
      if (procurementOtSet.has(c)) return c;
    }
    return null;
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'ATRASO' ? false : true);
    }
  };

  const toggleMacroEtapa = (etapa: MacroEtapaOT) => {
    if (filtroMacroEtapa === etapa) {
      setFiltroMacroEtapa('TODAS');
    } else {
      setFiltroMacroEtapa(etapa);
      if (etapa === 'CERRADA') {
        setSoloActivas(false);
      }
    }
  };

  const handleKpiClick = (filtro: FiltroPlazo, incluirCerradas = false) => {
    if (filtroPlazo === filtro) {
      setFiltroPlazo('TODOS');
    } else {
      setFiltroPlazo(filtro);
      if (!incluirCerradas) {
        setSoloActivas(true);
      }
      setFiltroMacroEtapa('TODAS');
    }
  };

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return itemsEnRango
      .filter((item) => {
        if (soloActivas && item.estaCerrada) return false;
        if (filtroMacroEtapa !== 'TODAS' && item.macroEtapa !== filtroMacroEtapa) {
          return false;
        }
        if (filtroUnidad !== 'TODAS' && item.unidadNegocio !== filtroUnidad) {
          return false;
        }
        if (filtroPlazo === 'GARANTIA' && !item.esGarantia) return false;
        if (filtroPlazo === 'SIN_APROBACION' && (item.estaCerrada || Boolean(item.fechaAprobacion))) {
          return false;
        }
        if (
          filtroPlazo !== 'TODOS' &&
          filtroPlazo !== 'GARANTIA' &&
          filtroPlazo !== 'SIN_APROBACION' &&
          item.estadoPlazoCalculado !== filtroPlazo
        ) {
          return false;
        }

        if (q) {
          const haystack = `${item.ot} ${item.cliente ?? ''} ${item.componente ?? ''} ${item.estadoEfectivo}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        switch (sortField) {
          case 'OT':
            return a.ot.localeCompare(b.ot) * dir;
          case 'INGRESO':
            return (a.fechaIngreso || '').localeCompare(b.fechaIngreso || '') * dir;
          case 'APROBACION':
            return (a.fechaAprobacion || '').localeCompare(b.fechaAprobacion || '') * dir;
          case 'ENTREGA':
            return (a.fechaPorEntregar || '9999-99-99').localeCompare(b.fechaPorEntregar || '9999-99-99') * dir;
          case 'ATRASO':
            return (a.diasAtraso - b.diasAtraso) * dir;
          case 'URGENCIA':
          default: {
            const rA = getUrgenciaRank(a);
            const rB = getUrgenciaRank(b);
            if (rA !== rB) return (rA - rB) * dir;
            if (rA === 1) return (b.diasAtraso - a.diasAtraso) * dir;
            return (a.fechaPorEntregar || '9999-99-99').localeCompare(b.fechaPorEntregar || '9999-99-99') * dir;
          }
        }
      });
  }, [
    itemsEnRango,
    busqueda,
    soloActivas,
    filtroPlazo,
    filtroMacroEtapa,
    filtroUnidad,
    sortField,
    sortAsc,
  ]);

  return (
    <div className="space-y-6">
      {/* Cabecera del Módulo */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-section-title font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            <span>Tablero de Seguimiento de OTs en Taller</span>
          </h2>
          <p className="text-table text-slate-500 mt-0.5">
            Monitorea estado actual, hitos (Ingreso, Aprobación, Entrega), garantías (<code>G.*</code>) y alertas de retraso.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-table">
            <span className="text-slate-500">OTD Histórico: </span>
            <strong className="text-slate-900">
              {metricas.porcentajeCumplimientoOtd}%
            </strong>
          </div>
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white cursor-pointer select-none text-table font-semibold text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={!soloActivas}
              onChange={(e) => {
                setSoloActivas(!e.target.checked);
                if (!e.target.checked && filtroMacroEtapa === 'CERRADA') {
                  setFiltroMacroEtapa('TODAS');
                }
              }}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Incluir cerradas ({metricas.totalCerradas})</span>
          </label>
        </div>
      </div>

      {/* Tarjetas KPI Interactivas */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          onClick={() => handleKpiClick('TODOS')}
          className={`text-left p-4 rounded-xl border shadow-sm transition-all cursor-pointer ${
            filtroPlazo === 'TODOS' && filtroMacroEtapa === 'TODAS'
              ? 'bg-blue-50/70 border-blue-300 ring-1 ring-blue-300'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-meta font-bold uppercase tracking-wider">
              OTs Activas
            </span>
            <Wrench className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-kpi font-black text-slate-900">
            {metricas.totalActivas}
          </div>
          <div className="text-meta text-slate-500 mt-1">
            De {metricas.totalOts} OTs totales
          </div>
        </button>

        <button
          onClick={() => handleKpiClick('RETRASADA')}
          className={`text-left p-4 rounded-xl border shadow-sm transition-all cursor-pointer ${
            filtroPlazo === 'RETRASADA'
              ? 'bg-rose-50 border-rose-400 ring-1 ring-rose-400'
              : 'bg-white border-rose-200/80 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between text-rose-600 mb-1.5">
            <span className="text-meta font-bold uppercase tracking-wider">
              Retrasadas
            </span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-kpi font-black text-rose-700">
            {metricas.totalRetrasadas}
          </div>
          <div className="text-meta text-rose-600/90 mt-1">
            Prom: {metricas.promedioDiasAtraso}d · Máx: {metricas.maxDiasAtraso}d
          </div>
        </button>

        <button
          onClick={() => handleKpiClick('POR_VENCER')}
          className={`text-left p-4 rounded-xl border shadow-sm transition-all cursor-pointer ${
            filtroPlazo === 'POR_VENCER'
              ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400'
              : 'bg-white border-amber-200/80 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-amber-600 mb-1.5">
            <span className="text-meta font-bold uppercase tracking-wider">
              Por Vencer (≤2d)
            </span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-kpi font-black text-amber-700">
            {metricas.totalPorVencer}
          </div>
          <div className="text-meta text-amber-700/80 mt-1">
            Atención preventiva
          </div>
        </button>

        <button
          onClick={() => handleKpiClick('GARANTIA', true)}
          className={`text-left p-4 rounded-xl border shadow-sm transition-all cursor-pointer ${
            filtroPlazo === 'GARANTIA'
              ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-400'
              : 'bg-white border-indigo-200/80 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between text-indigo-600 mb-1.5">
            <span className="text-meta font-bold uppercase tracking-wider">
              Garantías (G.*)
            </span>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-kpi font-black text-indigo-700">
            {metricas.totalGarantias}
          </div>
          <div className="text-meta text-indigo-600/90 mt-1">
            Clasificadas por prefijo G
          </div>
        </button>

        <button
          onClick={() => handleKpiClick('SIN_APROBACION')}
          className={`text-left p-4 rounded-xl border shadow-sm transition-all cursor-pointer col-span-2 md:col-span-1 ${
            filtroPlazo === 'SIN_APROBACION'
              ? 'bg-slate-100 border-slate-400 ring-1 ring-slate-400'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-meta font-bold uppercase tracking-wider">
              Sin Aprobación
            </span>
            <CalendarClock className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-kpi font-black text-slate-900">
            {metricas.totalSinAprobacion}
          </div>
          <div className="text-meta text-slate-500 mt-1">
            Esperando V.B. cliente
          </div>
        </button>
      </div>

      {/* Pipeline de Macro-Etapas */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="text-meta font-bold uppercase tracking-wider text-slate-500 mb-3">
          Distribución por Etapa del Proceso (clic para filtrar)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {MACRO_ETAPAS_CONFIG.map((etapa) => {
            const count = metricas.conteoPorMacroEtapa[etapa.key];
            const isSelected = filtroMacroEtapa === etapa.key;
            return (
              <button
                key={etapa.key}
                onClick={() => toggleMacroEtapa(etapa.key)}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected ? etapa.activeClass : etapa.colorClass
                }`}
              >
                <span className="text-table font-bold leading-tight">
                  {etapa.label}
                </span>
                <span className="text-body font-black tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por N° OT, cliente, componente o estado..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-table focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-table text-slate-500">
            <Filter className="w-4 h-4" />
            <span className="font-semibold">Unidad:</span>
          </div>
          <select
            value={filtroUnidad}
            onChange={(e) => setFiltroUnidad(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-table font-semibold text-slate-700 outline-none cursor-pointer"
          >
            <option value="TODAS">Todas las unidades</option>
            {unidadesDisponibles.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <select
            value={filtroPlazo}
            onChange={(e) => setFiltroPlazo(e.target.value as FiltroPlazo)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-table font-semibold text-slate-700 outline-none cursor-pointer"
          >
            <option value="TODOS">Todos los plazos</option>
            <option value="RETRASADA">Solo Retrasadas</option>
            <option value="POR_VENCER">Por Vencer (≤2d)</option>
            <option value="EN_PLAZO">En Plazo</option>
            <option value="SIN_FECHA_ENTREGA">Sin Fecha Acordada</option>
            <option value="GARANTIA">Solo Garantías (G.*)</option>
            <option value="SIN_APROBACION">Sin Aprobación Cliente</option>
          </select>

          {(busqueda ||
            filtroPlazo !== 'TODOS' ||
            filtroMacroEtapa !== 'TODAS' ||
            filtroUnidad !== 'TODAS') && (
            <button
              onClick={() => {
                setBusqueda('');
                setFiltroPlazo('TODOS');
                setFiltroMacroEtapa('TODAS');
                setFiltroUnidad('TODAS');
              }}
              className="px-3 py-2 text-table font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {/* Selector de Vista y Filtro por Rango de Fechas */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4">
        {/* Pestañas de Vista */}
        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start">
          <button
            onClick={() => handleCambiarVista('TABLA')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-table font-bold transition-all cursor-pointer ${
              vistaActiva === 'TABLA'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table2 className="w-4 h-4" />
            <span>Tabla</span>
          </button>
          <button
            onClick={() => handleCambiarVista('KANBAN')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-table font-bold transition-all cursor-pointer ${
              vistaActiva === 'KANBAN'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KanbanSquare className="w-4 h-4" />
            <span>Tablero Kanban</span>
          </button>
          <button
            onClick={() => handleCambiarVista('GANTT')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-table font-bold transition-all cursor-pointer ${
              vistaActiva === 'GANTT'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GanttChartSquare className="w-4 h-4" />
            <span>Cronograma Gantt</span>
          </button>
        </div>

        {/* Rango de Fechas */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-meta font-semibold text-slate-500">Desde:</span>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="bg-transparent text-table font-bold text-slate-700 outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="text-meta font-semibold text-slate-500">Hasta:</span>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="bg-transparent text-table font-bold text-slate-700 outline-none cursor-pointer"
            />
          </div>

          {vistaActiva !== 'GANTT' && (
            <select
              value={modoFecha}
              onChange={(e) => setModoFecha(e.target.value as ModoFiltroFechaOT)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-meta font-semibold text-slate-700 outline-none cursor-pointer"
              title="Criterio para filtrar por el rango de fechas"
            >
              <option value="SOLAPAMIENTO">En actividad en rango</option>
              <option value="INGRESO">Por Fecha de Ingreso</option>
              <option value="ENTREGA">Por Fecha de Entrega</option>
            </select>
          )}

          <div className="flex items-center gap-1.5 text-meta">
            <button
              onClick={() => aplicarRangoPreset('15D')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
            >
              ±15 días
            </button>
            <button
              onClick={() => aplicarRangoPreset('MES')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
            >
              Mes actual
            </button>
            {(fechaInicio || fechaFin) && (
              <button
                onClick={() => aplicarRangoPreset('TODO')}
                className="px-2.5 py-1.5 rounded-lg text-blue-600 hover:bg-blue-50 font-bold cursor-pointer"
              >
                Ver todo
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Contenido según Vista Activa */}
      {vistaActiva === 'KANBAN' ? (
        <OtTrackingKanban
          items={filtrados}
          incluirCerradas={!soloActivas}
          onSelectOt={setSelectedOt}
        />
      ) : vistaActiva === 'GANTT' ? (
        <OtTrackingGantt
          items={filtrados}
          fechaInicio={fechaInicio}
          fechaFin={fechaFin}
          onSelectOt={setSelectedOt}
        />
      ) : (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <span className="text-table font-bold text-slate-700">
            Mostrando {filtrados.length} de {itemsEnRango.length} OTs
          </span>
          <span className="text-meta text-slate-500">
            Haz clic en cualquier fila para ver fechas proyectadas y trazabilidad completa
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-meta font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('OT')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                  >
                    <span>OT</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3 px-4">Cliente / Componente</th>
                <th className="py-3 px-4">Estado Efectivo</th>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('INGRESO')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                  >
                    <span>F. Ingreso</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('APROBACION')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                  >
                    <span>F. Aprobación</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('ENTREGA')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                  >
                    <span>F. Entrega</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button
                    onClick={() => toggleSort('URGENCIA')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
                  >
                    <span>Plazo / Retraso</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="py-3 px-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-table">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No se encontraron OTs con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filtrados.map((item) => (
                  <tr
                    key={`${item.ot}-${item.fechaIngreso ?? ''}`}
                    onClick={() => setSelectedOt(item)}
                    className={`hover:bg-blue-50/40 transition-colors cursor-pointer ${
                      item.estadoPlazoCalculado === 'RETRASADA'
                        ? 'bg-rose-50/20'
                        : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div className="font-black text-slate-900">{item.ot}</div>
                      {item.prioridad && (
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded text-[11px] font-bold ${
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
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <div className="font-bold text-slate-800 truncate" title={item.cliente}>
                        {item.cliente || '—'}
                      </div>
                      <div className="text-meta text-slate-500 line-clamp-2" title={item.componente}>
                        {item.componente || 'Sin componente'}
                      </div>
                      {item.unidadNegocio && (
                        <span className="inline-block mt-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {item.unidadNegocio}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="flex flex-col items-start gap-1">
                        {renderEstadoEfectivoBadge(item)}
                        {item.esGarantia && item.facturas && (
                          <span className="text-[11px] text-slate-500">
                            Fact: {item.facturas}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap font-medium text-slate-700 tabular-nums">
                      {formatFechaCorta(item.fechaIngreso)}
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums">
                      {item.fechaAprobacion ? (
                        <span className="font-medium text-slate-700">
                          {formatFechaCorta(item.fechaAprobacion)}
                        </span>
                      ) : (
                        <span className="text-meta text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-semibold">
                          Pendiente
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums">
                      <div className="font-bold text-slate-800">
                        {formatFechaCorta(item.fechaPorEntregar)}
                      </div>
                      {item.numDias !== undefined && (
                        <div className="text-[11px] text-slate-400">
                          Plazo: {item.numDias}d
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      {renderBadgePlazo(item)}
                    </td>

                    <td className="py-3.5 px-3 align-middle text-slate-400">
                      <ChevronRight className="w-4 h-4" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Drawer de Detalle */}
      <OtTrackingDetailDrawer
        otItem={selectedOt}
        onClose={() => setSelectedOt(null)}
        matchingProcurementOt={
          selectedOt ? findMatchingProcurementOt(selectedOt.ot) : null
        }
        onJumpToProcurement={onJumpToProcurement}
      />
    </div>
  );
};
