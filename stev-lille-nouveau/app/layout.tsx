import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "STEV Lille Galax RP",
  description: "Portail fictif du Service Technique des Espaces Verts — projet roleplay non officiel."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}