"use client";

import { useState } from "react";
import type { LogoOptions } from "../shared/activityTypes";

const TABS = [{ id: "platform", label: "De la plataforma" }, { id: "own", label: "Mis logos" }] as const;

export function LogoSettings({ options }: { options: LogoOptions }) {
  const [state, setState] = useState(options);
  const [tab, setTab] = useState<"platform" | "own">(options.own.some((logo) => logo.id === options.selected) ? "own" : "platform");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    const response = await fetch(url, init).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (response?.ok) setState(body as LogoOptions);
    else setError(typeof body?.error === "string" ? body.error : "No se pudo guardar el cambio.");
    setBusy(false);
  }

  const use = (logoId: string) => send("/api/logos", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ logoId }) });
  const remove = (logoId: string) => window.confirm("¿Borrar este logo?") && send(`/api/logos/${logoId}`, { method: "DELETE" });
  const upload = (file: File) => {
    const form = new FormData();
    form.set("file", file);
    return send("/api/logos", { method: "POST", body: form });
  };

  return <section className="activity-card">
    <div className="logo-tabs" role="tablist">
      {TABS.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)}>{item.label}</button>)}
    </div>
    <div className="logo-grid" role="tabpanel">
      {state[tab].map((logo) => <figure key={logo.id} className={logo.id === state.selected ? "logo-card selected" : "logo-card"}>
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por la API con sesión */}
        <img src={`/api/logos/${logo.id}`} alt={logo.nombre} />
        <figcaption>{logo.nombre}</figcaption>
        {logo.id === state.selected ? <strong>En uso</strong>
          : <button type="button" className="button secondary" disabled={busy} onClick={() => use(logo.id)}>Usar este</button>}
        {tab === "own" && <button type="button" className="button secondary danger-text" disabled={busy} onClick={() => remove(logo.id)}>Borrar</button>}
      </figure>)}
    </div>
    {tab === "own" && state.own.length === 0 && <p className="empty-copy">Aún no has subido logos.</p>}
    {tab === "own" && state.own.length < state.limit && <label className="field">{busy ? "Guardando…" : "Subir un logo"}
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) upload(file); }} />
      <small>PNG, JPG o WebP de hasta 8 MB, máximo {state.limit}. Queda en uso al subirlo. Los fondos transparentes quedan blancos.</small>
    </label>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <p className="section-note">El texto «Facultad de Ingeniería y Ciencias» del encabezado se mantiene con cualquier logo.</p>
  </section>;
}
