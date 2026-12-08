"use client";

import { useState } from "react";

type Props = { activityId: string; logo?: { id: string }; onChange: (logo?: { id: string }) => void };

/** Logo del encabezado en PDF y Word. Por defecto el de la UDP; el cambio queda al pulsar «Guardar cambios». */
export function LogoField({ activityId, logo, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("file", file);
    const response = await fetch(`/api/activities/${activityId}/images`, { method: "POST", body: form }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (response?.ok) onChange({ id: body.id });
    else setError(typeof body?.error === "string" ? body.error : "No se pudo subir el logo.");
    setBusy(false);
  }

  return <fieldset className="discounts">
    <legend>Logo de PDF y Word</legend>
    {logo ? <div className="image-row">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por la API con sesión */}
      <img src={`/api/activities/${activityId}/images/${logo.id}`} alt="Logo elegido" />
      <div>
        <p className="section-note">Se usará tu logo.</p>
        <button type="button" className="button secondary" onClick={() => onChange(undefined)}>Volver al logo de la UDP</button>
      </div>
    </div> : <p className="section-note">Se usa el logo de la UDP (por defecto).</p>}
    <label className="field">{busy ? "Subiendo logo…" : "Usar otro logo"}
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) upload(file); }} />
      <small>PNG, JPG o WebP. Los fondos transparentes quedan blancos. El texto «Facultad de Ingeniería y Ciencias» se mantiene.</small>
    </label>
    {error && <p className="notice error" role="alert">{error}</p>}
  </fieldset>;
}
