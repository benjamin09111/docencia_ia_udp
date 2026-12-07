import type { ActivityRubric, RubricCriterion } from "../shared/activityTypes";

const format = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");

/** Criterios en filas contiguas por grupo, con su subtotal (igual que el PDF). */
function groupsOf(criteria: RubricCriterion[]) {
  const groups: { name?: string; items: { criterion: RubricCriterion; position: number }[] }[] = [];
  criteria.forEach((criterion, index) => {
    if (!groups.length || groups[groups.length - 1].name !== criterion.grupo) groups.push({ name: criterion.grupo, items: [] });
    groups[groups.length - 1].items.push({ criterion, position: index + 1 });
  });
  return groups;
}

/** Rúbrica (solo actividades que se califican): misma estructura que el PDF de rúbrica. */
export function RubricSection({ rubric, number }: { rubric: ActivityRubric; number: number }) {
  const decimas = rubric.escala === "decimas";
  const columns = rubric.niveles.length + 2;
  return <section className="activity-card">
    <span className="eyebrow">{number} · RÚBRICA</span>
    <div className="rubric-summary">
      <span>{decimas ? "Máximo de décimas" : "Puntaje total"}: <strong>{format(rubric.puntajeTotal)}</strong></span>
      {!decimas && rubric.exigencia !== null && <>
        <span>Exigencia: <strong>{rubric.exigencia}%</strong></span>
        <span>Puntaje de aprobación: <strong>{format(rubric.puntajeAprobacion ?? 0)}</strong></span></>}
      {decimas && <span>Se suman a la nota final</span>}
    </div>
    <table className="rubric-table">
      <thead><tr><th>Criterio</th><th>Pts.</th>{rubric.niveles.map((level) => <th key={level.id}>{level.nombre} ({format(level.porcentaje)} %)</th>)}</tr></thead>
      <tbody>{groupsOf(rubric.criterios).map((group, at) => <GroupRows key={at} rubric={rubric} group={group} columns={columns} />)}
        <tr className="group-row"><td>Total</td><td>{format(rubric.puntajeTotal)}</td><td colSpan={columns - 2} /></tr></tbody>
    </table>
    {rubric.descuentos && rubric.descuentos.length > 0 && <>
      <h2>Descuentos y condiciones</h2>
      <table className="rubric-table"><thead><tr><th>Situación</th>{rubric.descuentos.some((item) => item.cambio) && <th>Cambios en la nota</th>}</tr></thead>
        <tbody>{rubric.descuentos.map((item, index) => <tr key={index}><td>{item.situacion}</td>{rubric.descuentos?.some((row) => row.cambio) && <td>{item.cambio}</td>}</tr>)}</tbody></table></>}
  </section>;
}

function GroupRows({ rubric, group, columns }: { rubric: ActivityRubric; group: ReturnType<typeof groupsOf>[number]; columns: number }) {
  return <>
    {group.items.map(({ criterion, position }) => <tr key={criterion.id}>
      <td className="criterion-cell"><strong>{position}. {criterion.nombre}</strong>
        {criterion.descripcion && <p className="criterion-description">{criterion.descripcion}</p>}</td>
      <td>{format(criterion.puntaje)}</td>
      {rubric.niveles.map((level) => <td key={level.id}>({format(criterion.puntaje * level.porcentaje / 100)}) {criterion.descriptores[level.id]}</td>)}
    </tr>)}
    {group.name && <tr className="group-row"><td>Subtotal {group.name.toLowerCase()}</td>
      <td>{format(group.items.reduce((sum, { criterion }) => sum + criterion.puntaje, 0))}</td><td colSpan={columns - 2} /></tr>}
  </>;
}
