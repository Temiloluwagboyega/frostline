import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Archivo } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AreaProvider } from "@/lib/client";
import { Shell } from "@/components/Shell";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Frostline: winter emergency help", template: "%s · Frostline" },
  description:
    "Get help in a winter emergency, find a warm place, see dangerous roads and coordinate responders and volunteers on one live map.",
  applicationName: "Frostline",
  appleWebApp: { capable: true, title: "Frostline", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f3f7fa",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AreaProvider>
          <Suspense fallback={null}>
            <Shell>{children}</Shell>
          </Suspense>
        </AreaProvider>
      </body>
    </html>
  );
}
