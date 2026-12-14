import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Irkaz Travel & Tours | Umrah Sales Dashboard",
  description: "Shared Umrah sales tracking for Irkaz Travel & Tours.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
