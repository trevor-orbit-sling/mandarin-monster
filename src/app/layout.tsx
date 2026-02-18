import type { Metadata } from "next";
import { Space_Grotesk, Noto_Serif_TC } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/nav";

const sans = Space_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
});

const serif = Noto_Serif_TC({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Mandarin Monster",
  description: "Daily Mandarin study with FSRS + guided conversation",
  applicationName: "Mandarin Monster",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${serif.variable}`}>
        <div className="mm-bg" />
        <header className="mm-header">
          <h1 className="mm-title">Mandarin Monster</h1>
          <p className="mm-subtitle">Traditional-first daily Mandarin engine</p>
          <Nav />
        </header>
        <main className="mm-main">{children}</main>
      </body>
    </html>
  );
}
