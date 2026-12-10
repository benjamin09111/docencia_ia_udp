"use client";

import { ChangeEvent, useRef, useState } from "react";
import { Button } from "./Button";
import { Plus } from "lucide-react";

export function UploadCourse() {
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setMessage("");
    if (selected) await uploadCourse(selected);
  }

  async function uploadCourse(selected: File) {
    setIsLoading(true);
    setMessage("");
    const form = new FormData();
    form.set("file", selected);
    const response = await fetch("/api/courses", { method: "POST", body: form });
    setIsLoading(false);
    if (!response.ok) return setMessage("No fue posible crear el curso. Intenta con otro archivo.");
    window.location.reload();
  }

  return <div className="course-upload-actions">
    <input ref={fileInput} className="hidden-file-input" type="file" accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx" onChange={selectFile} />
    <Button className="create-course-button" onClick={() => fileInput.current?.click()} disabled={isLoading}><Plus aria-hidden="true" />{isLoading ? "Creando curso…" : "Crear curso"}</Button>
    {message && <p className="form-error" role="status">{message}</p>}
    {isLoading && <div className="course-loading" role="status"><div className="loading-track"><span /></div><span>Extrayendo y guardando la información del curso…</span></div>}
  </div>;
}
