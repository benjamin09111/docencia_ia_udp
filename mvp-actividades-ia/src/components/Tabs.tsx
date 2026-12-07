import Link from "next/link";

export type TabItem = { label: string; href: string; active: boolean };

export function Tabs({ items }: { items: TabItem[] }) {
  return <nav className="page-tabs" aria-label="Secciones del curso">
    {items.map((item) => <Link key={item.href} className={`page-tab${item.active ? " active" : ""}`}
      href={item.href} aria-current={item.active ? "page" : undefined}>{item.label}</Link>)}
  </nav>;
}
