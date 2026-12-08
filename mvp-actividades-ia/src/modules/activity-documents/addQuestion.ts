import type { HandoutSection } from "../shared/activityTypes";
import type { ProposedQuestion } from "./ImageQuestions";

const round = (value: number) => Math.round(value * 100) / 100;

/** «Figura 2. Texto», igual que en el PDF y el Word. */
export const figureCaption = (number: number, caption?: string) => {
  const rest = (caption ?? "").replace(/^\s*figura\s*\d*\s*[.:-]?\s*/i, "");
  return rest ? `Figura ${number}. ${rest}` : `Figura ${number}`;
};

/** La IA habla de «la figura»; en el documento hay varias, así que se cita la que corresponde. */
export const citeFigure = (question: ProposedQuestion, number: number): ProposedQuestion => {
  const cite = (text: string) => number > 0 ? text.replace(/\b(la) figura\b(?! \d)/gi, `$1 Figura ${number}`) : text;
  return { enunciado: cite(question.enunciado), respuestaEsperada: cite(question.respuestaEsperada) };
};

/**
 * Inserta una pregunta propuesta en la sección. En pruebas entra como parte nueva con la mitad de los puntos de la
 * última (así el total sigue cuadrando con la rúbrica) y su respuesta va a la pauta. En el resto, a las especificaciones.
 */
export function addQuestion(section: HandoutSection, question: ProposedQuestion, exam: boolean): HandoutSection {
  const parts = section.partes ?? [];
  const last = parts[parts.length - 1];
  if (exam && last && parts.length < 6 && last.puntos >= 0.2) {
    const points = round(Math.floor(last.puntos * 5) / 10);
    const partes = [...parts.slice(0, -1), { ...last, puntos: round(last.puntos - points) }, { texto: question.enunciado, puntos: points }];
    const pauta = `${section.pauta ?? ""}\n\nParte ${partes.length}: ${question.respuestaEsperada}`.trim().slice(0, 4000);
    return { ...section, partes, pauta };
  }
  const list = section.especificaciones ?? [];
  if (!exam && list.length < 8) return { ...section, especificaciones: [...list, question.enunciado] };
  return { ...section, contenido: `${section.contenido}\n\n${question.enunciado}`.slice(0, 4000) };
}
