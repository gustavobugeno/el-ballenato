import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import ErrorState from "../components/ErrorState.jsx";
import LoadingState from "../components/LoadingState.jsx";
import AppLayout from "../layouts/AppLayout.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import InventoryPage from "../pages/InventoryPage.jsx";
import MovementPage from "../pages/MovementPage.jsx";
import HistoryPage from "../pages/HistoryPage.jsx";
import GuidePage from "../pages/GuidePage.jsx";
import LoginPage from "../pages/LoginPage.jsx";

function RequireAuth() {
  const { user, loading, error, refreshSession } = useAuth();

  if (loading) return <LoadingState message="Verificando sesión..." />;
  if (error) return <ErrorState message={error} onRetry={refreshSession} />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="inventario" element={<InventoryPage />} />
          <Route path="nuevo-movimiento" element={<MovementPage />} />
          <Route path="historial" element={<HistoryPage />} />
          <Route path="guia" element={<GuidePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
