"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, FileUp, Plus, Save, Trash2 } from "lucide-react";
import { CanvasButton } from "@/components/canvas/CanvasButton";
import { CanvasInput } from "@/components/canvas/CanvasInput";
import type { ContenidoPrograma } from "@/types/cronograma";

export function AdminProgramaContenidosEditor({ sectionCode }: { sectionCode: string }) {
  const [contenidos, setContenidos] = useState<ContenidoPrograma[]>([]);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    fetch(`/api/cronograma/contenidos/${encodeURIComponent(sectionCode)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo cargar la lista.");
        setContenidos(data.contenidos);
      })
      .catch((error: unknown) => setMensaje(error instanceof Error ? error.message : "No se pudo cargar la lista."));
  }, [sectionCode]);

  const actualizar = (indice: number, cambios: Partial<ContenidoPrograma>) => setContenidos((actuales) =>
    actuales.map((item, i) => i === indice ? { ...item, ...cambios } : item));

  const extraer = async () => {
    if (!archivo) return setMensaje("Selecciona el PDF del programa.");
    setOcupado(true);
    try {
      const form = new FormData();
      form.set("programa", archivo);
      const res = await fetch("/api/cronograma/contenidos/extraer", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo leer el programa.");
      setContenidos(data.contenidos ?? []);
      setMensaje(data.motivo || "Borrador listo. Revísalo antes de guardar.");
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo leer el programa.");
    } finally { setOcupado(false); }
  };

  const guardar = async () => {
    setOcupado(true);
    try {
      const lista = contenidos.map((item, orden) => ({ ...item, orden: orden + 1 }));
      const res = await fetch(`/api/cronograma/contenidos/${encodeURIComponent(sectionCode)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contenidos: lista }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron guardar los contenidos.");
      setContenidos(lista);
      setMensaje("Contenidos revisados y guardados.");
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudieron guardar los contenidos.");
    } finally { setOcupado(false); }
  };

  const mover = (indice: number, direccion: -1 | 1) => setContenidos((actuales) => {
    const destino = indice + direccion;
    if (destino < 0 || destino >= actuales.length) return actuales;
    const copia = [...actuales];
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
    return copia.map((item, orden) => ({ ...item, orden: orden + 1 }));
  });

  return (
    <section className="bg-white border border-[#E0E3E6] rounded-[4px] p-4 space-y-3">
      <header><h3 className="text-sm font-bold text-[#2D3B45]">Contenidos del programa</h3><p className="text-xs text-[#6B7780]">La extracción crea un borrador; revisa y confirma la lista antes de guardarla.</p></header>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex-1 min-w-48 text-xs text-[#2D3B45]">PDF del programa<input type="file" accept="application/pdf,.pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-xs" /></label>
        <CanvasButton variant="secondary" size="sm" icon={<FileUp size={14} />} disabled={ocupado} onClick={extraer}>Extraer borrador</CanvasButton>
      </div>
      {contenidos.map((item, indice) => (
        <div key={`${item.orden}-${indice}`} className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr_100px_auto] gap-2 items-end border-t border-[#E0E3E6] pt-3">
          <CanvasInput label="Unidad" value={item.unidad} onChange={(e) => actualizar(indice, { unidad: e.target.value })} />
          <CanvasInput label="Tema" value={item.tema} onChange={(e) => actualizar(indice, { tema: e.target.value })} />
          <CanvasInput label="Sesiones" type="number" min={1} value={item.sesionesEstimadas} onChange={(e) => actualizar(indice, { sesionesEstimadas: Number(e.target.value) })} />
          <div className="flex gap-1 pb-1">
            <button type="button" title="Subir" disabled={indice === 0} onClick={() => mover(indice, -1)} className="p-1 disabled:opacity-30"><ArrowUp size={14} /></button>
            <button type="button" title="Bajar" disabled={indice === contenidos.length - 1} onClick={() => mover(indice, 1)} className="p-1 disabled:opacity-30"><ArrowDown size={14} /></button>
            <button type="button" title="Eliminar" onClick={() => setContenidos((items) => items.filter((_, i) => i !== indice))} className="p-1 text-[#B71C1C]"><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap justify-between gap-2">
        <CanvasButton variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => setContenidos((items) => [...items, { orden: items.length + 1, unidad: "", tema: "", sesionesEstimadas: 1 }])}>Agregar tema</CanvasButton>
        <CanvasButton variant="primary-udp" size="sm" icon={<Save size={14} />} disabled={ocupado} onClick={guardar}>Confirmar y guardar</CanvasButton>
      </div>
      {mensaje && <p role="status" className="text-xs text-[#2D3B45]">{mensaje}</p>}
    </section>
  );
}
