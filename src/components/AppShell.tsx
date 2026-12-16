"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

interface AppShellProps {
  user: { username: string; nome: string; role: string };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Folha Mensal & Holerites", icon: "📊" },
  { href: "/dossie", label: "Conferência IPM & Dossiê", icon: "🔍" },
  { href: "/verbas", label: "Verbas & Portarias", icon: "📜" },
  { href: "/parecer-contabil", label: "Parecer Contábil & CAT", icon: "⚖️" },
  { href: "/ferias-licencas", label: "Férias & Licença-Prêmio", icon: "🏖️" },
  { href: "/padroes", label: "Padrões & Progressão", icon: "📈" },
  { href: "/servidores", label: "Servidores & Rotativos", icon: "👥" },
  { href: "/decimo-terceiro", label: "Simulador 13º Salário", icon: "🎄" },
  { href: "/configuracoes", label: "Configurações Gerais", icon: "⚙️" },
];

export default function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="app-layout">
      <aside className="sidebar no-print">
        <div className="sidebar-brand">
          <img src="/brasao-camara.png" alt="Brasão Câmara de Itapoá" />
          <div>
            <div className="sidebar-brand-title">Recursos Humanos</div>
            <div className="sidebar-brand-sub">Câmara Municipal de Itapoá</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu principal">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${isActive ? "active" : ""}`}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div style={{ fontWeight: 700, color: "#f8fafc" }}>{user.nome}</div>
            <div style={{ color: "#94a3b8", fontSize: "0.75rem" }}>
              @{user.username} • {user.role}
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <a
              href="https://sistemas.camaraitapoa.sc.gov.br"
              className="btn btn-secondary btn-sm"
              style={{
                flex: 1,
                background: "rgba(30, 41, 59, 0.7)",
                borderColor: "rgba(148, 163, 184, 0.25)",
                color: "#cbd5e1",
              }}
            >
              Portal Central
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-danger btn-sm"
              style={{ flex: 1 }}
            >
              Sair
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        {user.role === "VIEWER" && (
          <div
            className="alert-banner alert-amber no-print"
            role="status"
            style={{ marginBottom: "14px" }}
          >
            <strong>👁️ Modo Demonstração (Somente Visualização — Portal Central):</strong>{" "}
            consultas e emissão de PDFs estão liberadas; alterações e gravações estão desabilitadas.
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
