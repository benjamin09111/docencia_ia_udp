"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { CanvasButton } from "@/components/canvas/CanvasButton";
import type { BloqueHorario } from "@/types/cronograma";

const DIAS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const nuevoBloque = (): BloqueHorario => ({ tipo: "catedra", dia: 1, inicio: "08:30", fin: "10:00", sala: "" });

export function AdminCatedraScheduleEditor({ sectionCode }: { sectionCode: string }) {
  const [bloques, setBloques] = useState<BloqueHorario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    let activo = true;
    fetch(`/api/cronograma/horarios/${encodeURIComponent(sectionCode)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo cargar el horario.");
        if (activo) setBloques(data.bloques);
      })
      .catch((error: unknown) => activo && setMensaje(error instanceof Error ? error.message : "Error al cargar."))
      .finally(() => activo && setCargando(false));
    return () => { activo = false; };
  }, [sectionCode]);

  const cambiar = (indice: number, cambios: Partial<BloqueHorario>) => {
    setBloques((actuales) => actuales.map((b, i) => i === indice ? { ...b, ...cambios } : b));
  };

  const guardar = async () => {
    setGuardando(true);
    setMensaje("");
    try {
      const res = await fetch(`/api/cronograma/horarios/${encodeURIComponent(sectionCode)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bloques }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar el horario.");
      setMensaje("Horario de cátedra guardado.");
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo guardar el horario.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="bg-white border border-[#E0E3E6] rounded-[4px] p-4 space-y-3">
      <header>
        <h3 className="text-sm font-bold text-[#2D3B45]">Horario de cátedra</h3>
        <p className="text-xs text-[#6B7780]">Bloques usados para generar el cronograma. No modifica el horario de asistencia.</p>
      </header>
      {cargando ? <p className="text-xs text-[#6B7780]">Cargando bloques…</p> : bloques.map((bloque, indice) => (
        <div key={indice} className="grid grid-cols-2 md:grid-cols-[1.2fr_1fr_1fr_1.2fr_auto] gap-2 items-end border-t border-[#E0E3E6] pt-3">
          <label className="text-[11px] text-[#2D3B45]">Día
            <select value={bloque.dia} onChange={(e) => cambiar(indice, { dia: Number(e.target.value) as BloqueHorario["dia"] })} className="mt-1 w-full border border-[#C7CDD1] rounded p-1.5 bg-white">
              {DIAS.slice(1).map((dia, i) => <option key={dia} value={i + 1}>{dia}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-[#2D3B45]">Inicio<input type="time" value={bloque.inicio} onChange={(e) => cambiar(indice, { inicio: e.target.value })} className="mt-1 w-full border border-[#C7CDD1] rounded p-1.5" /></label>
          <label className="text-[11px] text-[#2D3B45]">Fin<input type="time" value={bloque.fin} onChange={(e) => cambiar(indice, { fin: e.target.value })} className="mt-1 w-full border border-[#C7CDD1] rounded p-1.5" /></label>
          <label className="text-[11px] text-[#2D3B45]">Sala<input value={bloque.sala ?? ""} onChange={(e) => cambiar(indice, { sala: e.target.value })} className="mt-1 w-full border border-[#C7CDD1] rounded p-1.5" /></label>
          <button type="button" aria-label="Quitar bloque" onClick={() => setBloques((actuales) => actuales.filter((_, i) => i !== indice))} className="p-2 text-[#6B7780] hover:text-[#B71C1C]"><Trash2 size={15} /></button>
        </div>
      ))}
      <div className="flex flex-wrap justify-between gap-2">
        <CanvasButton variant="secondary" size="sm" icon={<Plus size={14} />} disabled={bloques.length >= 14 || cargando} onClick={() => setBloques((actuales) => [...actuales, nuevoBloque()])}>Agregar bloque</CanvasButton>
        <CanvasButton variant="primary-udp" size="sm" icon={<Save size={14} />} disabled={guardando || cargando} onClick={guardar}>{guardando ? "Guardando…" : "Guardar horario"}</CanvasButton>
      </div>
      {mensaje && <p role="status" className="text-xs text-[#2D3B45]">{mensaje}</p>}
    </section>
  );
}
