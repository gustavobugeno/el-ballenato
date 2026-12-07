import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowDown, ArrowUp, Boxes, Check, X } from "lucide-react";

const steps = [
  { icon: Boxes, tone: "text-[#20b9f1] bg-[#15364b]", title: "Crea o edita productos", description: "Crea una materia prima o usa el lápiz para cambiar sus datos y definir el stock mínimo." },
  { icon: ArrowUp, tone: "text-[#21d5a5] bg-[#143b3c]", title: "Registra una entrada", description: "Elige el producto, ingresa la cantidad y su fecha de caducidad para controlar cada lote." },
  { icon: ArrowDown, tone: "text-[#ff7483] bg-[#3b2b3a]", title: "Descuenta las salidas", description: "Registra a diario lo que vendes o utilizas. El stock se actualizará automáticamente." },
  { icon: AlertTriangle, tone: "text-[#efb84c] bg-[#3b3526]", title: "Alertas y reportes", description: "Revisa las alertas de stock bajo y vencimientos desde el dashboard y exporta el historial cuando lo necesites." },
];

export default function GuidePage() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-[850px] rounded-2xl border border-[#304158] bg-[#1e2b40] p-5 shadow-xl shadow-black/10 sm:p-7">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Ayuda rápida</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#f1f6fc]">Guía de Uso</h1>
          <p className="mt-1 text-xs text-[#8fa4bf]">Cuatro pasos sencillos para gestionar tu inventario.</p>
        </div>
        <button type="button" onClick={() => navigate(-1)} aria-label="Cerrar guía" className="rounded-lg border border-[#34445c] p-2 text-[#91a4bc] hover:text-white"><X size={18} /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {steps.map(({ icon: Icon, tone, title, description }, index) => (
          <article key={title} className="relative min-h-[145px] overflow-hidden rounded-2xl border border-[#304158] bg-[#172338] p-4">
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={19} /></span>
            <span className="absolute right-4 top-2 text-3xl font-black text-[#2c3c53]">0{index + 1}</span>
            <h2 className="mt-4 text-sm font-bold text-[#e8f0fa]">{title}</h2>
            <p className="mt-1.5 max-w-[340px] text-[10px] leading-relaxed text-[#9aabc0]">{description}</p>
          </article>
        ))}
      </div>
      <Link to="/inventario" className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-3.5 text-sm font-bold text-white">
        <Check size={17} />Entendido, comenzar
      </Link>
    </div>
  );
}
