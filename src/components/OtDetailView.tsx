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

  // Paginación por bloques
  const [pageSize, setPageSize] = useState<number>(15);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reiniciar a la primera página al cambiar la OT o filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedOt, searchTerm, filtroEstado, pageSize]);

  // Estados para el buscador desplegable inteligente de OTs
  const [isOtDropdownOpen, setIsOtDropdownOpen] = useState(false);
  const [searchOtQuery, setSearchOtQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  // Filtrado reactivo de las OTs según el texto que escribe el usuario
  const otsFiltradasPorBusqueda = useMemo(() => {
    if (!searchOtQuery.trim()) return otsDisponibles;
    const query = searchOtQuery.toLowerCase().trim();
    return otsDisponibles.filter(
      (ot) =>
        ot.codigo.toLowerCase().includes(query) ||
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
      'Cant. Comprada (OC)': i.cantidadComprada,
      'Saldo Pendiente': i.saldoPendiente,
      'Estado de Cobertura': i.estadoCobertura,
      'N° de Órdenes de Compra': i.ordenesCompra.map((o) => o.idOc).join(', ') || 'Sin OC',
      Proveedores: i.ordenesCompra.map((o) => o.proveedor).filter(Boolean).join(', ') || 'N/A',
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Balance_${balanceActual.codigoOt}`);
    XLSX.writeFile(wb, `Reporte_Abastecimiento_${balanceActual.codigoOt}.xlsx`);
  };

  if (!balanceActual) {
    return (
      <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-500">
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
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Buscar y Seleccionar Orden de Trabajo (OT / CC)
            </label>

            {/* Input botón que despliega la lista */}
            <div
              onClick={() => setIsOtDropdownOpen(true)}
              className={`flex items-center justify-between w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-sm transition-all cursor-pointer ${
                isOtDropdownOpen
                  ? 'border-blue-500 ring-2 ring-blue-500/10 bg-white'
                  : 'border-slate-200 hover:border-blue-400 hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <Layers className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span className="font-mono font-bold text-slate-900">
                  {balanceActual.codigoOt}
                </span>
                <span className="text-slate-400">|</span>
                <span className="text-xs text-slate-600 truncate font-medium">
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
                    className="w-full bg-transparent text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400"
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
                <div className="px-3.5 py-1.5 bg-slate-100/50 text-[11px] font-semibold text-slate-500 flex justify-between border-b border-slate-100">
                  <span>Resultados: {otsFiltradasPorBusqueda.length} de {otsDisponibles.length} OTs</span>
                  {searchOtQuery && <span className="text-blue-600">Filtrando por: &quot;{searchOtQuery}&quot;</span>}
                </div>

                {/* Lista scrollable de opciones */}
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {otsFiltradasPorBusqueda.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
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
                          className={`p-3 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50/70 border-l-4 border-blue-600'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono font-bold ${
                                  isSelected ? 'text-blue-700' : 'text-slate-900'
                                }`}
                              >
                                {ot.codigo}
                              </span>
                              {ot.estado === 'COMPLETA' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  100%
                                </span>
                              )}
                              {ot.estado === 'EN PROCESO' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                                  {ot.cobertura}%
                                </span>
                              )}
                              {ot.estado === 'SIN ATENCION' && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                                  Sin OC
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {ot.cliente || 'Sin cliente'}
                            </p>
                          </div>

                          <div className="text-right flex-shrink-0">
                            {ot.pendientes > 0 ? (
                              <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                                {ot.pendientes} pendientes
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-600">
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
              <span className="text-[11px] font-bold text-slate-400 block mb-1">
                ESTADO GENERAL DE LA OT
              </span>
              {balanceActual.estadoOt === 'COMPLETA' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  100% COMPLETADA
                </span>
              )}
              {balanceActual.estadoOt === 'EN PROCESO' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  <Clock className="w-4 h-4 text-amber-600" />
                  EN PROCESO DE COMPRA
                </span>
              )}
              {balanceActual.estadoOt === 'SIN ATENCION' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  CRÍTICA (SIN OC GENERADA)
                </span>
              )}
            </div>

            <button
              onClick={exportarExcel}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold shadow-sm transition-colors active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Reporte OT</span>
            </button>
          </div>
        </div>

        {/* Métricas de la OT actual */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
            <span className="text-xs text-slate-500 font-medium">Total SKUs Requeridos</span>
            <p className="text-xl font-black text-slate-800 mt-1">
              {balanceActual.totalSkusRequeridos}
            </p>
          </div>
          <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
            <span className="text-xs text-emerald-700 font-medium">SKUs Comprados (100%)</span>
            <p className="text-xl font-black text-emerald-700 mt-1">
              {balanceActual.totalSkusAtendidosCompletos}
            </p>
          </div>
          <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-100">
            <span className="text-xs text-amber-700 font-medium">SKUs Atendidos Parciales</span>
            <p className="text-xl font-black text-amber-700 mt-1">
              {balanceActual.totalSkusAtendidosParciales}
            </p>
          </div>
          <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-100">
            <span className="text-xs text-rose-700 font-medium">SKUs Pendientes (Sin OC)</span>
            <p className="text-xl font-black text-rose-700 mt-1">
              {balanceActual.totalSkusPendientes}
            </p>
          </div>
        </div>
      </div>

      {/* Controles de la Tabla de Ítems */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6">
          {/* Buscador de SKU o texto */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Buscar por código SKU o descripción de repuesto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-blue-500 transition-all"
            />
          </div>

          {/* Filtros por Estado del Item */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'TODOS', label: 'Todos los Ítems' },
              { id: 'PENDIENTE', label: '🔴 Sin OC' },
              { id: 'PARCIAL', label: '🟡 Parciales' },
              { id: 'COMPLETO', label: '🟢 Completos' },
              { id: 'COMPRA DIRECTA', label: '🔵 Compra Directa' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltroEstado(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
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

        {/* Tabla Drill-Down */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Descripción del Ítem</th>
                <th className="py-3 px-4 text-center">Cant. Solicitada</th>
                <th className="py-3 px-4 text-center">Cant. Comprada</th>
                <th className="py-3 px-4 text-center">Saldo Pendiente</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itemsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No se encontraron ítems que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : (
                itemsPaginados.map((item) => {
                  const isExpanded = !!expandedSkus[item.sku];
                  const hasOcs = item.ordenesCompra.length > 0;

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
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {item.sku}
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-medium max-w-xs truncate">
                          {item.descripcion}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-slate-800">
                          {item.cantidadSolicitada}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-slate-800">
                          {item.cantidadComprada}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.saldoPendiente > 0 ? (
                            <span className="font-bold text-rose-600 bg-rose-100/60 px-2 py-0.5 rounded-full">
                              {item.saldoPendiente}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium">0</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.estadoCobertura === 'COMPLETO' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Completo
                            </span>
                          )}
                          {item.estadoCobertura === 'PARCIAL' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                              <Clock className="w-3 h-3 text-amber-600" />
                              Parcial
                            </span>
                          )}
                          {item.estadoCobertura === 'PENDIENTE' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold text-[11px]">
                              <AlertCircle className="w-3 h-3 text-rose-600" />
                              Sin OC
                            </span>
                          )}
                          {item.estadoCobertura === 'COMPRA DIRECTA' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold text-[11px]">
                              <PackagePlus className="w-3 h-3 text-blue-600" />
                              Directa
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {hasOcs ? (
                            <button
                              onClick={() => toggleExpand(item.sku)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-blue-600 hover:text-blue-800 font-semibold bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors text-[11px]"
                            >
                              <span>{item.ordenesCompra.length} OC(s)</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium">Sin OCs</span>
                          )}
                        </td>
                      </tr>

                      {/* Desglose de Órdenes de Compra vinculadas */}
                      {isExpanded && hasOcs && (
                        <tr className="bg-blue-50/40">
                          <td colSpan={7} className="p-4">
                            <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm space-y-2">
                              <h4 className="text-xs font-bold text-blue-900 flex items-center gap-1.5 mb-2">
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Órdenes de Compra Asociadas para el SKU {item.sku}</span>
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                {item.ordenesCompra.map((oc, idx) => (
                                  <div
                                    key={`${oc.idOc}-${idx}`}
                                    className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                                  >
                                    <div className="flex justify-between font-bold text-slate-900 mb-1">
                                      <span>N° OC: {oc.idOc}</span>
                                      <span className="text-blue-600">{oc.cantidad} uds</span>
                                    </div>
                                    <p className="text-slate-600 truncate">
                                      <strong>Proveedor:</strong> {oc.proveedor || 'N/A'}
                                    </p>
                                    <p className="text-slate-500 text-[11px]">
                                      <strong>Emisión:</strong> {oc.fechaEmision || 'N/A'}
                                    </p>
                                    {oc.precio !== undefined && (
                                      <p className="text-slate-500 text-[11px]">
                                        <strong>Precio:</strong> {oc.moneda === 'DOLARES' ? '$' : 'S/'}{' '}
                                        {oc.precio}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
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
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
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
              <span className="font-semibold text-slate-600">Bloques de:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                {[10, 15, 20].map((tam) => (
                  <button
                    key={tam}
                    onClick={() => setPageSize(tam)}
                    className={`px-3 py-1 rounded-md font-bold transition-all ${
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
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="font-medium text-slate-700">
                Página <strong className="font-bold text-slate-900">{currentPage}</strong> de{' '}
                <strong className="font-bold text-slate-900">{totalPages}</strong>
              </span>

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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
