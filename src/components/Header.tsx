'use client';

import React from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';

interface HeaderProps {
  onReset?: () => void;
  hasData?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onReset, hasData }) => {
  return (
    <header className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white shadow-md border-b border-blue-900/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2.5 rounded-xl shadow-lg shadow-blue-500/20 text-white">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-xl tracking-wider text-blue-400">HPI</span>
              <span className="text-slate-400 font-light">|</span>
              <h1 className="text-section-title font-bold text-white tracking-tight">
                Control de Abastecimiento por OT
              </h1>
            </div>
            <p className="text-meta text-slate-300">
              Conciliación inteligente de Requerimientos y Órdenes de Compra
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {hasData && onReset && (
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 px-3.5 py-2 text-table font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700 shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cargar otros archivos</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
