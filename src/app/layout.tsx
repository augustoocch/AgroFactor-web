import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz", "SOFT", "WONK"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const TITULO = "AgroFactor · Riesgo de anegamiento por lote";
const DESCRIPCION = "Qué lote se anega, cuánto cuesta y qué proteger primero. Riesgo de anegamiento y plan de acción priorizado para establecimientos agropecuarios.";

export const metadata: Metadata = {
  metadataBase: new URL("https://agrofactor.com.ar"),
  title: { default: TITULO, template: "%s · AgroFactor" },
  description: DESCRIPCION,
  openGraph: {
    title: TITULO,
    description: DESCRIPCION,
    siteName: "AgroFactor",
    locale: "es_AR",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-paper-100 text-ink-950">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
