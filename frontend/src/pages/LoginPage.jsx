import { useEffect, useState } from "react";
import { Fish, LockKeyhole, UserRound } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";

const fieldClass = "mt-2 w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] py-3 pl-11 pr-4 text-sm text-[#edf5ff] placeholder:text-[#61738d]";

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  if (user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await login({ username: username.trim(), password });
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#0d1729] px-4 py-10 text-[#eef4fc]">
      <section className="w-full max-w-[420px] rounded-3xl border border-[#304158] bg-[#1d2b40] p-6 shadow-2xl shadow-black/30 sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <span className="rounded-xl bg-gradient-to-br from-[#19c4f7] to-[#0787d1] p-2.5 text-white">
            <Fish size={24} />
          </span>
          <span>
            <span className="block text-lg font-bold text-white">El Ballenato</span>
            <span className="text-[10px] font-bold tracking-[0.3em] text-[#32c4f4]">GOURMET</span>
          </span>
        </div>

        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Acceso privado</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Iniciar sesión</h1>
        <p className="mt-2 text-sm text-[#9cafc6]">Ingresa con la cuenta de la dueña para acceder al inventario.</p>

        <form className="mt-7 space-y-5" onSubmit={submit}>
          <label className="block text-xs font-semibold text-[#d9e3f0]">
            Usuario
            <span className="relative block">
              <UserRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8193ac]" />
              <input
                autoComplete="username"
                className={fieldClass}
                name="username"
                required
                maxLength={150}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </span>
          </label>
          <label className="block text-xs font-semibold text-[#d9e3f0]">
            Contraseña
            <span className="relative block">
              <LockKeyhole size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8193ac]" />
              <input
                autoComplete="current-password"
                className={fieldClass}
                name="password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </span>
          </label>

          {error && <p role="alert" className="rounded-xl border border-red-900 bg-[#351f2b] p-3 text-sm text-[#ff9ca5]">{error}</p>}

          <button
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-sky-950/30 disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? "Verificando..." : "Entrar"}
          </button>
        </form>

        <p className="mt-6 border-t border-[#304158] pt-5 text-center text-xs text-[#8193ac]">
          El acceso está reservado para la cuenta administradora.
        </p>
      </section>
    </main>
  );
}
