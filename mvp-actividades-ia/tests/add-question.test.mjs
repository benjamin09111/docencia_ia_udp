// Agregar una pregunta propuesta por la IA no debe descuadrar los puntos de una prueba. Uso: npm run test:ui
import assert from "node:assert/strict";
import { test } from "node:test";
import { addQuestion, citeFigure, figureCaption } from "../src/modules/activity-documents/addQuestion.ts";

const question = { enunciado: "Según la figura, ¿qué ocurre primero?", respuestaEsperada: "El paso uno." };
const total = (section) => Math.round(section.partes.reduce((sum, part) => sum + part.puntos, 0) * 100) / 100;

test("en una prueba la parte nueva toma puntos de la última y el total se mantiene", () => {
  for (const points of [10, 7.5, 3, 0.2, 1.25]) {
    const section = { titulo: "P", contenido: "Enunciado", pauta: "Solución", partes: [{ texto: "a", puntos: 4 }, { texto: "b", puntos: points }] };
    const result = addQuestion(section, question, true);
    assert.equal(result.partes.length, 3);
    assert.equal(total(result), total(section), `con ${points} puntos`);
    assert.ok(result.partes.every((part) => part.puntos >= 0.1));
    assert.match(result.pauta, /Parte 3: El paso uno/);
  }
});

test("sin espacio para otra parte, la pregunta va al enunciado", () => {
  const partes = Array.from({ length: 6 }, () => ({ texto: "x", puntos: 1 }));
  const result = addQuestion({ titulo: "P", contenido: "Enunciado", partes }, question, true);
  assert.equal(result.partes.length, 6);
  assert.match(result.contenido, /qué ocurre primero/);
});

test("las figuras se numeran y la pregunta cita la correcta", () => {
  assert.equal(figureCaption(2, "Figura 1. Flujo"), "Figura 2. Flujo");
  assert.equal(figureCaption(3), "Figura 3");
  assert.equal(citeFigure(question, 2).enunciado, "Según la Figura 2, ¿qué ocurre primero?");
  assert.equal(citeFigure({ ...question, enunciado: "Mire la figura 1." }, 2).enunciado, "Mire la figura 1.");
});

test("fuera de las pruebas va a las especificaciones", () => {
  const result = addQuestion({ titulo: "P", contenido: "Enunciado" }, question, false);
  assert.deepEqual(result.especificaciones, [question.enunciado]);
});
