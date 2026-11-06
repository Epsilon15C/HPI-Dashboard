import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'HPI - Dashboard de Requerimientos y Órdenes de Compra',
  description: 'Sistema de Trazabilidad y Control de Abastecimiento por OT',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
