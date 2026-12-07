import { Link } from "react-router-dom";
import {
  AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, CalendarClock, CircleAlert, Package, TrendingDown,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { useAsync } from "../hooks/useAsync.js";
import { inventoryService } from "../services/inventoryService.js";
import StatCard from "../components/StatCard.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";

const colors = ["#18b8ee", "#27d3a2", "#efb84c", "#ad83f5", "#ff7483", "#78a5ff"];
const formatDate = (date) => new Date(date).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
const tooltipStyle = { background: "#111d31", border: "1px solid #34445c", borderRadius: 12, color: "#eef4fc" };

export default function DashboardPage() {
  const { data, loading, error, reload } = useAsync(inventoryService.getDashboard, []);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Panel de control</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#f1f6fc]">Dashboard Stock</h1>
          <p className="mt-1 text-xs text-[#8fa4bf]">Estado actualizado de tus productos del mar.</p>
        </div>
        <Link to="/inventario" className="rounded-xl border border-[#087ab3] px-4 py-2.5 text-xs font-bold text-[#20b9f1] hover:bg-[#102d44]">Ver inventario</Link>
      </header>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && <>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total de productos" value={data.totals.products} icon={Package} tone="blue" />
          <StatCard label="Stock bajo" value={data.totals.lowStock} icon={TrendingDown} tone="amber" detail="En o por debajo del mínimo" />
          <StatCard label="Productos vencidos" value={data.totals.expired} icon={CircleAlert} tone="red" />
          <StatCard label="Próximos a vencer" value={data.totals.expiring} icon={CalendarClock} tone="green" detail="Dentro de los próximos 7 días" />
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <article className="rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-5">
            <h2 className="text-sm font-bold text-[#eaf2fc]">Productos por categoría</h2>
            <p className="mt-1 text-[11px] text-[#8295af]">Cantidad de productos en cada grupo</p>
            <div className="mt-3 h-64">
              {data.charts.productsByCategory.length
                ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.charts.productsByCategory} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={88} innerRadius={52} paddingAngle={3}>{data.charts.productsByCategory.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}</Pie><Tooltip contentStyle={tooltipStyle} /></PieChart></ResponsiveContainer>
                : <EmptyChart />}
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-[10px] text-[#9cafc6]">
              {data.charts.productsByCategory.map((item, index) => <span key={item.name} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />{item.name}</span>)}
            </div>
          </article>
          <article className="rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-5">
            <h2 className="text-sm font-bold text-[#eaf2fc]">Stock disponible</h2>
            <p className="mt-1 text-[11px] text-[#8295af]">Comparación entre stock actual y mínimo</p>
            <div className="mt-3 h-64">
              {data.charts.stockAvailable.length
                ? <ResponsiveContainer width="100%" height="100%"><BarChart data={data.charts.stockAvailable.slice(0, 10)} margin={{ left: -18, right: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#304158" /><XAxis dataKey="name" tick={{ fontSize: 10, fill: "#91a4bc" }} interval={0} angle={-18} textAnchor="end" height={45} /><YAxis tick={{ fontSize: 10, fill: "#91a4bc" }} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="actual" name="Stock actual" fill="#16b9f4" radius={[5, 5, 0, 0]} /><Bar dataKey="minimo" name="Stock mínimo" fill="#efb84c" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
                : <EmptyChart />}
            </div>
          </article>
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <article className="rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-5">
            <div className="mb-3 flex items-center gap-2"><AlertTriangle size={16} className="text-[#efb84c]" /><h2 className="text-sm font-bold">Productos críticos</h2></div>
            {data.charts.criticalProducts.length
              ? <div className="divide-y divide-[#304158]">{data.charts.criticalProducts.slice(0, 6).map((product) => <div key={product.id} className="flex items-center justify-between gap-4 py-3"><span className="truncate text-xs font-semibold">{product.nombre}</span><span className="shrink-0 text-xs font-semibold text-[#ff7483]">{product.stockActual} / {product.stockMinimo} {product.unidadMedida}</span></div>)}</div>
              : <p className="py-8 text-center text-xs text-[#8295af]">No hay productos con stock bajo.</p>}
          </article>
          <article className="rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-5">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">Últimos movimientos</h2><Link to="/historial" className="text-[10px] font-semibold text-[#20b9f1]">Ver historial</Link></div>
            {data.recentMovements.length
              ? <div className="divide-y divide-[#304158]">{data.recentMovements.slice(0, 6).map((movement) => {
                const incoming = movement.type === "IN"
                  || (movement.type === "ADJUST" && Number(movement.cantidad) > 0);
                const Icon = movement.type === "ADJUST" ? ArrowUpDown : incoming ? ArrowUp : ArrowDown;
                const colorClass = incoming ? "text-[#21d5a5]" : "text-[#ff7483]";
                return <div key={movement.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-2.5"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${incoming ? "bg-[#123b3d] text-[#21d5a5]" : "bg-[#3b2b3a] text-[#ff7483]"}`}><Icon size={15} /></span><div className="min-w-0"><p className="truncate text-xs font-semibold">{movement.product.nombre}</p><p className="mt-1 text-[10px] text-[#8295af]">{formatDate(movement.fecha)} · {movement.usuario}</p></div></div>
                  <span className={`shrink-0 text-xs font-bold ${colorClass}`}>{incoming ? "+" : "−"}{Math.abs(Number(movement.cantidad))} {movement.product.unidadMedida}</span>
                </div>;
              })}</div>
              : <p className="py-8 text-center text-xs text-[#8295af]">Todavía no hay movimientos.</p>}
          </article>
        </section>
      </>}
    </div>
  );
}

function EmptyChart() {
  return <div className="flex h-full items-center justify-center text-xs text-[#8295af]">No hay datos para mostrar.</div>;
}
