'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { RegistroSeguimientoOT } from '@/domain/types';
import {
  extraerFilasDesdeHojaSeguimiento,
  parsearSeguimientoOt,
} from '@/core/otTrackingParser';

interface OtTrackingUploaderProps {
  onDataLoaded: (registros: RegistroSeguimientoOT[]) => void;
}

export const OtTrackingUploader: React.FC<OtTrackingUploaderProps> = ({
  onDataLoaded,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const leerMatrizExcelAsync = (excelFile: File): Promise<unknown[][]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const matriz = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
            header: 1,
            defval: '',
          });
          resolve(matriz);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(excelFile);
    });
  };

  const procesarArchivo = async () => {
    if (!file) {
      setErrorMsg('Selecciona el archivo SEGUIMIENTO_OT.xlsx para continuar.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);

      const matriz = await leerMatrizExcelAsync(file);
      const filasCrudas = extraerFilasDesdeHojaSeguimiento(matriz);
      const registros = parsearSeguimientoOt(filasCrudas);

      if (registros.length === 0) {
        setErrorMsg(
          'No se detectaron órdenes de trabajo válidas. Verifica que el Excel tenga las columnas "OT" y "Estado OT".'
        );
        return;
      }

      onDataLoaded(registros);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        `Error al procesar el archivo: ${err?.message || 'Formato Excel inválido'}`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto mt-6 bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="bg-slate-50 px-6 py-5 border-b border-slate-200">
        <h2 className="text-section-title font-bold text-slate-800 flex items-center gap-2">
          <Upload className="w-5 h-5 text-blue-600" />
          <span>Cargar Base de Seguimiento de OT</span>
        </h2>
        <p className="text-table text-slate-500 mt-1">
          Sube el reporte <strong className="text-slate-700">SEGUIMIENTO_OT.xlsx</strong> para monitorear estados, fechas clave, garantías y retrasos en taller.
        </p>
      </div>

      <div className="p-6 space-y-6">
        <div
          className={`relative border-2 border-dashed rounded-xl p-8 transition-all flex flex-col items-center text-center ${
            file
              ? 'border-emerald-400 bg-emerald-50/40'
              : 'border-slate-300 hover:border-blue-400 hover:bg-blue-50/30'
          }`}
        >
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setErrorMsg(null);
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />

          {file ? (
            <CheckCircle2 className="w-11 h-11 text-emerald-500 mb-3" />
          ) : (
            <FileSpreadsheet className="w-11 h-11 text-slate-400 mb-3" />
          )}

          <h3 className="text-body font-bold text-slate-800">
            SEGUIMIENTO_OT.xlsx
          </h3>
          <p className="text-table text-slate-500 mt-1">
            {file
              ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)`
              : 'Haz clic o arrastra el archivo Excel aquí'}
          </p>
        </div>

        {/* Reglas automáticas aplicadas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-meta text-slate-600">
          <div className="flex items-start gap-2.5 bg-indigo-50/60 border border-indigo-200/80 rounded-xl p-3.5">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-indigo-950 block">
                Detección automática de Garantías
              </span>
              Toda OT que inicie con <strong>G</strong> (ej. <code>G.2352.1</code>) se clasifica automáticamente como <strong>En Garantía</strong>.
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-800 block">
                Control de Plazos en Tiempo Real
              </span>
              Evalúa retrasos contra la <strong>Fecha por Entregar</strong> para OTs activas (considerando <em>Completado</em> y <em>Liquidado</em> como cerradas).
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-center gap-2 text-table">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          onClick={procesarArchivo}
          disabled={loading || !file}
          className={`w-full py-3.5 px-6 rounded-xl font-bold text-body flex items-center justify-center gap-2 transition-all shadow-md ${
            loading || !file
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20 cursor-pointer'
          }`}
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Procesando Seguimiento OT...</span>
            </>
          ) : (
            <span>Procesar y Analizar OTs</span>
          )}
        </button>
      </div>
    </div>
  );
};
