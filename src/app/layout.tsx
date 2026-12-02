import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Recursos Humanos & Folha • Câmara Municipal de Itapoá",
  description:
    "Sistema Oficial de Gestão de Recursos Humanos, Plano de Carreira e Folha de Pagamento da Câmara Municipal de Itapoá - SC",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
