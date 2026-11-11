'use client';

import React from 'react';
import { PackageCheck, ClipboardList, X, ShieldAlert } from 'lucide-react';

export type ActiveModule = 'ABASTECIMIENTO' | 'SEGUIMIENTO_OT';

interface SidebarProps {
  activeModule: ActiveModule;
  onSelectModule: (mod: ActiveModule) => void;
  hasAbastecimientoData: boolean;
  totalAbastecimientoOts: number;
  hasSeguimientoData: boolean;
  totalSeguimientoOts: number;
  totalRetrasadas: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  hasAbastecimientoData,
  totalAbastecimientoOts,
  hasSeguimientoData,
  totalSeguimientoOts,
  totalRetrasadas,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (mod: ActiveModule) => {
    onSelectModule(mod);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 border-r border-slate-800">
      {/* Brand header inside sidebar */}
      <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-black text-white tracking-wider shadow-lg shadow-blue-600/30">
            HPI
          </div>
          <div>
            <div className="text-sm font-bold text-white leading-tight">
              Control Taller
            </div>
            <div className="text-[11px] text-slate-400">
              Planeamiento &amp; Compras
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Modules */}
      <div className="flex-1 px-3 py-5 space-y-2 overflow-y-auto">
        <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Módulos Operativos
        </div>

        <button
          onClick={() => handleSelect('ABASTECIMIENTO')}
          className={`w-full text-left px-3.5 py-3 rounded-xl transition-all flex items-start gap-3 cursor-pointer border ${
            activeModule === 'ABASTECIMIENTO'
              ? 'bg-blue-600/20 border-blue-500/50 text-white shadow-sm'
              : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <PackageCheck
            className={`w-5 h-5 mt-0.5 shrink-0 ${
              activeModule === 'ABASTECIMIENTO' ? 'text-blue-400' : 'text-slate-400'
            }`}
          />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold leading-snug">
              Abastecimiento por OT
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Conciliación RQ, OC y Almacén
            </div>
            <div className="mt-2">
              {hasAbastecimientoData ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {totalAbastecimientoOts} OTs cargadas
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-400 border border-slate-700">
                  Sin archivos
                </span>
              )}
            </div>
          </div>
        </button>

        <button
          onClick={() => handleSelect('SEGUIMIENTO_OT')}
          className={`w-full text-left px-3.5 py-3 rounded-xl transition-all flex items-start gap-3 cursor-pointer border ${
            activeModule === 'SEGUIMIENTO_OT'
              ? 'bg-blue-600/20 border-blue-500/50 text-white shadow-sm'
              : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <ClipboardList
            className={`w-5 h-5 mt-0.5 shrink-0 ${
              activeModule === 'SEGUIMIENTO_OT' ? 'text-blue-400' : 'text-slate-400'
            }`}
          />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold leading-snug">
              Seguimiento de OT
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Estados, fechas, garantías y plazos
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {hasSeguimientoData ? (
                <>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {totalSeguimientoOts} OTs
                  </span>
                  {totalRetrasadas > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      <ShieldAlert className="w-3 h-3" />
                      {totalRetrasadas} retrasadas
                    </span>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-400 border border-slate-700">
                  Sin archivos
                </span>
              )}
            </div>
          </div>
        </button>
      </div>

      {/* Footer info inside sidebar */}
      <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed">
        Procesamiento 100% local en tu navegador. Los datos se mantienen aislados por módulo.
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
