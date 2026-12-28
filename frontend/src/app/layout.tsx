import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";
import "./catalog.css";
import "./commerce.css";

export const metadata: Metadata = {
  title: "AutoParts | Vehicle fitment",
  description: "A vehicle-fitment parts storefront for the Pakistani market.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-PK">
      <body className="flex min-h-screen flex-col">
        <SiteHeader />
        <main id="main-content" className="flex-1" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
