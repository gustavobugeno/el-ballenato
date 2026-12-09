import { Link, useNavigate } from "react-router-dom";
import {
  Boxes, Check, CircleHelp, LayoutDashboard, Plus, ScrollText, X,
} from "lucide-react";

const sections = [
  {
    to: "/",
    icon: LayoutDashboard,
    tone: "text-[#20b9f1] bg-[#15364b]",
    title: "Dashboard Stock",
    description: "Consulta el total de materias primas, el stock bajo, los productos vencidos o próximos a vencer, y los movimientos recientes.",
  },
  {
    to: "/inventario",
    icon: Boxes,
    tone: "text-[#20b9f1] bg-[#15364b]",
    title: "Inventario",
    description: "Busca materias primas, revisa existencias y lotes, y crea o edita productos con su unidad, proveedor y stock mínimo.",
  },
  {
    to: "/nuevo-movimiento",
    icon: Plus,
    tone: "text-[#21d5a5] bg-[#143b3c]",
    title: "Nuevo Movimiento",
    description: "Registra entradas de compra con vencimiento y salidas por uso o venta. Las salidas descuentan primero el lote que vence antes.",
  },
  {
    to: "/historial",
    icon: ScrollText,
    tone: "text-[#efb84c] bg-[#3b3526]",
    title: "Historial",
    description: "Busca movimientos por producto o responsable, filtra entradas y salidas por período, y exporta un reporte Excel diario, mensual o personalizado.",
  },
  {
    to: "/guia",
    icon: CircleHelp,
    tone: "text-[#bf9aff] bg-[#30284a]",
    title: "Guía de Uso",
    description: "Consulta qué hace cada sección del menú y cómo registrar correctamente el inventario.",
  },
];

export default function GuidePage() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-[900px] rounded-2xl border border-[#304158] bg-[#1e2b40] p-5 shadow-xl shadow-black/10 sm:p-7">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Ayuda rápida</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#f1f6fc]">Guía de Uso</h1>
          <p className="mt-1 text-xs text-[#8fa4bf]">Funciones de cada pestaña del menú de navegación.</p>
        </div>
        <button type="button" onClick={() => navigate(-1)} aria-label="Cerrar guía" className="rounded-lg border border-[#34445c] p-2 text-[#91a4bc] hover:text-white"><X size={18} /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sections.map(({ to, icon: Icon, tone, title, description }, index) => (
          <Link key={to} to={to} className="block rounded-2xl border border-[#304158] bg-[#172338] p-4 transition hover:border-[#20b9f1]">
            <article className="relative min-h-[150px]">
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={19} /></span>
              <span className="absolute right-1 top-[-8px] text-3xl font-black text-[#2c3c53]">0{index + 1}</span>
              <h2 className="mt-4 text-sm font-bold text-[#e8f0fa]">{title}</h2>
              <p className="mt-1.5 text-[10px] leading-relaxed text-[#9aabc0]">{description}</p>
            </article>
          </Link>
        ))}
      </div>
      <Link to="/inventario" className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-3.5 text-sm font-bold text-white">
        <Check size={17} />Ir al inventario
      </Link>
    </div>
  );
}
