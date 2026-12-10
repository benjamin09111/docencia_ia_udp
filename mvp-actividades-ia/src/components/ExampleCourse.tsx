"use client";

import { useRef } from "react";
import { BookOpen, X } from "lucide-react";
import { exampleCourse } from "../constants/exampleCourse";

export function ExampleCourse() {
  const dialog = useRef<HTMLDialogElement>(null);

  return <>
    <button type="button" className="button secondary template-link" onClick={() => dialog.current?.showModal()}>
      <BookOpen aria-hidden="true" /> Ver curso de ejemplo
    </button>
    <dialog ref={dialog} className="example-course-dialog" aria-labelledby="example-course-title">
      <header className="example-course-header">
        <div><h2 id="example-course-title">{exampleCourse.title}</h2><p>Programa ficticio de ejemplo</p></div>
        <button type="button" className="example-course-close" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
      </header>
      <div className="example-course-content">
        <p>Este ejemplo muestra el tipo de contenido que puede incluir un programa de curso. No se agrega a tus cursos.</p>
        <h3>Descripción</h3><p>{exampleCourse.description}</p>
        <h3>Resultados de aprendizaje</h3>
        <ul>{exampleCourse.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
        <h3>Unidades temáticas</h3>
        <ol>{exampleCourse.units.map((unit) => <li key={unit.title}><strong>{unit.title}:</strong> {unit.content}</li>)}</ol>
        <h3>Metodología</h3><p>{exampleCourse.methodology}</p>
        <h3>Evaluación</h3><p>{exampleCourse.assessment}</p>
      </div>
      <footer className="example-course-footer"><button type="button" className="button secondary" onClick={() => dialog.current?.close()}>Cerrar</button></footer>
    </dialog>
  </>;
}
