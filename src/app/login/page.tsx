"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Falha na autenticação.");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Não foi possível conectar ao servidor.");
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background:
          "radial-gradient(circle at 18% 15%, rgba(37, 99, 235, 0.22), transparent 42%), radial-gradient(circle at 82% 85%, rgba(5, 150, 105, 0.16), transparent 45%), #051021",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "440px",
          background: "#ffffff",
          borderRadius: "20px",
          padding: "34px 32px",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.45)",
          border: "1px solid rgba(148, 163, 184, 0.25)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <img
            src="/brasao-camara.png"
            alt="Brasão da Câmara Municipal de Itapoá"
            style={{ width: "68px", height: "68px", objectFit: "contain", marginBottom: "10px" }}
          />
          <div
            style={{
              fontSize: "0.74rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "#2563eb",
            }}
          >
            Câmara Municipal de Itapoá • SC
          </div>
          <h1
            style={{
              fontSize: "1.42rem",
              fontWeight: 800,
              color: "#0f172a",
              marginTop: "4px",
            }}
          >
            Recursos Humanos &amp; Folha
          </h1>
          <p style={{ fontSize: "0.86rem", color: "#64748b", marginTop: "4px" }}>
            Gestão de Folha Mensal, Padrões de Carreira e Encargos
          </p>
        </div>

        {errorMsg && (
          <div className="alert-banner alert-rose" role="alert" style={{ marginBottom: "16px" }}>
            <span>
              <span role="img" aria-label="Erro">
                ❌
              </span>{" "}
              {errorMsg}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="field">
            <label htmlFor="rh-username">Usuário de Acesso</label>
            <input
              id="rh-username"
              name="username"
              type="text"
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="next"
              required
              aria-invalid="false"
              placeholder="Ex: admin"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <div className="field-error">
              <span role="img" aria-label="Erro">
                ❌
              </span>{" "}
              Informe seu usuário de acesso.
            </div>
          </div>

          <div className="field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label htmlFor="rh-password">Senha</label>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#2563eb",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {showPassword ? "Ocultar senha" : "Mostrar senha"}
              </button>
            </div>
            <input
              id="rh-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              enterKeyHint="done"
              required
              aria-invalid="false"
              placeholder="Digite sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="field-error">
              <span role="img" aria-label="Erro">
                ❌
              </span>{" "}
              Informe sua senha.
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ width: "100%", padding: "12px", fontSize: "0.95rem", marginTop: "4px" }}
          >
            {loading ? "Autenticando..." : "Entrar no Sistema"}
          </button>
        </form>

        <div
          style={{
            marginTop: "22px",
            paddingTop: "14px",
            borderTop: "1px solid #e2e8f0",
            textAlign: "center",
            fontSize: "0.76rem",
            color: "#64748b",
          }}
        >
          Acesso restrito ao Setor de Recursos Humanos e Tecnologia da Informação •{" "}
          <a
            href="https://sistemas.camaraitapoa.sc.gov.br"
            style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none" }}
          >
            Central de Sistemas
          </a>
        </div>
      </section>
    </main>
  );
}
