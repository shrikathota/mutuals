import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: { default: "Mutuals", template: "%s | Mutuals" },
  description: "Strangers with something in common.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en">
    <body>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded focus:bg-card focus:p-3">Skip to content</a>
      {children}
      <Toaster />
    </body>
  </html>;
}
