import type { ReactNode } from "react";

type Props = { children: ReactNode; required?: boolean };

/** Título estándar de campos del wizard: el asterisco rojo indica obligatoriedad. */
export function WizardLabel({ children, required = false }: Props) {
  return <span className="wizard-label">{children}{required && <span className="required-mark" aria-label="obligatorio"> *</span>}</span>;
}
