import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito_Sans } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["500", "600", "700"],
});

const nunito = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Pa' llevar",
  description: "Pedidos por WhatsApp con cobro CoDi para fonditas",
};

export const viewport: Viewport = {
  themeColor: "#6F2C16",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${fraunces.variable} ${nunito.variable} h-full antialiased`}
      // La landing agrega data-motion antes de hidratar (src/app/_landing/boot.ts).
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col font-sans text-cacao">
        <a href="#contenido" className="skip-link">
          Saltar al contenido
        </a>
        <div id="contenido" tabIndex={-1} className="flex min-h-full flex-1 flex-col outline-none">
          {children}
        </div>
      </body>
    </html>
  );
}
