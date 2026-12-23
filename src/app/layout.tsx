import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NavLinks } from "@/components/nav-links";
import { UserSelect } from "@/components/user-select";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Compras de TI",
  description: "Solicitações de compra e orçamento de TI",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="border-b border-line bg-panel">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <strong className="font-semibold tracking-tight">Compras de TI</strong>
            <NavLinks />
            <div className="sm:ml-auto">
              <UserSelect />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:py-10">{children}</main>
      </body>
    </html>
  );
}
