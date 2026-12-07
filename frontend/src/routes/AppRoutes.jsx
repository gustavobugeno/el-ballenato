import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "../layouts/AppLayout.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import InventoryPage from "../pages/InventoryPage.jsx";
import MovementPage from "../pages/MovementPage.jsx";
import HistoryPage from "../pages/HistoryPage.jsx";
import GuidePage from "../pages/GuidePage.jsx";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="inventario" element={<InventoryPage />} />
        <Route path="nuevo-movimiento" element={<MovementPage />} />
        <Route path="historial" element={<HistoryPage />} />
        <Route path="guia" element={<GuidePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
