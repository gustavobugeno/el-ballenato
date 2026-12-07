import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, Check, ChevronDown, Plus } from "lucide-react";

const fieldClass = "mt-2 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3.5 py-3 text-sm text-[#edf5ff] placeholder:text-[#61738d]";
const localDateTime = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

export default function MovementForm({ products, initialProductId, onSubmit, onCreateProduct, saving }) {
  const [form, setForm] = useState({
    productId: initialProductId || "", type: "IN", ajusteDireccion: "OUT", cantidad: "", fecha: localDateTime(),
    fechaVencimiento: "", observacion: "", usuario: "",
  });

  useEffect(() => {
    if (initialProductId) setForm((current) => ({ ...current, productId: initialProductId }));
    else if (!form.productId && products.length) setForm((current) => ({ ...current, productId: products[0].id }));
  }, [initialProductId, products, form.productId]);

  const selectedProduct = products.find((product) => product.id === form.productId);
  function change(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }
  function submit(event) {
    event.preventDefault();
    onSubmit({
      productId: form.productId,
      type: form.type,
      cantidad: form.type === "ADJUST" && form.ajusteDireccion === "OUT"
        ? -Number(form.cantidad)
        : Number(form.cantidad),
      fecha: new Date(form.fecha).toISOString(),
      fechaVencimiento: form.type === "IN" || (form.type === "ADJUST" && form.ajusteDireccion === "IN")
        ? form.fechaVencimiento || null
        : null,
      observacion: form.observacion.trim() || null,
      usuario: form.usuario.trim(),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 rounded-2xl border border-[#34445c] bg-[#0e192c] p-1">
        <button type="button" onClick={() => setForm((current) => ({ ...current, type: "IN" }))} className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold transition ${form.type === "IN" ? "border border-[#155c56] bg-[#102e35] text-[#20d7a1]" : "text-[#9aabc0]"}`}>
          <ArrowUp size={16} />Entrada
        </button>
        <button type="button" onClick={() => setForm((current) => ({ ...current, type: "OUT" }))} className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold transition ${form.type === "OUT" ? "border border-[#644054] bg-[#322437] text-[#ff7483]" : "text-[#9aabc0]"}`}>
          <ArrowDown size={16} />Salida
        </button>
        <button type="button" onClick={() => setForm((current) => ({ ...current, type: "ADJUST" }))} className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold transition ${form.type === "ADJUST" ? "border border-[#314a7a] bg-[#1d2b49] text-[#9cbaff]" : "text-[#9aabc0]"}`}>
          <ArrowUpDown size={16} />Ajuste
        </button>
      </div>

      {form.type === "ADJUST" && <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setForm((current) => ({ ...current, ajusteDireccion: "IN" }))} className={`rounded-xl border py-2.5 text-xs font-semibold ${form.ajusteDireccion === "IN" ? "border-[#155c56] bg-[#102e35] text-[#20d7a1]" : "border-[#34445c] text-[#9aabc0]"}`}>Aumentar stock</button>
        <button type="button" onClick={() => setForm((current) => ({ ...current, ajusteDireccion: "OUT" }))} className={`rounded-xl border py-2.5 text-xs font-semibold ${form.ajusteDireccion === "OUT" ? "border-[#644054] bg-[#322437] text-[#ff7483]" : "border-[#34445c] text-[#9aabc0]"}`}>Reducir stock</button>
      </div>}

      <label className="block text-xs font-semibold text-[#d9e3f0]">
        Materia prima
        <span className="relative block">
          <select className={`${fieldClass} appearance-none pr-10`} name="productId" required value={form.productId} onChange={change}>
            <option value="">Selecciona un producto</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.nombre}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#91a4bc]" />
        </span>
        <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">{selectedProduct ? `Disponible: ${Number(selectedProduct.stockActual)} ${selectedProduct.unidadMedida}` : "Selecciona el producto que entró o salió de bodega."}</span>
      </label>
      <button type="button" onClick={onCreateProduct} className="flex items-center gap-1.5 text-[11px] font-semibold text-[#20b9f1] hover:text-[#77dcff]">
        ¿Producto nuevo? <Plus size={14} /> Crear nueva materia prima
      </button>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-[#d9e3f0]">
          Cantidad ({selectedProduct?.unidadMedida || "Kg / Unidades"})
          <input className={fieldClass} name="cantidad" type="number" min="0.001" step="0.001" required placeholder="0.00" value={form.cantidad} onChange={change} />
          <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">{form.type === "OUT" || (form.type === "ADJUST" && form.ajusteDireccion === "OUT") ? "Se descontará primero el lote que vence antes." : "Ingresa la cantidad exacta del movimiento."}</span>
        </label>
        <label className="block text-xs font-semibold text-[#d9e3f0]">
          Fecha y hora del movimiento
          <span className="relative block">
            <input className={`${fieldClass} pr-10`} name="fecha" type="datetime-local" required value={form.fecha} onChange={change} />
            <CalendarDays size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#91a4bc]" />
          </span>
          <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">Día y hora exacta en que se recibió o utilizó.</span>
        </label>
      </div>

      {(form.type === "IN" || (form.type === "ADJUST" && form.ajusteDireccion === "IN")) && <label className="block text-xs font-semibold text-[#d9e3f0]">
        Fecha de caducidad / vencimiento del lote
        <span className="relative block">
          <input className={`${fieldClass} pr-10`} name="fechaVencimiento" type="date" value={form.fechaVencimiento} onChange={change} />
          <CalendarDays size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#91a4bc]" />
        </span>
        <span className="mt-1.5 block text-[10px] font-normal text-[#8193ac]">Opcional. Se guardará en el lote creado por esta entrada.</span>
      </label>}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-[#d9e3f0]">
          Responsable
          <input className={fieldClass} name="usuario" required maxLength="120" placeholder="Nombre de quien registra" value={form.usuario} onChange={change} />
        </label>
        <label className="block text-xs font-semibold text-[#d9e3f0]">
          Observación <span className="font-normal text-[#8193ac]">(opcional)</span>
          <input className={fieldClass} name="observacion" maxLength="500" placeholder="Ej. Compra semanal" value={form.observacion} onChange={change} />
        </label>
      </div>

      <button disabled={saving || !products.length} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-sky-950/30 disabled:opacity-50">
        <Check size={17} />{saving ? "Guardando..." : "Guardar movimiento"}
      </button>
    </form>
  );
}
