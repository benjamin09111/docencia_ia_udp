"use client";

import type { Discount } from "../shared/activityTypes";

type Props = { value: Discount[]; onChange: (value: Discount[]) => void; max: number; suggested: Discount[] };

/** Descuentos y condiciones que se imprimen al final de la rúbrica (los escribe el docente; ningún agente los inventa). */
export function DiscountsEditor({ value, onChange, max, suggested }: Props) {
  const edit = (index: number, patch: Partial<Discount>) => onChange(value.map((item, position) => position === index ? { ...item, ...patch } : item));
  const pending = suggested.filter((item) => !value.some((current) => current.situacion === item.situacion));

  return <fieldset className="discounts">
    <legend className="field">Descuentos y condiciones (opcional)</legend>
    <small>Aparecen al final de la rúbrica, por ejemplo atrasos, copia o uso de IA. (máx. {max})</small>
    {value.map((item, index) => <div className="discount-row" key={index}>
      <input aria-label={`Situación ${index + 1}`} placeholder="Situación" maxLength={140} value={item.situacion}
        onChange={(event) => edit(index, { situacion: event.target.value })} />
      <input aria-label={`Cambio en la nota ${index + 1}`} placeholder="Cambio en la nota" maxLength={240} value={item.cambio}
        onChange={(event) => edit(index, { cambio: event.target.value })} />
      <button type="button" className="button secondary" onClick={() => onChange(value.filter((_, position) => position !== index))}
        aria-label={`Quitar fila ${index + 1}`}>Quitar</button>
    </div>)}
    <div className="discount-actions">
      <button type="button" className="button secondary" disabled={value.length >= max}
        onClick={() => onChange([...value, { situacion: "", cambio: "" }])}>+ Agregar fila</button>
      {pending.length > 0 && <button type="button" className="button secondary" disabled={value.length + pending.length > max}
        onClick={() => onChange([...value, ...pending])}>Agregar los habituales de la facultad</button>}
    </div>
  </fieldset>;
}
