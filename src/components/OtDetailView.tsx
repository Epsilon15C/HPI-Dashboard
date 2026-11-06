'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Clock,
  CheckCircle2,
  PackagePlus,
  ExternalLink,
  X,
  Layers,
  Warehouse,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { BalanceOT, EstadoCobertura } from '@/domain/types';

interface OtDetailViewProps {
  balances: BalanceOT[];
  selectedOt: string;
  onSelectOt: (ot: string) => void;
}

export const OtDetailView: React.FC<OtDetailViewProps> = ({
  balances,
  selectedOt,
  onSelectOt,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('TODOS');
  const [expandedSkus, setExpandedSkus] = useState<Record<string, boolean>>({});

  // Paginación por bloques (10, 15, 20)
  const [pageSize, setPageSize] = useState<number>(15);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Estados para el buscador desplegable inteligente de OTs
  const [isOtDropdownOpen, setIsOtDropdownOpen] = useState(false);
  const [searchOtQuery, setSearchOtQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Reiniciar a la primera página al cambiar la OT o filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedOt, searchTerm, filtroEstado, pageSize]);

  // Cerrar el menú desplegable al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOtDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lista de OTs para el selector rápido
  const otsDisponibles = useMemo(() => {
    return balances.map((b) => ({
      codigo: b.codigoOt,
      cliente: b.cliente,
      unidadNegocio: b.unidadNegocio,
      estado: b.estadoOt,
      cobertura: b.porcentajeCoberturaItems,
      pendientes: b.totalSkusPendientes,
      totalSkus: b.totalSkusRequeridos,
    }));
  }, [balances]);

  // Filtrado reactivo de las OTs según el texto que escribe el usuario (soporta buscar por número o código)
  const otsFiltradasPorBusqueda = useMemo(() => {
    if (!searchOtQuery.trim()) return otsDisponibles;
    const query = searchOtQuery.toLowerCase().trim();
    const queryDigits = searchOtQuery.replace(/\D/g, '');
    return otsDisponibles.filter(
      (ot) =>
        ot.codigo.toLowerCase().includes(query) ||
        (queryDigits && ot.codigo.replace(/\D/g, '').includes(queryDigits)) ||
        (ot.cliente && ot.cliente.toLowerCase().includes(query)) ||
        (ot.unidadNegocio && ot.unidadNegocio.toLowerCase().includes(query))
    );
  }, [otsDisponibles, searchOtQuery]);

  // Balance de la OT activa
  const balanceActual = useMemo(() => {
    return balances.find((b) => b.codigoOt === selectedOt) || balances[0];
  }, [balances, selectedOt]);

  // Ítems filtrados dentro de la OT seleccionada
  const itemsFiltrados = useMemo(() => {
    if (!balanceActual) return [];
    return balanceActual.items.filter((item) => {
      // Filtro por texto (SKU o descripción)
      const matchesSearch =
        searchTerm === '' ||
        item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.descripcion.toLowerCase().includes(searchTerm.toLowerCase());

      // Filtro por estado
      const matchesEstado =
        filtroEstado === 'TODOS' || item.estadoCobertura === filtroEstado;

      return matchesSearch && matchesEstado;
    });
  }, [balanceActual, searchTerm, filtroEstado]);

  // Paginación y segmentación en bloques de 10, 15 o 20
  const totalItems = itemsFiltrados.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const itemsPaginados = useMemo(() => {
    return itemsFiltrados.slice(startIndex, endIndex);
  }, [itemsFiltrados, startIndex, endIndex]);

  const toggleExpand = (sku: string) => {
    setExpandedSkus((prev) => ({
      ...prev,
      [sku]: !prev[sku],
    }));
  };

  // Exportar balance de la OT a Excel
  const exportarExcel = () => {
    if (!balanceActual) return;

    const dataToExport = balanceActual.items.map((i) => ({
      'OT / CC': balanceActual.codigoOt,
      SKU: i.sku,
      'Descripción del Ítem': i.descripcion,
      'Cant. Solicitada (RQ)': i.cantidadSolicitada,
      'Cant. Almacén (Stock)': i.cantidadAlmacen,
      'Cant. Comprada (OC)': i.cantidadComprada,
      'Cant. Atendida Total': i.cantidadAtendidaTotal,
      'Saldo Pendiente': i.saldoPendiente,
      'Estado de Cobertura': i.estadoCobertura,
      'N° de Órdenes de Compra': i.ordenesCompra.map((o) => o.idOc).join(', ') || 'Sin OC',
      Proveedores: i.ordenesCompra.map((o) => o.proveedor).filter(Boolean).join(', ') || 'N/A',
      'Despachos Almacén':
        i.salidasAlmacen?.map((s) => `${s.cantidad} uds (${s.fechaMovimiento || 'S/F'})`).join(', ') ||
        'Sin despachos',
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Balance_${balanceActual.codigoOt}`);
    XLSX.writeFile(wb, `Reporte_Abastecimiento_${balanceActual.codigoOt}.xlsx`);
  };

  if (!balanceActual) {
    return (
      <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-body text-slate-500">
        No se encontraron OTs con los filtros seleccionados.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector de OT y Resumen Superior */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          {/* Buscador inteligente reactivo de OT */}
          <div className="w-full lg:w-[480px] relative" ref={dropdownRef}>
            <label className="block text-meta font-bold text-slate-500 uppercase tracking-wider mb-2">
              Buscar y Seleccionar Orden de Trabajo (OT / CC)
            </label>

            {/* Input botón que despliega la lista */}
            <div
              onClick={() => setIsOtDropdownOpen(true)}
              className={`flex items-center justify-between w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-body transition-all cursor-pointer ${
                isOtDropdownOpen
                  ? 'border-blue-500 ring-2 ring-blue-500/10 bg-white'
                  : 'border-slate-200 hover:border-blue-400 hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <Layers className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span className="font-mono font-bold text-slate-900 text-body">
                  {balanceActual.codigoOt}
                </span>
                <span className="text-slate-400">|</span>
                <span className="text-table text-slate-600 truncate font-medium">
                  {balanceActual.cliente || 'Sin cliente asignado'}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform flex-shrink-0 ${
                  isOtDropdownOpen ? 'rotate-180 text-blue-600' : ''
                }`}
              />
            </div>

            {/* Menú desplegable flotante con buscador en tiempo real */}
            {isOtDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in-50 duration-150">
                {/* Caja de búsqueda interna */}
                <div className="p-3 bg-slate-50/80 border-b border-slate-200 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Escribe código (ej. OT-1659, 2050) o nombre de cliente..."
                    value={searchOtQuery}
                    onChange={(e) => setSearchOtQuery(e.target.value)}
                    className="w-full bg-transparent text-body font-medium text-slate-800 outline-none placeholder:text-slate-400"
                  />
                  {searchOtQuery && (
                    <button
                      onClick={() => setSearchOtQuery('')}
                      className="text-slate-400 hover:text-slate-600 p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Contador de resultados */}
                <div className="px-3.5 py-1.5 bg-slate-100/50 text-meta font-semibold text-slate-500 flex justify-between border-b border-slate-100">
                  <span>Resultados: {otsFiltradasPorBusqueda.length} de {otsDisponibles.length} OTs</span>
                  {searchOtQuery && <span className="text-blue-600">Filtrando por: &quot;{searchOtQuery}&quot;</span>}
                </div>

                {/* Lista scrollable de opciones */}
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {otsFiltradasPorBusqueda.length === 0 ? (
                    <div className="p-6 text-center text-table text-slate-400">
                      No se encontró ninguna OT que coincida con &quot;{searchOtQuery}&quot;.
                    </div>
                  ) : (
                    otsFiltradasPorBusqueda.map((ot) => {
                      const isSelected = ot.codigo === balanceActual.codigoOt;
                      return (
                        <div
                          key={ot.codigo}
                          onClick={() => {
                            onSelectOt(ot.codigo);
                            setIsOtDropdownOpen(false);
                            setSearchOtQuery('');
                          }}
                          className={`p-3 flex items-center justify-between text-table cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50/70 border-l-4 border-blue-600'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono font-bold text-body ${
                                  isSelected ? 'text-blue-700' : 'text-slate-900'
                                }`}
                              >
                                {ot.codigo}
                              </span>
                              {ot.estado === 'COMPLETA' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-meta font-bold bg-emerald-100 text-emerald-800">
                                  100%
                                </span>
                              )}
                              {ot.estado === 'EN PROCESO' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-meta font-bold bg-amber-100 text-amber-800">
                                  {ot.cobertura}%
                                </span>
                              )}
                              {ot.estado === 'SIN ATENCION' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-meta font-bold bg-rose-100 text-rose-800">
                                  Sin OC
                                </span>
                              )}
                            </div>
                            <p className="text-meta text-slate-500 truncate mt-0.5">
                              {ot.cliente || 'Sin cliente'}
                            </p>
                          </div>

                          <div className="text-right flex-shrink-0">
                            {ot.pendientes > 0 ? (
                              <span className="text-meta font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                                {ot.pendientes} pendientes
                              </span>
                            ) : (
                              <span className="text-meta font-semibold text-emerald-600">
                                Al día
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Estado de la OT y Botón Exportar */}
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-meta font-bold text-slate-400 block mb-1">
                ESTADO GENERAL DE LA OT
              </span>
              {balanceActual.estadoOt === 'COMPLETA' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-table font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  100% COMPLETADA
                </span>
              )}
              {balanceActual.estadoOt === 'EN PROCESO' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-table font-bold">
                  <Clock className="w-4 h-4 text-amber-600" />
                  EN PROCESO DE COMPRA
                </span>
              )}
              {balanceActual.estadoOt === 'SIN ATENCION' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-100 text-rose-800 text-table font-bold">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  CRÍTICA (SIN OC GENERADA)
                </span>
              )}
            </div>

            <button
              onClick={exportarExcel}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-table font-bold shadow-sm transition-colors active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Reporte OT</span>
            </button>
          </div>
        </div>

        {/* Métricas de la OT actual */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
            <span className="text-meta text-slate-500 font-medium">Total SKUs Requeridos</span>
            <p className="text-kpi font-black text-slate-800 mt-1">
              {balanceActual.totalSkusRequeridos}
            </p>
          </div>
          <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
            <span className="text-meta text-emerald-700 font-medium">SKUs Completados</span>
            <p className="text-kpi font-black text-emerald-700 mt-1 flex items-baseline gap-1.5">
              <span>{balanceActual.totalSkusAtendidosCompletos}</span>
              <span className="text-table font-semibold text-emerald-600">
                (
                {balanceActual.totalSkusRequeridos > 0
                  ? Math.round(
                      (balanceActual.totalSkusAtendidosCompletos /
                        balanceActual.totalSkusRequeridos) *
                        100
                    )
                  : 0}
                %)
              </span>
            </p>
          </div>
          <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-100">
            <span className="text-meta text-amber-700 font-medium">SKUs Atendidos Parciales</span>
            <p className="text-kpi font-black text-amber-700 mt-1 flex items-baseline gap-1.5">
              <span>{balanceActual.totalSkusAtendidosParciales}</span>
              <span className="text-table font-semibold text-amber-600">
                (
                {balanceActual.totalSkusRequeridos > 0
                  ? Math.round(
                      (balanceActual.totalSkusAtendidosParciales /
                        balanceActual.totalSkusRequeridos) *
                        100
                    )
                  : 0}
                %)
              </span>
            </p>
          </div>
          <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-100">
            <span className="text-meta text-rose-700 font-medium">SKUs Sin Atención (Pendientes)</span>
            <p className="text-kpi font-black text-rose-700 mt-1 flex items-baseline gap-1.5">
              <span>{balanceActual.totalSkusPendientes}</span>
              <span className="text-table font-semibold text-rose-600">
                (
                {balanceActual.totalSkusRequeridos > 0
                  ? Math.round(
                      (balanceActual.totalSkusPendientes /
                        balanceActual.totalSkusRequeridos) *
                        100
                    )
                  : 0}
                %)
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Controles de la Tabla de Ítems */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6">
          {/* Buscador de SKU o texto (15px) */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              placeholder="Buscar por código SKU o descripción de repuesto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-body font-medium text-slate-800 outline-none focus:bg-white focus:border-blue-500 transition-all placeholder:text-slate-400"
            />
          </div>

          {/* Filtros por Estado del Item (13px) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'TODOS', label: 'Todos los Ítems' },
              { id: 'PENDIENTE', label: '🔴 Sin OC' },
              { id: 'PARCIAL', label: '🟡 Parciales' },
              { id: 'COMPLETO', label: '🟢 Completos' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltroEstado(f.id)}
                className={`px-3 py-1.5 rounded-lg text-table font-bold transition-all ${
                  filtroEstado === f.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tabla Drill-Down (13px) */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-table">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-table">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Descripción del Ítem</th>
                <th className="py-3 px-4 text-center">Cant. Solicitada</th>
                <th className="py-3 px-4 text-center">Cant. Almacén</th>
                <th className="py-3 px-4 text-center">Cant. Comprada</th>
                <th className="py-3 px-4 text-center">Saldo Pendiente</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-center">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itemsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-table text-slate-400">
                    No se encontraron ítems que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : (
                itemsPaginados.map((item) => {
                  const isExpanded = !!expandedSkus[item.sku];
                  const hasOcs = item.ordenesCompra.length > 0;
                  const hasAlmacen =
                    (item.salidasAlmacen && item.salidasAlmacen.length > 0) ||
                    item.cantidadAlmacen > 0;
                  const hasDetails = hasOcs || hasAlmacen;

                  return (
                    <React.Fragment key={item.sku}>
                      <tr
                        className={`hover:bg-slate-50/80 transition-colors ${
                          item.estadoCobertura === 'PENDIENTE'
                            ? 'bg-rose-50/20'
                            : item.estadoCobertura === 'PARCIAL'
                            ? 'bg-amber-50/20'
                            : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 text-table">
                          {item.sku}
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-medium max-w-xs truncate text-table">
                          {item.descripcion}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-slate-800 text-table">
                          {item.cantidadSolicitada}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700 text-table">
                          {item.cantidadAlmacen > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                              {item.cantidadAlmacen}
                            </span>
                          ) : (
                            <span className="text-slate-300 font-normal">0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-blue-700 text-table">
                          {item.cantidadComprada > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                              {item.cantidadComprada}
                            </span>
                          ) : (
                            <span className="text-slate-300 font-normal">0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.saldoPendiente > 0 ? (
                            <span className="font-bold text-rose-600 bg-rose-100/60 px-2 py-0.5 rounded-full text-table">
                              {item.saldoPendiente}
                            </span>
                          ) : (
                            <span className="text-emerald-600 font-bold text-table">0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.estadoCobertura === 'COMPLETO' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-meta">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Completo
                            </span>
                          )}
                          {item.estadoCobertura === 'PARCIAL' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-meta">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              Parcial
                            </span>
                          )}
                          {item.estadoCobertura === 'PENDIENTE' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold text-meta">
                              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                              Sin OC
                            </span>
                          )}
                          {item.estadoCobertura === 'COMPRA DIRECTA' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold text-meta">
                              <PackagePlus className="w-3.5 h-3.5 text-blue-600" />
                              Directa
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {hasDetails ? (
                            <button
                              onClick={() => toggleExpand(item.sku)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-700 hover:text-blue-700 font-semibold bg-slate-100 hover:bg-blue-50 rounded-lg transition-colors text-table cursor-pointer"
                            >
                              <span>
                                {hasOcs ? `${item.ordenesCompra.length} OC` : ''}
                                {hasOcs && hasAlmacen ? ' + ' : ''}
                                {hasAlmacen ? 'Alm.' : ''}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <span className="text-meta text-slate-400 font-medium">Sin registros</span>
                          )}
                        </td>
                      </tr>

                      {/* Desglose de Órdenes de Compra y Salidas de Almacén vinculadas */}
                      {isExpanded && hasDetails && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={8} className="p-4">
                            <div className="space-y-4">
                              {/* Tarjeta de Órdenes de Compra */}
                              {hasOcs && (
                                <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm space-y-2">
                                  <h4 className="text-table font-bold text-blue-900 flex items-center gap-1.5 mb-2">
                                    <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                                    <span>
                                      Órdenes de Compra Asociadas para el SKU {item.sku} (
                                      {item.ordenesCompra.length})
                                    </span>
                                  </h4>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {item.ordenesCompra.map((oc, idx) => (
                                      <div
                                        key={`${oc.idOc}-${idx}`}
                                        className="p-3 bg-blue-50/30 border border-blue-100 rounded-lg text-table"
                                      >
                                        <div className="flex justify-between font-bold text-slate-900 mb-1">
                                          <span>N° OC: {oc.idOc}</span>
                                          <span className="text-blue-600">{oc.cantidad} uds</span>
                                        </div>
                                        <p className="text-slate-600 truncate text-table">
                                          <strong>Proveedor:</strong> {oc.proveedor || 'N/A'}
                                        </p>
                                        <p className="text-slate-500 text-meta">
                                          <strong>Emisión:</strong> {oc.fechaEmision || 'N/A'}
                                        </p>
                                        {oc.precio !== undefined && (
                                          <p className="text-slate-500 text-meta">
                                            <strong>Precio:</strong>{' '}
                                            {oc.moneda === 'DOLARES' ? '$' : 'S/'} {oc.precio}
                                          </p>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Tarjeta de Salidas de Almacén */}
                              {hasAlmacen && (
                                <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-2">
                                  <h4 className="text-table font-bold text-emerald-900 flex items-center gap-1.5 mb-2">
                                    <Warehouse className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>
                                      Despachos de Stock desde Almacén (Total: {item.cantidadAlmacen} uds)
                                    </span>
                                  </h4>
                                  {item.salidasAlmacen && item.salidasAlmacen.length > 0 ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                      {item.salidasAlmacen.map((sal, idx) => (
                                        <div
                                          key={`sal-${idx}`}
                                          className="p-3 bg-emerald-50/30 border border-emerald-100 rounded-lg text-table"
                                        >
                                          <div className="flex justify-between font-bold text-slate-900 mb-1">
                                            <span>Salida de Stock</span>
                                            <span className="text-emerald-700">{sal.cantidad} uds</span>
                                          </div>
                                          <p className="text-slate-600 text-meta truncate">
                                            <strong>Nota / OT:</strong> {sal.notaIngresoOriginal || 'N/A'}
                                          </p>
                                          <p className="text-slate-500 text-meta">
                                            <strong>Fecha:</strong> {sal.fechaMovimiento || 'N/A'}
                                          </p>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-meta text-slate-500">
                                      Cantidad despachada de stock registrada: {item.cantidadAlmacen} unidades.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Controles de Paginación por Bloques (10, 15, 20) */}
        {totalItems > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-meta text-slate-500">
            {/* Rango de ítems visibles */}
            <div>
              <span>
                Mostrando del <strong className="text-slate-800 font-bold">{startIndex + 1}</strong> al{' '}
                <strong className="text-slate-800 font-bold">{endIndex}</strong> de{' '}
                <strong className="text-slate-800 font-bold">{totalItems}</strong> ítems
              </span>
            </div>

            {/* Selector de tamaño de bloque */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600 text-meta">Bloques de:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                {[10, 15, 20].map((tam) => (
                  <button
                    key={tam}
                    onClick={() => setPageSize(tam)}
                    className={`px-3 py-1 rounded-md text-table font-bold transition-all cursor-pointer ${
                      pageSize === tam
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tam}
                  </button>
                ))}
              </div>
            </div>

            {/* Botones de navegación de página */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="font-medium text-slate-700 text-meta">
                Página <strong className="font-bold text-slate-900">{currentPage}</strong> de{' '}
                <strong className="font-bold text-slate-900">{totalPages}</strong>
              </span>

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Página siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
