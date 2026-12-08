import type { RubricScale, StudentHandout } from "../shared/activityTypes";
import { figureCaption } from "./addQuestion";
import { RichText } from "./RichText";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-12-12T23:59" → "12 de diciembre de 2026, 23:59 hrs." (igual que el PDF, sin depender de la zona horaria). */
export function dueDateLabel(value: string) {
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  return `${day} de ${MONTHS[month - 1]} de ${year}, ${time} hrs.`;
}

const number = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");
const unit = (value: number, scale: RubricScale) => scale === "decimas" ? "décimas" : value === 1 ? "punto" : "puntos";

type Props = { activityId: string; handout: StudentHandout; objective: string; number: number; dueDate?: string | null; exam: boolean; scale: RubricScale };

/** Entregable del estudiante: la misma estructura que el PDF (problemas, especificaciones, ejemplos, partes con puntaje). */
export function StudentHandoutSection({ activityId, handout, objective, number: position, dueDate, exam, scale }: Props) {
  const figures = handout.secciones.flatMap((section) => section.imagenes ?? []).map((image) => image.id);
  const conditions = [handout.entrega, ...(handout.consideraciones ?? []), ...(dueDate ? [`Fecha de entrega: ${dueDateLabel(dueDate)}`] : [])];
  return <section className="activity-card">
    <span className="eyebrow">{position} · ENTREGABLE PARA EL ESTUDIANTE (PDF)</span>
    {exam && <p className="section-note">El PDF incluye el encabezado de la prueba (Nombre, Rut, cuadro de puntajes), las normas y el artículo del reglamento.</p>}
    <p className="prose">{handout.presentacion}</p>
    <p className="prose"><em>Objetivo: {objective}</em></p>
    {handout.secciones.map((section, index) => <div key={index}>
      <h2>{exam ? `Pregunta ${index + 1}: ${section.titulo}` : `${index + 1}.- ${section.titulo}`}</h2>
      <RichText value={section.contenido} />
      {section.imagenes?.map((image) => <figure className={`handout-image ${image.tamano}`} key={image.id}>
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por la API con sesión */}
        <img src={`/api/activities/${activityId}/images/${image.id}`} alt={image.descripcion} />
        <figcaption>{figureCaption(figures.indexOf(image.id) + 1, image.leyenda)}</figcaption>
      </figure>)}
      {section.especificaciones && <><h3>Especificaciones:</h3>
        <ul className="detail-list">{section.especificaciones.map((item, at) => <li key={at}>{item}</li>)}</ul></>}
      {section.ejemplos?.map((example, at) => <div className="example-box" key={at}>
        <strong>Ejemplo {at + 1}:</strong>
        <p>Input: {example.entrada}</p><p>Output: {example.salida}</p>
        {example.explicacion && <p>Explicación: {example.explicacion}</p>}
      </div>)}
      {section.partes && <ol className="part-list">{section.partes.map((part, at) => <li key={at}>{part.texto}
        <span className="score-tag">[{number(part.puntos)} {unit(part.puntos, scale)}]</span></li>)}</ol>}
      {section.pauta && <div className="answer-key"><strong>Pauta de corrección (solo docente, no va al PDF del estudiante)</strong>
        <RichText value={section.pauta} /></div>}
    </div>)}
    <h2>Instrucciones</h2>
    <ol className="detail-list">{handout.instrucciones.map((step, index) => <li key={index}>{step}</li>)}</ol>
    <h2>Condiciones de entrega</h2>
    <ol className="detail-list">{conditions.map((item, index) => <li key={index}>{item}</li>)}</ol>
  </section>;
}
