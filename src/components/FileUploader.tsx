"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Warehouse,
} from "lucide-react";
import {
  ItemRequerimiento,
  ItemOrdenCompra,
  ItemSalidaAlmacen,
} from "@/domain/types";
import {
  parsearRequerimientos,
  parsearOrdenesCompra,
  parsearMovimientosAlmacen,
} from "@/core/parser";

interface FileUploaderProps {
  onDataLoaded: (
    rqs: ItemRequerimiento[],
    ocs: ItemOrdenCompra[],
    salidasAlmacen: ItemSalidaAlmacen[],
  ) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onDataLoaded }) => {
  const [rqFile, setRqFile] = useState<File | null>(null);
  const [ocFile, setOcFile] = useState<File | null>(null);
  const [almacenFile, setAlmacenFile] = useState<File | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progressMsg, setProgressMsg] = useState<string>("");

  const leerExcelAsync = (file: File): Promise<Record<string, any>[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const json =
            XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet);
          resolve(json);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(file);
    });
  };

  const procesarArchivos = async () => {
    if (!rqFile || !ocFile) {
      setErrorMsg(
        "Debes seleccionar al menos los archivos de Requerimientos y Órdenes de Compra para continuar.",
      );
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setProgressMsg("Leyendo archivo de Requerimientos...");

      const rawRqs = await leerExcelAsync(rqFile);
      setProgressMsg(
        `Procesando ${rawRqs.length.toLocaleString()} requerimientos...`,
      );
      const rqs = parsearRequerimientos(rawRqs);

      setProgressMsg("Leyendo archivo de Órdenes de Compra...");
      const rawOcs = await leerExcelAsync(ocFile);
      setProgressMsg(
        `Procesando ${rawOcs.length.toLocaleString()} órdenes de compra...`,
      );
      const ocs = parsearOrdenesCompra(rawOcs);

      let salidasAlmacen: ItemSalidaAlmacen[] = [];
      if (almacenFile) {
        setProgressMsg("Leyendo archivo de Movimientos de Almacén...");
        const rawAlm = await leerExcelAsync(almacenFile);
        setProgressMsg(
          `Procesando ${rawAlm.length.toLocaleString()} registros de almacén...`,
        );
        salidasAlmacen = parsearMovimientosAlmacen(rawAlm);
      }

      setProgressMsg("Conciliando bases de datos...");
      onDataLoaded(rqs, ocs, salidasAlmacen);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        "Ocurrió un error al procesar los archivos Excel. Verifica que correspondan al formato esperado.",
      );
    } finally {
      setLoading(false);
      setProgressMsg("");
    }
  };

  return (
    <div className="max-w-5xl mx-auto my-10 p-8 bg-white rounded-2xl shadow-xl border border-slate-200">
      <div className="text-center mb-8">
        <h2 className="text-section-title font-black text-slate-800 tracking-tight">
          Carga de Reportes de Abastecimiento y Almacén
        </h2>
        <p className="text-body text-slate-500 mt-1 max-w-2xl mx-auto">
          Sube tus archivos de Excel para sincronizar y conciliar
          automáticamente los requerimientos de taller, órdenes de compra y
          despachos de almacén de HPI.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Input REPORTE_RQ */}
        <div
          className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${
            rqFile
              ? "border-blue-500 bg-blue-50/50"
              : "border-slate-300 hover:border-blue-400 bg-slate-50/50"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 mb-1">
            Requerimientos
          </div>
          <h3 className="font-bold text-slate-800 text-table">
            REPORTE_RQ.xlsx
          </h3>
          <p className="text-meta text-slate-500 mb-4">
            Requerimientos (se filtran automáticamente los
            &quot;Aceptados&quot;)
          </p>

          <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-table font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>{rqFile ? "Cambiar archivo" : "Seleccionar Excel"}</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) setRqFile(e.target.files[0]);
              }}
            />
          </label>

          {rqFile && (
            <div className="mt-3 flex items-center justify-center gap-1.5 text-meta font-medium text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[180px]">{rqFile.name}</span>
            </div>
          )}
        </div>

        {/* Input REPORTE_OC */}
        <div
          className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${
            ocFile
              ? "border-indigo-500 bg-indigo-50/50"
              : "border-slate-300 hover:border-indigo-400 bg-slate-50/50"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 mb-1">
            Ordenes de compra
          </div>
          <h3 className="font-bold text-slate-800 text-table">
            REPORTE_OC.xlsx
          </h3>
          <p className="text-meta text-slate-500 mb-4">
            Órdenes de Compra (solo &quot;Aprobado&quot; y &quot;Emitido&quot;)
          </p>

          <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-table font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>{ocFile ? "Cambiar archivo" : "Seleccionar Excel"}</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) setOcFile(e.target.files[0]);
              }}
            />
          </label>

          {ocFile && (
            <div className="mt-3 flex items-center justify-center gap-1.5 text-meta font-medium text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[180px]">{ocFile.name}</span>
            </div>
          )}
        </div>

        {/* Input Reporte-Ingresos-detallado (Salidas de Almacén) */}
        <div
          className={`border-2 border-dashed rounded-xl p-5 text-center transition-all ${
            almacenFile
              ? "border-emerald-500 bg-emerald-50/50"
              : "border-slate-300 hover:border-emerald-400 bg-slate-50/50"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <Warehouse className="w-5 h-5" />
          </div>
          <div className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 mb-1">
            Almacén / Stock
          </div>
          <h3 className="font-bold text-slate-800 text-table">
            REPORTE_I/S.xlsx
          </h3>
          <p className="text-meta text-slate-500 mb-4">
            Salidas de almacén entregadas a OTs (Despacho de stock)
          </p>

          <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-table font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>{almacenFile ? "Cambiar archivo" : "Seleccionar Excel"}</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) setAlmacenFile(e.target.files[0]);
              }}
            />
          </label>

          {almacenFile && (
            <div className="mt-3 flex items-center justify-center gap-1.5 text-meta font-medium text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[180px]">{almacenFile.name}</span>
            </div>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-table flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="text-center">
        <button
          onClick={procesarArchivos}
          disabled={!rqFile || !ocFile || loading}
          className={`w-full sm:w-auto px-8 py-3 rounded-xl font-bold text-table shadow-lg transition-all flex items-center justify-center gap-2 mx-auto ${
            rqFile && ocFile && !loading
              ? "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/25 cursor-pointer active:scale-95"
              : "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
          }`}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{progressMsg || "Procesando..."}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Generar Dashboards de Abastecimiento</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
