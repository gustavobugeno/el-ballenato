import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownUp, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Swal from "sweetalert2";
import { inventoryService } from "../services/inventoryService.js";
import { getErrorMessage } from "../services/api.js";
import { useAsync } from "../hooks/useAsync.js";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { ProductDialog } from "../components/ProductForm.jsx";

const dateText = (date) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString("es-AR") : "—";

export default function InventoryPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [categories, setCategories] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const { data: products, loading, error, reload } = useAsync(
    () => inventoryService.getProducts({ search: search || undefined, categoryId: categoryId || undefined, status: status || undefined }),
    [search, categoryId, status, refreshKey],
  );

  useEffect(() => {
    inventoryService.getCategories().then(setCategories).catch((requestError) => {
      Swal.fire({ icon: "error", title: "No se pudieron cargar las categorías", text: getErrorMessage(requestError) });
    });
  }, []);

  const productCount = useMemo(() => products?.length || 0, [products]);

  async function saveProduct(data) {
    setSaving(true);
    try {
      if (dialog.product) await inventoryService.updateProduct(dialog.product.id, data);
      else await inventoryService.createProduct(data);
      setDialog(null);
      setRefreshKey((key) => key + 1);
      await Swal.fire({ icon: "success", title: "Materia prima guardada", timer: 1300, showConfirmButton: false });
    } catch (requestError) {
      await Swal.fire({ icon: "error", title: "No se pudo guardar", text: getErrorMessage(requestError) });
    } finally { setSaving(false); }
  }

  async function removeProduct(product) {
    const result = await Swal.fire({
      icon: "warning", title: "¿Eliminar materia prima?", text: `Se eliminará ${product.nombre}.`,
      showCancelButton: true, confirmButtonText: "Eliminar", cancelButtonText: "Cancelar",
      confirmButtonColor: "#c54d60", background: "#1e2b40", color: "#eef4fc",
    });
    if (!result.isConfirmed) return;
    try {
      await inventoryService.deleteProduct(product.id);
      setRefreshKey((key) => key + 1);
      await Swal.fire({ icon: "success", title: "Producto eliminado", timer: 1300, showConfirmButton: false, background: "#1e2b40", color: "#eef4fc" });
    } catch (requestError) {
      await Swal.fire({ icon: "error", title: "No se pudo eliminar", text: getErrorMessage(requestError), background: "#1e2b40", color: "#eef4fc" });
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#20b9f1]">Materias primas</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#f1f6fc]">Inventario</h1>
          <p className="mt-1 text-xs text-[#8fa4bf]">{productCount} productos registrados</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Link to="/nuevo-movimiento" className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#34445c] px-3 py-2.5 text-xs font-semibold text-[#c5d3e4] sm:flex-none"><ArrowDownUp size={15} />Movimiento</Link>
          <button onClick={() => setDialog({ type: "product" })} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0788d1] to-[#13aee8] px-4 py-2.5 text-xs font-bold text-white sm:flex-none"><Plus size={16} />Nueva materia prima</button>
        </div>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-[#2b3a51] bg-[#1d2b40] p-3 sm:flex-row">
        <label className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7f92ad]" size={16} />
          <input className="w-full rounded-xl border border-[#34445c] bg-[#0f1a2e] py-2.5 pl-9 pr-3 text-xs text-[#edf5ff] placeholder:text-[#61738d]" placeholder="Buscar materia prima o proveedor..." value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <select className="rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-2.5 text-xs text-[#c5d3e4]" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">Todas las categorías</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.nombre}</option>)}
        </select>
        <select className="rounded-xl border border-[#34445c] bg-[#0f1a2e] px-3 py-2.5 text-xs text-[#c5d3e4]" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos los estados</option><option value="low">Stock bajo</option><option value="expired">Vencidos</option><option value="expiring">Próximos a vencer</option>
        </select>
      </section>

      {loading && <LoadingState message="Cargando inventario..." />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && <section className="overflow-hidden rounded-2xl border border-[#2b3a51] bg-[#1d2b40]">
        {products?.length
          ? <div className="overflow-x-auto">
            <table className="w-full min-w-[790px] text-left text-xs">
              <thead className="border-b border-[#304158] bg-[#172338] text-[9px] uppercase tracking-[0.12em] text-[#8396b0]">
                <tr><th className="px-5 py-3.5">Materia prima</th><th className="px-4 py-3.5">Categoría</th><th className="px-4 py-3.5">Stock actual</th><th className="px-4 py-3.5">Próximo vencimiento</th><th className="px-4 py-3.5">Proveedor</th><th className="px-4 py-3.5 text-right">Acciones</th></tr>
              </thead>
              <tbody className="divide-y divide-[#304158]">
                {products.map((product) => {
                  const low = Number(product.stockActual) <= Number(product.stockMinimo);
                  const expired = product.fechaVencimiento && new Date(`${product.fechaVencimiento.slice(0, 10)}T00:00:00`) < new Date(new Date().toDateString());
                  return <tr key={product.id} className="hover:bg-[#202f45]">
                    <td className="px-5 py-4"><p className="font-bold text-[#eaf2fc]">{product.nombre}</p><p className="mt-1 max-w-xs truncate text-[10px] text-[#8295af]">{product.descripcion || "Sin descripción"}</p></td>
                    <td className="px-4 py-4 text-[#aebed2]">{product.category?.nombre}</td>
                    <td className="px-4 py-4"><span className={`font-bold ${low ? "text-[#ff7483]" : "text-[#dce7f3]"}`}>{Number(product.stockActual)} {product.unidadMedida}</span><p className="mt-1 text-[10px] text-[#8295af]">Mín. {Number(product.stockMinimo)}</p></td>
                    <td className="px-4 py-4"><span className={expired ? "font-semibold text-[#ff7483]" : "text-[#aebed2]"}>{dateText(product.fechaVencimiento)}</span>{expired && <p className="mt-1 text-[10px] text-[#ff7483]">Vencido</p>}<p className="mt-1 text-[10px] text-[#8295af]">{product.lotes?.length || 0} lotes activos</p></td>
                    <td className="px-4 py-4 text-[#aebed2]">{product.proveedor || "—"}</td>
                    <td className="px-4 py-4"><div className="flex justify-end gap-1">
                      <button aria-label={`Registrar movimiento de ${product.nombre}`} title="Registrar movimiento" onClick={() => navigate(`/nuevo-movimiento?productId=${encodeURIComponent(product.id)}`)} className="rounded-lg p-2 text-[#20b9f1] hover:bg-[#14334a]"><ArrowDownUp size={15} /></button>
                      <button aria-label={`Editar ${product.nombre}`} title="Editar" onClick={() => setDialog({ type: "product", product })} className="rounded-lg p-2 text-[#9cafc6] hover:bg-[#293a52]"><Pencil size={15} /></button>
                      <button aria-label={`Eliminar ${product.nombre}`} title="Eliminar" onClick={() => removeProduct(product)} className="rounded-lg p-2 text-[#ff7483] hover:bg-[#3b2b3a]"><Trash2 size={15} /></button>
                    </div></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          : <div className="p-12 text-center"><Package className="mx-auto text-[#647b9c]" size={28} /><p className="mt-3 text-sm font-semibold">No hay productos para mostrar</p><p className="mt-1 text-xs text-[#8295af]">Ajusta los filtros o agrega una materia prima.</p></div>}
      </section>}

      {dialog && <ProductDialog
        categories={categories}
        initial={dialog.product}
        onSubmit={saveProduct}
        onClose={() => setDialog(null)}
        saving={saving}
      />}
    </div>
  );
}
