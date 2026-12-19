import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Big_Shoulders, Public_Sans } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AreaProvider } from "@/lib/client";
import { SessionProvider } from "@/lib/session";
import { Shell } from "@/components/Shell";

// Big Shoulders was drawn for Chicago's civic signage: condensed, sturdy, legible from across a snowy street.
// Public Sans comes from the US Web Design System: plain, calm, made for public-service text.
const display = Big_Shoulders({ subsets: ["latin"], axes: ["opsz"], variable: "--font-signage", display: "swap" });
const sans = Public_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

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
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full">
        <SessionProvider>
          <AreaProvider>
          <Suspense fallback={null}>
            <Shell>{children}</Shell>
          </Suspense>
        </AreaProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
