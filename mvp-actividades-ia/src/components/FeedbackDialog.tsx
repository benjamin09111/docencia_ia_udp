"use client";

import { useRef } from "react";
import { MessageSquare, X } from "lucide-react";

export function FeedbackDialog() {
  const dialog = useRef<HTMLDialogElement>(null);

  return <>
    <button type="button" className="feedback-trigger" onClick={() => dialog.current?.showModal()}>
      <MessageSquare aria-hidden="true" /> <span>Entregar feedback</span>
    </button>
    <dialog ref={dialog} className="example-course-dialog feedback-dialog" aria-labelledby="feedback-title">
      <header className="example-course-header">
        <div><h2 id="feedback-title">Entregar feedback</h2><p>Comparte tus ideas y sugerencias.</p></div>
        <button type="button" className="example-course-close" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
      </header>
      <div className="example-course-content">
        <label htmlFor="feedback-text">Tu feedback</label>
        <textarea id="feedback-text" rows={5} placeholder="Escribe aquí tus comentarios…" />
        <p className="feedback-notice">El envío de feedback aún no está disponible. Tu mensaje no se guardará ni enviará.</p>
      </div>
      <footer className="example-course-footer feedback-footer">
        <button type="button" className="button secondary" onClick={() => dialog.current?.close()}>Cerrar</button>
        <button type="button" className="button primary" disabled>Enviar feedback</button>
      </footer>
    </dialog>
  </>;
}
