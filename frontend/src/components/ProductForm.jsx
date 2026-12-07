import { useEffect, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

const empty = {
  nombre: "", descripcion: "", categoryId: "", unidadMedida: "Kilogramos (Kg)",
  stockMinimo: "10", proveedor: "",
};
const fieldClass = "mt-2 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3.5 py-3 text-sm text-[#edf5ff] placeholder:text-[#61738d]";

export default function ProductForm({ categories, initial, onSubmit, onCancel, saving }) {
  const [form, setForm] = useState(empty);
  const [advanced, setAdvanced] = useState(false);

  useEffect(() => {
    if (initial) setForm({
      ...empty, ...initial,
      categoryId: initial.categoryId || initial.category?.id || "",
      stockMinimo: String(initial.stockMinimo ?? 0),
    });
    else setForm(empty);
  }, [initial, categories]);

  function change(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function submit(event) {
    event.preventDefault();
    onSubmit({
      nombre: form.nombre.trim(),
      categoryId: form.categoryId,
      unidadMedida: form.unidadMedida,
      stockMinimo: Number(form.stockMinimo),
      descripcion: form.descripcion || null,
      proveedor: form.proveedor || null,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-xs font-semibold text-[#d9e3f0]">
        Nombre de la materia prima
        <input className={fieldClass} name="nombre" required maxLength="120" placeholder="Ej. Pulpo entero" value={form.nombre} onChange={change} />
        <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">Escribe el nombre tal como lo identificas en bodega.</span>
      </label>

      <label className="block text-xs font-semibold text-[#d9e3f0]">
        Categoría de producto del mar
        <span className="relative block">
          <select className={`${fieldClass} appearance-none pr-10`} name="categoryId" required value={form.categoryId} onChange={change}>
            <option value="">Selecciona una categoría</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.nombre}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#91a4bc]" />
        </span>
      </label>

      <label className="block text-xs font-semibold text-[#d9e3f0]">
        Unidad de medida (unidad_gramaje)
        <span className="relative block">
          <select className={`${fieldClass} appearance-none pr-10`} name="unidadMedida" required value={form.unidadMedida} onChange={change}>
            {["Kilogramos (Kg)", "Gramos (g)", "Litros (L)", "Mililitros (ml)", "Unidades", "Paquetes"].map((unit) => (
              <option key={unit} value={unit}>{unit}</option>
            ))}
            {!["Kilogramos (Kg)", "Gramos (g)", "Litros (L)", "Mililitros (ml)", "Unidades", "Paquetes"].includes(form.unidadMedida) && <option value={form.unidadMedida}>{form.unidadMedida}</option>}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#91a4bc]" />
        </span>
        <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">Elige cómo cuentas o pesas este producto.</span>
      </label>

      <label className="block text-xs font-semibold text-[#d9e3f0]">
        Stock mínimo de alerta (stock_minimo)
        <span className="relative block">
          <input className={`${fieldClass} pr-14`} name="stockMinimo" type="number" min="0" step="0.001" required value={form.stockMinimo} onChange={change} />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-[#91a4bc]">{form.unidadMedida.match(/\(([^)]+)\)/)?.[1] || form.unidadMedida}</span>
        </span>
        <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">Definido por ti: te avisaremos en rojo cuando el stock baje de este límite.</span>
      </label>

      <button type="button" onClick={() => setAdvanced((value) => !value)} className="flex items-center gap-2 text-xs font-semibold text-[#24baf0]">
        <ChevronDown size={14} className={advanced ? "rotate-180" : ""} /> {advanced ? "Ocultar datos adicionales" : "Datos adicionales"}
      </button>
      {advanced && <div className="grid gap-3 rounded-xl border border-[#304159] bg-[#19263a] p-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-[#c8d6e8] sm:col-span-2">Proveedor
          <input className={fieldClass} name="proveedor" maxLength="120" value={form.proveedor || ""} onChange={change} />
        </label>
        <label className="text-xs font-medium text-[#c8d6e8] sm:col-span-2">Descripción
          <textarea className={fieldClass} name="descripcion" rows="2" maxLength="5000" value={form.descripcion || ""} onChange={change} />
        </label>
      </div>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-xl border border-[#34445c] px-4 py-2.5 text-sm text-[#aebed2]">Cancelar</button>
        <button disabled={saving || !categories.length} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
          <Check size={17} />{saving ? "Guardando..." : "Guardar materia prima"}
        </button>
      </div>
    </form>
  );
}

export function ProductDialog({ categories, initial, onSubmit, onClose, saving }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#050b17]/80 p-4 backdrop-blur-sm" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="product-dialog-title" className="my-auto w-full max-w-[570px] rounded-2xl border border-[#304158] bg-[#1e2b40] p-5 shadow-2xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">{initial ? "EDITAR PRODUCTO" : "NUEVO PRODUCTO"}</p>
            <h2 id="product-dialog-title" className="mt-2 text-xl font-bold tracking-tight text-[#f1f6fc]">{initial ? "Editar materia prima" : "Nueva materia prima"}</h2>
            <p className="mt-1 text-xs text-[#9aabc0]">Registra un nuevo insumo en el catálogo de inventario.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg border border-[#34445c] p-2 text-[#91a4bc] hover:text-white"><X size={18} /></button>
        </div>
        <ProductForm categories={categories} initial={initial} onSubmit={onSubmit} onCancel={onClose} saving={saving} />
      </section>
    </div>
  );
}
