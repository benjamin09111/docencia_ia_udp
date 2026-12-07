"use client";

import type { Discount } from "../shared/activityTypes";

type Props = {
  enabled: boolean; onEnabledChange: (enabled: boolean) => void;
  value: Discount[]; onChange: (value: Discount[]) => void; max: number;
};

/** Switch de descuentos: el docente puede orientar a la IA o dejar que los proponga. */
export function DiscountsEditor({ enabled, onEnabledChange, value, onChange, max }: Props) {
  const edit = (index: number, text: string) => onChange(value.map((item, position) =>
    position === index ? { situacion: text, cambio: "" } : item));

  return <fieldset className="discounts">
    <label className="switch-row"><input type="checkbox" checked={enabled} onChange={(event) => onEnabledChange(event.target.checked)} />
      <span><strong>Agregar descuentos y condiciones</strong><small>Si no escribes filas, la IA propondrá las más adecuadas usando las referencias institucionales.</small></span>
    </label>
    {enabled && <><small>Opcional. Puedes agregar hasta {max} indicaciones; cada fila usa un solo texto.</small>
      {value.map((item, index) => <div className="discount-row" key={index}>
        <input aria-label={`Descuento o condición ${index + 1}`} placeholder="Ej.: atrasos, copia, uso de IA o no entrega" maxLength={240}
          value={item.situacion || item.cambio} onChange={(event) => edit(index, event.target.value)} />
        <button type="button" className="button secondary" onClick={() => onChange(value.filter((_, position) => position !== index))}
          aria-label={`Quitar fila ${index + 1}`}>Quitar</button>
      </div>)}
      <button type="button" className="button secondary" disabled={value.length >= max}
        onClick={() => onChange([...value, { situacion: "", cambio: "" }])}>+ Agregar fila</button>
    </>}
  </fieldset>;
}
