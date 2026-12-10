import assert from "node:assert/strict";
import test from "node:test";
import { allocate, evenWeights, questionWeightsFor, weightsError, weightsFromSections } from "../src/modules/activity-creation/weightMath.ts";

// Mismos casos que agents/tests/test_params.py: el servidor y la pantalla deben calcular igual.
test("los puntos salen del peso y siempre suman el total", () => {
  assert.deepEqual(allocate([34, 33, 33], 60, 0.5), [20.5, 20, 19.5]);
  assert.deepEqual(allocate([60, 30, 10], 60, 0.5), [36, 18, 6]);
  for (const weights of [[1, 99], [20, 20, 20, 20, 20], [7, 13, 80]]) {
    const points = allocate(weights, 60, 0.5);
    assert.equal(points.reduce((a, b) => a + b, 0), 60);
    assert.ok(points.every((value) => value >= 0.5));
  }
});

test("pesos parejos y filas extra", () => {
  assert.deepEqual(evenWeights(3), [34, 33, 33]);
  assert.deepEqual(questionWeightsFor(2, [{ nombre: "Redacción", peso: 10 }]), { questionWeights: [45, 45], extraCriteria: [{ nombre: "Redacción", peso: 10 }] });
  assert.deepEqual(questionWeightsFor(2, [{ nombre: "Redacción", peso: 99 }]).extraCriteria, []);
  assert.deepEqual(weightsFromSections([{ titulo: "a", contenido: "x", partes: [{ texto: "p", puntos: 20 }] }, { titulo: "b", contenido: "y", partes: [{ texto: "p", puntos: 10 }] }]), [67, 33]);
});

test("validación de pesos", () => {
  assert.equal(weightsError([50, 50], []), "");
  assert.match(weightsError([50, 40], []), /suman 90/);
  assert.match(weightsError([50, 40], [{ nombre: "", peso: 10 }]), /nombre/);
  assert.match(weightsError([100, 0], []), /entre 1/);
  assert.match(weightsError([45, 45], [{ nombre: "A1", peso: 5 }, { nombre: "a1", peso: 5 }]), /repetir/);
});
