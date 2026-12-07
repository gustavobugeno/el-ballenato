import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, Download, Search } from "lucide-react";
import { inventoryService } from "../services/inventoryService.js";
import { useAsync } from "../hooks/useAsync.js";
import ErrorState from "../components/ErrorState.jsx";
import LoadingState from "../components/LoadingState.jsx";

const dateTimeText = (date) => new Date(date).toLocaleString("es-AR", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
});
const dateText = (date) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString("es-AR") : "Sin vencimiento";
const movementTypeText = (type) => ({
  IN: "Entrada",
  OUT: "Salida",
  ADJUST: "Ajuste de stock",
}[type] || type);
const isIncrease = (movement) => movement.type === "IN"
  || (movement.type === "ADJUST" && Number(movement.cantidad) > 0);
const expiryText = (movement) => {
  const expiries = [...new Set((movement.lotes || [])
    .map((batch) => batch.fechaVencimiento)
    .filter(Boolean))];
  if (expiries.length) return expiries.map(dateText).join(", ");
  return dateText(movement.fechaVencimiento);
};
const localDay = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export default function HistoryPage() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState("");
  const { data: movements, loading, error, reload } = useAsync(
    () => inventoryService.getMovements({ limit: 100, type: type || undefined }),
    [type],
  );

  const filtered = useMemo(() => (movements || []).filter((movement) => {
    const text = `${movement.product.nombre} ${movement.usuario} ${movement.observacion || ""}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (!date || localDay(movement.fecha) === date);
  }), [movements, search, date]);

  function exportReport() {
    const rows = [
      ["Producto", "Tipo", "Cantidad", "Unidad", "Fecha", "Vencimiento", "Responsable", "Observación"],
      ...filtered.map((movement) => [
        movement.product.nombre,
        movementTypeText(movement.type),
        Number(movement.cantidad),
        movement.product.unidadMedida,
        dateTimeText(movement.fecha),
        expiryText(movement),
        movement.usuario,
        movement.observacion || "",
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "historial-movimientos.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Bitácora</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#f1f6fc]">Historial de Movimientos</h1>
        <p className="mt-1 text-xs text-[#8fa4bf]">Revisa cada entrada y salida registrada.</p>
      </header>

      <section className="overflow-hidden rounded-2xl border border-[#304158] bg-[#1e2b40] shadow-xl shadow-black/10">
        <div className="flex flex-col gap-3 border-b border-[#304158] p-4 xl:flex-row xl:items-center xl:justify-between">
          <label className="relative block w-full xl:max-w-[330px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7f92ad]" />
            <input className="w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] py-2.5 pl-9 pr-3 text-xs text-[#edf5ff] placeholder:text-[#61738d]" placeholder="Buscar en movimientos..." value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { value: "", label: "Todos" },
              { value: "IN", label: "Entradas" },
              { value: "OUT", label: "Salidas" },
              { value: "ADJUST", label: "Ajustes" },
            ].map((filter) => (
              <button key={filter.value} type="button" onClick={() => setType(filter.value)} className={`rounded-full border px-3 py-2 text-[10px] font-semibold ${type === filter.value ? "border-[#20b9f1] bg-[#20b9f1] text-[#06233a]" : "border-[#34445c] text-[#9cafc6] hover:border-[#637994]"}`}>
                {filter.label}
              </button>
            ))}
            <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#34445c] px-3 py-2 text-[10px] font-semibold text-[#9cafc6]">
              <CalendarDays size={13} />
              <input aria-label="Filtrar por fecha" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-[100px] bg-transparent text-[10px] text-[#c5d3e4]" />
            </label>
            <button type="button" onClick={exportReport} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#087ab3] px-3 py-2 text-[10px] font-bold text-[#20b9f1] hover:bg-[#102d44] sm:flex-none">
              <Download size={14} />Exportar Reporte
            </button>
          </div>
        </div>

        {loading && <div className="p-4"><LoadingState message="Cargando historial..." /></div>}
        {error && <div className="p-4"><ErrorState message={error} onRetry={reload} /></div>}
        {!loading && !error && filtered.length === 0 && <p className="p-12 text-center text-sm text-[#8fa4bf]">No hay movimientos que coincidan con la búsqueda.</p>}
        {!loading && !error && filtered.length > 0 && (
          <div className="divide-y divide-[#304158] px-4 sm:px-5">
            {filtered.map((movement) => {
              const incoming = isIncrease(movement);
              const Icon = movement.type === "ADJUST" ? ArrowUpDown : incoming ? ArrowUp : ArrowDown;
              const movementLabel = movementTypeText(movement.type);
              return (
                <article key={movement.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(190px,1.3fr)_minmax(100px,.65fr)_minmax(150px,1fr)_minmax(145px,1fr)] sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${incoming ? "bg-[#123b3d] text-[#21d5a5]" : "bg-[#3b2b3a] text-[#ff7483]"}`}>
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#eef4fc]">{movement.product.nombre}</p>
                      <p className="mt-1 truncate text-[10px] text-[#8fa4bf]">{movementLabel} · por {movement.usuario}</p>
                    </div>
                  </div>
                  <p className={`pl-[52px] text-sm font-bold sm:pl-0 ${incoming ? "text-[#21d5a5]" : "text-[#ff7483]"}`}>
                    {incoming ? "+" : "−"}{Math.abs(Number(movement.cantidad))} {movement.product.unidadMedida}
                  </p>
                  <div className="pl-[52px] sm:pl-0">
                    <p className="text-[9px] text-[#8193ac]">Movimiento</p>
                    <p className="mt-1 text-[11px] text-[#d3dfed]">{dateTimeText(movement.fecha)}</p>
                    {movement.observacion && <p className="mt-1 truncate text-[10px] text-[#8193ac]">{movement.observacion}</p>}
                  </div>
                  <div className="pl-[52px] sm:pl-0">
                    <p className="text-[9px] text-[#8193ac]">Caducidad del lote</p>
                    <p className="mt-1 text-[11px] text-[#d3dfed]">{expiryText(movement)}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
