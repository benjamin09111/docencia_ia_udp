import { FileText, Upload } from "lucide-react";
import "./bibliography.css";

type DocumentPanelProps = {
  title: string;
  description: string;
  emptyMessage: string;
};

export function BibliographyPanel({ title, description, emptyMessage }: DocumentPanelProps) {
  return <section className="bibliography-panel" aria-labelledby="document-panel-title">
    <div className="bibliography-heading">
      <div>
        <h2 id="document-panel-title">{title}</h2>
        <p>{description}</p>
      </div>
      <button type="button" className="button bibliography-upload" disabled>
        <Upload aria-hidden="true" /> Subir PDF
      </button>
    </div>
    <p className="bibliography-notice">La carga de archivos estará disponible próximamente.</p>
    <div className="bibliography-table-scroll">
      <table>
        <thead><tr><th scope="col">Archivo</th><th scope="col">Fecha de carga</th><th scope="col">Acciones</th></tr></thead>
        <tbody><tr><td colSpan={3} className="bibliography-empty"><FileText aria-hidden="true" /> {emptyMessage}</td></tr></tbody>
      </table>
    </div>
  </section>;
}
