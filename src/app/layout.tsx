import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { BottomNav, BottomNavView, TopNav, TopNavView } from "@/components/Nav";
import { isDemo } from "@/lib/data";

export const metadata: Metadata = {
  title: "Cartera",
  description: "Seguimiento personal de inversiones",
  appleWebApp: { capable: true, title: "Cartera", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-dvh">
        <Suspense fallback={<TopNavView path="" />}>
          <TopNav />
        </Suspense>
        {isDemo && (
          <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-6">
            <p className="rounded-2xl bg-surface px-4 py-2.5 text-[13px] text-muted">
              Modo demo con datos inventados. Conecta Supabase para usar tus posiciones.
            </p>
          </div>
        )}
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pb-16 sm:pt-10">
          <Suspense fallback={<div className="py-32 text-center text-[13px] text-muted">Cargando…</div>}>{children}</Suspense>
        </main>
        <Suspense fallback={<BottomNavView path="" />}>
          <BottomNav />
        </Suspense>
      </body>
    </html>
  );
}
