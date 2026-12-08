"use client";

import { useState } from "react";
import type { SectionImage } from "../shared/activityTypes";
import { FigureRequest } from "./FigureRequest";
import { ImageQuestions, type ProposedQuestion } from "./ImageQuestions";

const MAX_PER_SECTION = 3;
type Props = {
  activityId: string; sectionIndex: number; images: SectionImage[]; onChange: (update: (images: SectionImage[]) => SectionImage[]) => void;
  onQuestion: (question: ProposedQuestion, imageId: string) => void;
};

/** Imágenes de un problema o pregunta: se suben aquí y quedan en la actividad al pulsar «Guardar cambios». */
export function SectionImages({ activityId, sectionIndex, images, onChange, onQuestion }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("file", file);
    const response = await fetch(`/api/activities/${activityId}/images`, { method: "POST", body: form }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (response?.ok) {
      onChange((current) => current.some((image) => image.id === body.id) ? current : [...current, { id: body.id, descripcion: "", tamano: "mediana" }]);
    } else setError(typeof body?.error === "string" ? body.error : "No se pudo subir la imagen.");
    setBusy(false);
  }

  const patch = (id: string, changes: Partial<SectionImage>) =>
    onChange((current) => current.map((image) => image.id === id ? { ...image, ...changes } : image));

  return <div className="section-images">
    {images.map((image, at) => <div className="image-row" key={image.id}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por la API con sesión */}
      <img src={`/api/activities/${activityId}/images/${image.id}`} alt={image.descripcion || `Imagen ${at + 1}`} />
      <div>
        <label className="field">Descripción de la imagen (obligatoria, para accesibilidad)
          <input value={image.descripcion} maxLength={200} onChange={(event) => patch(image.id, { descripcion: event.target.value })} />
        </label>
        <div className="field-grid">
          <label className="field">Leyenda (opcional, se ve bajo la imagen)
            <input value={image.leyenda ?? ""} maxLength={200} onChange={(event) => patch(image.id, { leyenda: event.target.value })} />
          </label>
          <label className="field">Tamaño en el documento
            <select value={image.tamano} onChange={(event) => patch(image.id, { tamano: event.target.value as SectionImage["tamano"] })}>
              <option value="pequena">Pequeña</option><option value="mediana">Mediana</option><option value="completa">Ancho completo</option>
            </select>
          </label>
        </div>
        <button type="button" className="button secondary" onClick={() => onChange((current) => current.filter((item) => item.id !== image.id))}>Quitar imagen</button>
        <ImageQuestions activityId={activityId} sectionIndex={sectionIndex} imageId={image.id} onAdd={(question) => onQuestion(question, image.id)} />
      </div>
    </div>)}
    {images.length < MAX_PER_SECTION && <label className="field">{busy ? "Subiendo imagen…" : "Agregar imagen"}
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) upload(file); }} />
      <small>PNG, JPG o WebP de hasta 8 MB. No subas fotos de personas ni material sin permiso de uso.</small>
    </label>}
    {error && <p className="notice error" role="alert">{error}</p>}
    {images.length < MAX_PER_SECTION && <FigureRequest activityId={activityId} sectionIndex={sectionIndex}
      onCreated={(created) => onChange((current) => current.some((image) => image.id === created.id) ? current : [...current, created])} />}
  </div>;
}
