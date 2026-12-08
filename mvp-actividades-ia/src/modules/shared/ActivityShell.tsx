import Link from "next/link";
import type { ReactNode } from "react";
import "./activities.css";

type Crumb = { label: string; href?: string };

export function ActivityShell({ crumbs, children }: { crumbs: Crumb[]; children: ReactNode }) {
  return <main className="activity-page">
    <header className="topbar"><div className="brand"><span className="brand-mark">A</span><span>Aula</span></div><nav className="activity-actions"><Link className="text-button" href="/my-agent">Mi agente</Link><Link className="text-button" href="/settings">Configuración</Link><Link className="text-button" href="/courses">Mis cursos</Link></nav></header>
    <section className="activity-content">
      <div className="breadcrumbs">{crumbs.map((crumb, index) => <span key={`${crumb.label}-${index}`}>
        {index > 0 && <span>›</span>}{crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label}
      </span>)}</div>
      {children}
    </section>
  </main>;
}
