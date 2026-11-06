import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
      <h2 className="text-xl font-bold text-slate-800 mb-2">Página no encontrada</h2>
      <p className="text-sm text-slate-500 mb-4">La página que buscas no existe.</p>
      <Link
        href="/"
        className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg shadow"
      >
        Volver al Dashboard
      </Link>
    </div>
  );
}
