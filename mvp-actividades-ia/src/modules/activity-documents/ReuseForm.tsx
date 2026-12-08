"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ReuseOptions } from "../shared/activityTypes";
import { postActivity } from "./postActivity";

type Mode = "" | "copia" | "version";

const contentIndexFor = (contents: string[], previous: string) => {
  const found = contents.findIndex((item) => item.trim().slice(0, 60) === previous.trim().slice(0, 60));
  return found < 0 ? "" : String(found);
};

export function ReuseForm({ options }: { options: ReuseOptions }) {
  const { source, courses, modalities, limits } = options;
  const router = useRouter();
  const own = courses.find((course) => course.id === source.courseId);
  const [mode, setMode] = useState<Mode>("");
  const [courseId, setCourseId] = useState(source.courseId);
  const [content, setContent] = useState(contentIndexFor(own?.contents ?? [], source.contenido));
  const [modality, setModality] = useState(source.modalidad);
  const [duration, setDuration] = useState(String(source.duracionMinutos ?? ""));
  const [dueDate, setDueDate] = useState("");
  const [changes, setChanges] = useState("");
  const [keepImages, setKeepImages] = useState(true);
  const [keepSections, setKeepSections] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const contents = courses.find((course) => course.id === courseId)?.contents ?? [];

  function changeCourse(id: string) {
    setCourseId(id);
    setContent(contentIndexFor(courses.find((course) => course.id === id)?.contents ?? [], source.contenido));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!mode) return setError("Elige si quieres copiarla o crear una versión nueva.");
    setBusy(true);
    setError("");
    const version = mode === "version";
    const result = await postActivity<{ id: string; courseId: string }>(source.id, "reuse", {
      mode, courseId, contentIndex: Number(content), keepImages,
      dueDate: source.pideFechaEntrega ? dueDate : null,
      ...(version ? { modality, changes, keepSections, durationMinutes: source.pideDuracion ? Number(duration) : null } : {}),
    });
    if ("error" in result) {
      setBusy(false);
      return setError(result.error);
    }
    router.push(`/courses/${result.data.courseId}/activities/${result.data.id}`);
    router.refresh();
  }

  return <form className="activity-card" onSubmit={submit}>
    <fieldset className="type-options">
      {([["copia", "Copiar tal cual", "Sin IA ni costo. Copia el contenido y la rúbrica para que los edites a mano."],
        ["version", "Crear una versión nueva con IA", "Misma estructura y dificultad con casos y datos nuevos, más los cambios que pidas. Informa qué cambió."]] as const)
        .map(([value, title, help]) => <label key={value} className={`type-option${mode === value ? " selected" : ""}`}>
          <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} />
          <span><strong>{title}</strong><small>{help}</small></span>
        </label>)}
    </fieldset>

    {mode && <>
      <div className="field-grid">
        <label className="field">Curso de destino
          <select value={courseId} onChange={(event) => changeCourse(event.target.value)}>
            {courses.map((course) => <option key={course.id} value={course.id}>{[course.code, course.name].filter(Boolean).join(" · ")}</option>)}
          </select></label>
        <label className="field">Contenido del curso
          <select required value={content} onChange={(event) => setContent(event.target.value)}>
            <option value="">Selecciona un contenido</option>
            {contents.map((item, index) => <option key={index} value={index}>{item.slice(0, 120)}</option>)}
          </select></label>
        {source.pideFechaEntrega && <label className="field">Nueva fecha límite
          <input type="datetime-local" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>}
        {mode === "version" && <label className="field">Modalidad
          <select value={modality} onChange={(event) => setModality(event.target.value)}>
            {modalities.map((item) => <option key={item}>{item}</option>)}
          </select></label>}
        {mode === "version" && source.pideDuracion && <label className="field">Duración (minutos)
          <input type="number" required min={limits.durationMin} max={limits.durationMax} value={duration} onChange={(event) => setDuration(event.target.value)} /></label>}
      </div>
      {mode === "version" && <fieldset className="discounts">
        <legend>Mantener exactamente igual</legend>
        <small>Lo que marques se copia sin cambios. El resto se renueva.</small>
        {source.secciones.map((title, index) => <label key={index} className="switch-row">
          <input type="checkbox" checked={keepSections.includes(index)}
            onChange={(event) => setKeepSections(event.target.checked ? [...keepSections, index] : keepSections.filter((item) => item !== index))} />
          <span>{index + 1}. {title}</span>
        </label>)}
      </fieldset>}
      {mode === "version" && <label className="field">¿Qué debe cambiar?
        <small>Opcional. Si lo dejas vacío, cambian casos y datos y se mantiene lo demás.</small>
        <textarea maxLength={limits.changesMax} value={changes} onChange={(event) => setChanges(event.target.value)}
          placeholder="Ej.: En la pregunta 2 usa un caso de salud. Agrega una pregunta sobre Kanban." /></label>}
      {source.imagenes > 0 && <label className="switch-row">
        <input type="checkbox" checked={keepImages} onChange={(event) => setKeepImages(event.target.checked)} />
        <span>Conservar las imágenes ({source.imagenes})<small>Se copian tal cual; revisa que sigan correspondiendo.</small></span>
      </label>}
    </>}

    {error && <p className="notice error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy || !mode}>
      {busy ? (mode === "version" ? "Creando la versión nueva… puede tardar un par de minutos" : "Copiando…") : mode === "version" ? "Crear versión nueva" : "Copiar actividad"}
    </button>
  </form>;
}
