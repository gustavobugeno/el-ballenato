import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { getErrorMessage } from "../services/api.js";
import { inventoryService } from "../services/inventoryService.js";
import { useAsync } from "../hooks/useAsync.js";
import ErrorState from "../components/ErrorState.jsx";
import LoadingState from "../components/LoadingState.jsx";
import MovementForm from "../components/MovementForm.jsx";
import { ProductDialog } from "../components/ProductForm.jsx";

export default function MovementPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialProductId = searchParams.get("productId") || "";
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const { data: products, loading, error, reload } = useAsync(
    () => inventoryService.getProducts(),
    [refreshKey],
  );
  const { data: categoryData } = useAsync(inventoryService.getCategories, []);
  const categories = categoryData || [];

  async function createProduct(data) {
    setSaving(true);
    try {
      const product = await inventoryService.createProduct(data);
      setSelectedProductId(product.id);
      setRefreshKey((key) => key + 1);
      setShowProductDialog(false);
      await Swal.fire({ icon: "success", title: "Materia prima creada", timer: 1300, showConfirmButton: false });
    } catch (requestError) {
      await Swal.fire({ icon: "error", title: "No se pudo guardar", text: getErrorMessage(requestError) });
    } finally { setSaving(false); }
  }

  async function saveMovement(data) {
    setSaving(true);
    try {
      await inventoryService.createMovement(data);
      await Swal.fire({ icon: "success", title: "Movimiento guardado", timer: 1300, showConfirmButton: false });
      navigate("/historial");
    } catch (requestError) {
      await Swal.fire({ icon: "error", title: "No se pudo registrar el movimiento", text: getErrorMessage(requestError) });
    } finally { setSaving(false); }
  }

  return (
    <div className="mx-auto max-w-[1000px]">
      <div className="mx-auto mb-5 max-w-[670px]">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Registro rápido</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#f1f6fc]">Nuevo movimiento</h1>
        <p className="mt-1 text-xs text-[#8fa4bf]">Registra una entrada o salida del inventario.</p>
      </div>
      <section className="mx-auto max-w-[670px] rounded-2xl border border-[#304158] bg-[#1e2b40] p-4 shadow-xl shadow-black/10 sm:p-6">
        {loading && <LoadingState message="Cargando materias primas..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && !error && <MovementForm
          products={products || []}
          initialProductId={selectedProductId}
          onSubmit={saveMovement}
          onCreateProduct={() => setShowProductDialog(true)}
          saving={saving}
        />}
      </section>
      {showProductDialog && <ProductDialog
        categories={categories}
        onSubmit={createProduct}
        onClose={() => setShowProductDialog(false)}
        saving={saving}
      />}
    </div>
  );
}
