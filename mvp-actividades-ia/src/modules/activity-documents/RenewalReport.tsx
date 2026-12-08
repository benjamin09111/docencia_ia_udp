import type { Renewal } from "../shared/activityTypes";

/** Informe de una versión creada a partir de otra actividad. Solo en pantalla, para el docente. */
export function RenewalReport({ renewal }: { renewal: Renewal }) {
  const report = renewal.informe;
  const blocks = report ? [["Qué cambió", report.cambios], ["Qué se mantiene", report.seMantiene], ["Revisa antes de usarla", report.pendientes]] as const : [];
  return <section className="feedback-card activity-card">
    <h2>Versión nueva de «{renewal.origen}»</h2>
    {renewal.indicaciones && <p className="section-note">Pediste: {renewal.indicaciones}</p>}
    {!report && <p>No se pudo generar el informe de cambios. Compara las dos actividades antes de usarla.</p>}
    {blocks.filter(([, items]) => items.length > 0).map(([title, items]) => <div key={title}>
      <h3>{title}</h3>
      <ul className="detail-list">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
    </div>)}
  </section>;
}
