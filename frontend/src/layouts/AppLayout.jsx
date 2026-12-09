import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Boxes, CircleHelp, Fish, LayoutDashboard, LogOut, Plus, ScrollText,
} from "lucide-react";
import { useState } from "react";
import Swal from "sweetalert2";
import { useAuth } from "../auth/AuthContext.jsx";
import { formatAppDate } from "../utils/dateTime.js";

const links = [
  { to: "/", label: "Dashboard Stock", icon: LayoutDashboard, end: true },
  { to: "/inventario", label: "Inventario", icon: Boxes },
  { to: "/nuevo-movimiento", label: "Nuevo Movimiento", icon: Plus },
  { to: "/historial", label: "Historial", icon: ScrollText },
  { to: "/guia", label: "Guía de Uso", icon: CircleHelp },
];

const navClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl border-l-[3px] px-3 py-3 text-sm transition ${
    isActive
      ? "border-[#16b9f4] bg-[#203b55] font-semibold text-white"
      : "border-transparent text-[#9cafc6] hover:bg-[#26364c] hover:text-white"
  }`;

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3">
      <span className="rounded-xl bg-gradient-to-br from-[#19c4f7] to-[#0787d1] p-2 text-white shadow-lg shadow-sky-900/30">
        <Fish size={23} />
      </span>
      <span>
        <span className="block text-base font-bold tracking-tight text-white">El Ballenato</span>
        <span className="text-[9px] font-bold tracking-[0.32em] text-[#32c4f4]">GOURMET</span>
      </span>
    </Link>
  );
}

function UserBadge({ username }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-purple-500 to-fuchsia-600 text-xs font-bold text-white">EB</span>
      <span className="hidden sm:block">
        <span className="block text-xs font-semibold text-white">{username}</span>
        <span className="text-[10px] text-[#91a4bc]">Dueña</span>
      </span>
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const today = formatAppDate(new Date(), {
    weekday: "long", day: "numeric", month: "long",
  });

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: "No se pudo cerrar sesión",
        text: error.response?.data?.error || error.message,
      });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0d1729] text-[#eef4fc]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[226px] flex-col border-r border-[#2b3a51] bg-[#1d2b40] px-[18px] py-6 md:flex">
        <Brand />
        <p className="mb-3 mt-12 px-2 text-[9px] font-bold uppercase tracking-[0.22em] text-[#647b9c]">Gestión de inventario</p>
        <nav className="flex flex-col gap-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              <Icon size={17} strokeWidth={2} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-[#304158] pt-5">
          <div className="flex items-center justify-between">
            <UserBadge username={user.username} />
            <button type="button" onClick={handleLogout} disabled={loggingOut} aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-lg border border-[#34455f] p-2 text-[#91a4bc] disabled:opacity-50">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="md:ml-[226px]">
        <header className="hidden border-b border-[#202d42] px-8 py-6 md:block lg:px-12">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#19b7f0]">{today}</p>
          <p className="mt-2 text-xs text-[#8fa4bf]">Hola. Este es el estado de tu inventario hoy.</p>
        </header>
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#2a3950] bg-[#1d2b40]/95 px-4 backdrop-blur md:hidden">
          <Brand />
          <div className="flex items-center gap-2">
            <UserBadge username={user.username} />
            <Link to="/guia" aria-label="Guía de uso" className="rounded-lg border border-[#34455f] p-2 text-[#c4d2e3]"><CircleHelp size={17} /></Link>
            <button type="button" onClick={handleLogout} disabled={loggingOut} aria-label="Cerrar sesión" title="Cerrar sesión" className="rounded-lg border border-[#34455f] p-2 text-[#91a4bc] disabled:opacity-50"><LogOut size={16} /></button>
          </div>
        </header>
        <main className="min-h-[calc(100vh-68px)] px-4 pb-28 pt-6 sm:px-6 md:min-h-screen md:px-8 md:pb-10 md:pt-8 lg:px-12">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Navegación principal" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#2a3950] bg-[#1d2b40]/95 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden">
        {[
          { to: "/", label: "Stock", icon: LayoutDashboard, end: true },
          { to: "/inventario", label: "Inventario", icon: Boxes },
          { to: "/nuevo-movimiento", label: "Movimiento", icon: Plus },
          { to: "/historial", label: "Historial", icon: ScrollText },
        ].map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            {({ isActive }) => (
              <span className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold ${isActive ? "text-[#20b9f1]" : "text-[#71849e]"}`}>
                <span className={`rounded-xl p-2 ${isActive ? "bg-[#0879b8] text-white shadow-lg shadow-sky-950/50" : ""}`}><Icon size={18} /></span>
                {label}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
