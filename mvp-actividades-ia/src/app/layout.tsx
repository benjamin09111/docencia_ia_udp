import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aula | Actividades IA",
  description: "MVP para crear actividades docentes desde material de curso.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
