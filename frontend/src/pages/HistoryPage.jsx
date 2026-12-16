import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Pencil, Search, Trash2 } from "lucide-react";
import Swal from "sweetalert2";
import { inventoryService } from "../services/inventoryService.js";
import { useAsync } from "../hooks/useAsync.js";
import { getErrorMessage } from "../services/api.js";
import { formatAppDate, formatAppDateTime, getCalendarDate } from "../utils/dateTime.js";
import { createXlsxWorkbook } from "../utils/xlsxWorkbook.js";
import ErrorState from "../components/ErrorState.jsx";
import LoadingState from "../components/LoadingState.jsx";

const dateTimeText = (date) => formatAppDateTime(date);
const dateText = (date) => date ? formatAppDate(date) : "Sin vencimiento";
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
const editHistoryText = (movement) => (movement.ediciones || [])
  .map((edit) => `${edit.comentario} ${edit.usuario}`)
  .join(" ");
const voidHistoryText = (movement) => movement.anulacion
  ? `${movement.anulacion.comentario} ${movement.anulacion.usuario}`
  : "";
function getDateRange(mode, day, month, start, end) {
  if (mode === "daily" && day) return { startDate: day, endDate: day };
  if (mode === "monthly" && month) {
    const [year, monthNumber] = month.split("-").map(Number);
    const lastDay = new Date(year, monthNumber, 0).getDate();
    return {
      startDate: `${month}-01`,
      endDate: `${month}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  if (mode === "custom" && start && end && start <= end) {
    return { startDate: start, endDate: end };
  }
  return null;
}

export default function HistoryPage() {
  const today = getCalendarDate(new Date());
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [period, setPeriod] = useState("all");
  const [reportDay, setReportDay] = useState(today);
  const [reportMonth, setReportMonth] = useState(today.slice(0, 7));
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editQuantity, setEditQuantity] = useState("");
  const [editComment, setEditComment] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [voiding, setVoiding] = useState(null);
  const [voidComment, setVoidComment] = useState("");
  const [savingVoid, setSavingVoid] = useState(false);
  const invalidCustomRange = period === "custom"
    && (!rangeStart || !rangeEnd || rangeStart > rangeEnd);
  const dateRange = getDateRange(period, reportDay, reportMonth, rangeStart, rangeEnd);
  const { data: movements, loading, error, reload } = useAsync(
    () => inventoryService.getMovements({
      limit: 100,
      type: type || undefined,
      fechaDesde: dateRange?.startDate,
      fechaHasta: dateRange?.endDate,
    }),
    [type, dateRange?.startDate, dateRange?.endDate],
  );

  const filtered = useMemo(() => (movements || []).filter((movement) => {
    const text = `${movement.product.nombre} ${movement.usuario} ${movement.observacion || ""} ${editHistoryText(movement)} ${voidHistoryText(movement)}`.toLowerCase();
    const movementDate = getCalendarDate(movement.fecha);
    return text.includes(search.toLowerCase())
      && (!dateRange || (movementDate >= dateRange.startDate && movementDate <= dateRange.endDate));
  }), [movements, search, dateRange]);

  async function exportReport() {
    if (invalidCustomRange) return;
    setExporting(true);
    try {
      const reportMovements = [];
      let offset = 0;
      let page;
      do {
        page = await inventoryService.getMovements({
          limit: 100,
          offset,
          type: type || undefined,
          fechaDesde: dateRange?.startDate,
          fechaHasta: dateRange?.endDate,
        });
        reportMovements.push(...page);
        offset += page.length;
      } while (page.length === 100);

      const matchingMovements = reportMovements.filter((movement) => {
        const text = `${movement.product.nombre} ${movement.usuario} ${movement.observacion || ""} ${editHistoryText(movement)} ${voidHistoryText(movement)}`.toLowerCase();
        return text.includes(search.toLowerCase());
      });
      const rows = [
        ["Producto", "Tipo", "Cantidad", "Unidad", "Fecha", "Vencimiento", "Responsable", "Observación", "Estado", "Motivo de anulación", "Motivos de edición"],
        ...matchingMovements.map((movement) => [
          movement.product.nombre,
          movementTypeText(movement.type),
          Number(movement.cantidad),
          movement.product.unidadMedida,
          dateTimeText(movement.fecha),
          expiryText(movement),
          movement.usuario,
          movement.observacion || "",
          movement.anulacion ? "Anulado" : "Activo",
          movement.anulacion
            ? `${movement.anulacion.fecha}: ${movement.anulacion.comentario} (${movement.anulacion.usuario})`
            : "",
          (movement.ediciones || []).map((edit) => `${edit.fecha}: ${edit.comentario} (${edit.cantidadAnterior} -> ${edit.cantidadNueva}, ${edit.usuario})`).join("\n"),
        ]),
      ];
      const filename = period === "daily"
        ? `reporte-movimientos-${reportDay}.xlsx`
        : period === "monthly"
          ? `reporte-movimientos-${reportMonth}.xlsx`
          : period === "custom"
            ? `reporte-movimientos-${rangeStart}_a_${rangeEnd}.xlsx`
            : "reporte-movimientos.xlsx";
      const file = createXlsxWorkbook(rows);
      const blob = new Blob([file], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo exportar el reporte",
        text: getErrorMessage(requestError),
      });
    } finally {
      setExporting(false);
    }
  }

  function startEditing(movement) {
    setEditing(movement);
    setEditQuantity(String(Math.abs(Number(movement.cantidad))));
    setEditComment("");
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editing || !editComment.trim()) return;
    const magnitude = Number(editQuantity);
    if (!Number.isFinite(magnitude) || magnitude <= 0) return;
    const cantidad = editing.type === "ADJUST" && Number(editing.cantidad) < 0
      ? -magnitude
      : magnitude;
    setSavingEdit(true);
    try {
      await inventoryService.updateMovement(editing.id, {
        cantidad,
        comentario: editComment.trim(),
      });
      setEditing(null);
      await reload();
      await Swal.fire({
        icon: "success",
        title: "Movimiento actualizado",
        timer: 1300,
        showConfirmButton: false,
        background: "#1e2b40",
        color: "#eef4fc",
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo editar el movimiento",
        text: getErrorMessage(requestError),
        background: "#1e2b40",
        color: "#eef4fc",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  function startVoiding(movement) {
    setVoiding(movement);
    setVoidComment("");
  }

  async function saveVoid(event) {
    event.preventDefault();
    if (!voiding || !voidComment.trim()) return;
    setSavingVoid(true);
    try {
      await inventoryService.voidMovement(voiding.id, {
        comentario: voidComment.trim(),
      });
      setVoiding(null);
      await reload();
      await Swal.fire({
        icon: "success",
        title: "Movimiento anulado",
        text: "Se revirtió el stock y el registro quedó en el historial.",
        timer: 1800,
        showConfirmButton: false,
        background: "#1e2b40",
        color: "#eef4fc",
      });
    } catch (requestError) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo anular el movimiento",
        text: getErrorMessage(requestError),
        background: "#1e2b40",
        color: "#eef4fc",
      });
    } finally {
      setSavingVoid(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Bitácora</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#f1f6fc]">Historial de Movimientos</h1>
        <p className="mt-1 text-xs text-[#8fa4bf]">Revisa y corrige los movimientos de stock registrados.</p>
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
            ].map((filter) => (
              <button key={filter.value} type="button" onClick={() => setType(filter.value)} className={`rounded-full border px-3 py-2 text-[10px] font-semibold ${type === filter.value ? "border-[#20b9f1] bg-[#20b9f1] text-[#06233a]" : "border-[#34445c] text-[#9cafc6] hover:border-[#637994]"}`}>
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 border-b border-[#304158] p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[10px] font-semibold text-[#9cafc6]">
              Período del reporte
              <select aria-label="Período del reporte" value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-2.5 text-xs text-[#edf5ff]">
                <option value="all">Todo el historial</option>
                <option value="daily">Diario</option>
                <option value="monthly">Mensual</option>
                <option value="custom">Rango personalizado</option>
              </select>
            </label>
            {period === "daily" && <label className="block text-[10px] font-semibold text-[#9cafc6]">
              Día
              <input aria-label="Día del reporte" type="date" value={reportDay} onChange={(event) => setReportDay(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-2 text-xs text-[#edf5ff]" />
            </label>}
            {period === "monthly" && <label className="block text-[10px] font-semibold text-[#9cafc6]">
              Mes
              <input aria-label="Mes del reporte" type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-2 text-xs text-[#edf5ff]" />
            </label>}
            {period === "custom" && <div className="grid grid-cols-2 gap-2">
              <label className="block text-[10px] font-semibold text-[#9cafc6]">
                Desde
                <input aria-label="Fecha inicial del reporte" type="date" value={rangeStart} onChange={(event) => setRangeStart(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-2 py-2 text-xs text-[#edf5ff]" />
              </label>
              <label className="block text-[10px] font-semibold text-[#9cafc6]">
                Hasta
                <input aria-label="Fecha final del reporte" type="date" value={rangeEnd} onChange={(event) => setRangeEnd(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-2 py-2 text-xs text-[#edf5ff]" />
              </label>
            </div>}
          </div>
          <button type="button" onClick={exportReport} disabled={exporting || invalidCustomRange} className="flex items-center justify-center gap-2 rounded-xl border border-[#087ab3] px-3 py-2.5 text-[10px] font-bold text-[#20b9f1] hover:bg-[#102d44] disabled:cursor-not-allowed disabled:opacity-50">
            <Download size={14} />{exporting ? "Preparando Excel..." : "Exportar Excel"}
          </button>
        </div>
        {invalidCustomRange && <p className="px-4 pt-3 text-xs text-[#efb84c]">Selecciona un rango válido, con fecha inicial y final.</p>}

        {loading && <div className="p-4"><LoadingState message="Cargando historial..." /></div>}
        {error && <div className="p-4"><ErrorState message={error} onRetry={reload} /></div>}
        {!loading && !error && filtered.length === 0 && <p className="p-12 text-center text-sm text-[#8fa4bf]">No hay movimientos que coincidan con la búsqueda y el período.</p>}
        {!loading && !error && filtered.length > 0 && (
          <div className="divide-y divide-[#304158] px-4 sm:px-5">
            {filtered.map((movement) => {
              const incoming = isIncrease(movement);
              const Icon = movement.type === "ADJUST" ? ArrowUpDown : incoming ? ArrowUp : ArrowDown;
              const movementLabel = movementTypeText(movement.type);
              return (
                <article key={movement.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(190px,1.3fr)_minmax(100px,.65fr)_minmax(150px,1fr)_minmax(145px,1fr)_auto] sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${incoming ? "bg-[#123b3d] text-[#21d5a5]" : "bg-[#3b2b3a] text-[#ff7483]"}`}>
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#eef4fc]">{movement.product.nombre}</p>
                      <p className="mt-1 truncate text-[10px] text-[#8fa4bf]">{movementLabel} · por {movement.usuario}</p>
                    </div>
                  </div>
                  <p className={`pl-[52px] text-sm font-bold sm:pl-0 ${incoming ? "text-[#21d5a5]" : "text-[#ff7483]"} ${movement.anulacion ? "line-through opacity-60" : ""}`}>
                    {incoming ? "+" : "−"}{Math.abs(Number(movement.cantidad))} {movement.product.unidadMedida}
                  </p>
                  <div className="pl-[52px] sm:pl-0">
                    <p className="text-[9px] text-[#8193ac]">Movimiento</p>
                    <p className="mt-1 text-[11px] text-[#d3dfed]">{dateTimeText(movement.fecha)}</p>
                    {movement.observacion && <p className="mt-1 truncate text-[10px] text-[#8193ac]">{movement.observacion}</p>}
                    {movement.ediciones?.length > 0 && <details className="mt-1 text-[10px] text-[#f0c46b]">
                      <summary className="cursor-pointer">Editado: {movement.ediciones[0].comentario}</summary>
                      <ul className="mt-1 space-y-1 text-[#aebed2]">
                        {movement.ediciones.map((edit, index) => <li key={`${edit.fecha}-${index}`}>
                          {dateTimeText(edit.fecha)} · {edit.usuario}: {edit.cantidadAnterior} → {edit.cantidadNueva} · {edit.comentario}
                        </li>)}
                      </ul>
                    </details>}
                    {movement.anulacion && <details className="mt-1 text-[10px] text-[#ff9ca5]">
                      <summary className="cursor-pointer">Anulado: {movement.anulacion.comentario}</summary>
                      <p className="mt-1 text-[#aebed2]">
                        {dateTimeText(movement.anulacion.fecha)} · {movement.anulacion.usuario}: {movement.anulacion.comentario}
                      </p>
                    </details>}
                  </div>
                  <div className="pl-[52px] sm:pl-0">
                    <p className="text-[9px] text-[#8193ac]">Caducidad del lote</p>
                    <p className="mt-1 text-[11px] text-[#d3dfed]">{expiryText(movement)}</p>
                  </div>
                  {movement.anulacion
                    ? <span className="justify-self-end rounded-full border border-[#75404b] bg-[#3b2b3a] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#ff9ca5]">Anulado</span>
                    : <div className="flex justify-self-end">
                      <button
                        type="button"
                        aria-label={`Editar stock de ${movement.product.nombre}`}
                        title="Editar cantidad y registrar motivo"
                        onClick={() => startEditing(movement)}
                        className="rounded-lg p-2 text-[#20b9f1] hover:bg-[#14334a]"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Anular movimiento de ${movement.product.nombre}`}
                        title="Anular y revertir stock"
                        onClick={() => startVoiding(movement)}
                        className="rounded-lg p-2 text-[#ff7483] hover:bg-[#3b2b3a]"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>}
                </article>
              );
            })}
          </div>
        )}
      </section>
      {editing && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="presentation">
        <form onSubmit={saveEdit} className="w-full max-w-md space-y-4 rounded-2xl border border-[#34445c] bg-[#1e2b40] p-5 shadow-2xl">
          <div>
            <h2 className="text-lg font-bold text-[#eef4fc]">Editar registro de stock</h2>
            <p className="mt-1 text-xs text-[#8fa4bf]">{editing.product.nombre} · {movementTypeText(editing.type)}</p>
          </div>
          <label className="block text-xs font-semibold text-[#d9e3f0]">
            Cantidad ({editing.product.unidadMedida})
            <input
              autoFocus
              required
              type="number"
              min="0.001"
              step="0.001"
              value={editQuantity}
              onChange={(event) => setEditQuantity(event.target.value)}
              className="mt-2 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-3 text-sm text-[#edf5ff]"
            />
          </label>
          <label className="block text-xs font-semibold text-[#d9e3f0]">
            Motivo de la edición <span className="text-[#ff7483]">*</span>
            <textarea
              required
              maxLength="500"
              minLength="1"
              value={editComment}
              onChange={(event) => setEditComment(event.target.value)}
              placeholder="Ej. Error de tipeo o lote en mal estado"
              className="mt-2 min-h-24 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-3 text-sm text-[#edf5ff] placeholder:text-[#61738d]"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} disabled={savingEdit} className="rounded-xl border border-[#34445c] px-4 py-2.5 text-xs font-semibold text-[#c5d3e4]">Cancelar</button>
            <button type="submit" disabled={savingEdit || !editComment.trim() || !editQuantity} className="rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{savingEdit ? "Guardando..." : "Guardar edición"}</button>
          </div>
        </form>
      </div>}
      {voiding && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="presentation">
        <form onSubmit={saveVoid} className="w-full max-w-md space-y-4 rounded-2xl border border-[#75404b] bg-[#1e2b40] p-5 shadow-2xl">
          <div>
            <h2 className="text-lg font-bold text-[#eef4fc]">Anular movimiento</h2>
            <p className="mt-1 text-xs text-[#8fa4bf]">{voiding.product.nombre} · {movementTypeText(voiding.type)}</p>
            <p className="mt-2 text-xs text-[#ffb2ba]">Se revertirá el stock. El registro y el motivo quedarán visibles en el historial.</p>
          </div>
          <label className="block text-xs font-semibold text-[#d9e3f0]">
            Motivo de la anulación <span className="text-[#ff7483]">*</span>
            <textarea
              autoFocus
              required
              maxLength="500"
              minLength="1"
              value={voidComment}
              onChange={(event) => setVoidComment(event.target.value)}
              placeholder="Ej. Movimiento duplicado o carga incorrecta"
              className="mt-2 min-h-24 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-3 text-sm text-[#edf5ff] placeholder:text-[#61738d]"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVoiding(null)} disabled={savingVoid} className="rounded-xl border border-[#34445c] px-4 py-2.5 text-xs font-semibold text-[#c5d3e4]">Cancelar</button>
            <button type="submit" disabled={savingVoid || !voidComment.trim()} className="rounded-xl bg-[#b94758] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{savingVoid ? "Anulando..." : "Anular movimiento"}</button>
          </div>
        </form>
      </div>}
    </div>
  );
}
