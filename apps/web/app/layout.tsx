import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FEQA · Frontend quality agent",
  description: "Deterministic browser evidence with bounded AI analysis",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
