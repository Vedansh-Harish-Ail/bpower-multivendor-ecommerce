import { useEffect, useState } from "react";
import { CheckCircle2, Clock, IndianRupee, Package, Percent, ShoppingBag } from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { catalogApi, sellerApi } from "../api/services";
import { DashboardSkeleton } from "../components/ui/Skeleton";
import StatsCard from "../components/ui/StatsCard";
import { formatDate, formatINR, statusBadgeClass } from "../utils/format";

export default function SellerDashboardPage() {
  const [tab, setTab] = useState("products");
  const [vendor, setVendor] = useState(null);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    category_id: "",
    name: "",
    description: "",
    price: "",
    stock_quantity: "",
    is_active: true,
  });

  const loadData = async () => {
    try {
      const [vProfile, cats, prods, ords, earn] = await Promise.all([
        sellerApi.getProfile(),
        catalogApi.listCategories(),
        sellerApi.listProducts(),
        sellerApi.listOrders(),
        sellerApi.getEarnings(),
      ]);
      setVendor(vProfile);
      setCategories(cats);
      setProducts(prods);
      setOrders(ords);
      setEarnings(earn);
      if (cats.length > 0 && !form.category_id) {
        setForm((f) => ({ ...f, category_id: String(cats[0].id) }));
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load seller data."));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      category_id: categories[0] ? String(categories[0].id) : "",
      name: "",
      description: "",
      price: "",
      stock_quantity: "",
      is_active: true,
    });
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    const payload = {
      category_id: Number(form.category_id),
      name: form.name,
      description: form.description || null,
      price: Number(form.price),
      stock_quantity: Number(form.stock_quantity),
      is_active: form.is_active,
    };

    try {
      if (editingId) {
        await sellerApi.updateProduct(editingId, payload);
        setFeedback("Product updated.");
      } else {
        await sellerApi.createProduct(payload);
        setFeedback("Product created.");
      }
      resetForm();
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to save product."));
    }
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({
      category_id: String(p.category_id),
      name: p.name,
      description: p.description || "",
      price: String(p.price),
      stock_quantity: String(p.stock_quantity),
      is_active: p.is_active,
    });
    setTab("products");
  };

  const handleDelete = async (id) => {
    setError("");
    setFeedback("");
    try {
      await sellerApi.deleteProduct(id);
      setFeedback("Product deleted.");
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete product."));
    }
  };

  const handleOrderStatus = async (itemId, newStatus) => {
    setError("");
    setFeedback("");
    try {
      await sellerApi.updateOrderItemStatus(itemId, newStatus);
      setFeedback(`Order item #${itemId} updated to ${newStatus}.`);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update order status."));
    }
  };

  if (!vendor) return <DashboardSkeleton />;

  const isApproved = vendor.status === "approved";
  const totalStock = products.reduce((sum, p) => sum + Number(p.stock_quantity || 0), 0);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{vendor.store_name}</h1>
          <p className="text-sm text-slate-600">{vendor.description || "Seller Dashboard"}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600">Account Status:</span>
          <span className={`text-xs px-3 py-1 rounded-full border uppercase font-semibold ${statusBadgeClass(vendor.status)}`}>
            {vendor.status}
          </span>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Listed Products"
          value={products.length}
          subtitle={`${totalStock} total units in stock`}
          icon={Package}
        />
        <StatsCard
          title="Order Items"
          value={orders.length}
          subtitle="Customer line items for your store"
          icon={ShoppingBag}
        />
        <StatsCard
          title="Gross Sales"
          value={formatINR(earnings?.gross_sales || 0)}
          subtitle={`Platform fee: ${formatINR(earnings?.total_commission || 0)}`}
          icon={IndianRupee}
        />
        <StatsCard
          title="Pending Payout"
          value={formatINR(earnings?.pending_settlement || 0)}
          accentClass="text-amber-700"
          subtitle={`Settled: ${formatINR(earnings?.settled_amount || 0)}`}
          icon={Clock}
        />
      </div>

      {!isApproved && (
        <div className="p-4 rounded bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          Your vendor account is currently <strong>{vendor.status}</strong>. An administrator must approve your store before you can publish products.
        </div>
      )}

      {error && (
        <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}
      {feedback && (
        <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{feedback}</div>
      )}

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {["products", "orders", "earnings"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded text-sm font-medium capitalize ${
              tab === t ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "products" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleProductSubmit}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 h-fit"
          >
            <h2 className="font-bold text-lg">{editingId ? "Edit Product" : "Add New Product"}</h2>

            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Product Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Price (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Stock</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.stock_quantity}
                  onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Active in storefront
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!isApproved}
                className="flex-1 py-2 rounded bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-40"
              >
                {editingId ? "Update Product" : "Add Product"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 rounded border border-slate-300 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-slate-600">{p.category_name}</td>
                    <td className="p-3">{formatINR(p.price)}</td>
                    <td className="p-3">{p.stock_quantity}</td>
                    <td className="p-3">{p.is_active ? "Active" : "Hidden"}</td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => startEdit(p)} className="text-blue-600 hover:underline">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(p.id)} className="text-rose-600 hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-slate-500">
                      No products yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Product</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Subtotal</th>
                <th className="p-3">Your Payable</th>
                <th className="p-3">Date</th>
                <th className="p-3">Item Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {orders.map((item) => (
                <tr key={item.id}>
                  <td className="p-3 font-medium">#{item.order_id}</td>
                  <td className="p-3">{item.product_name_snapshot}</td>
                  <td className="p-3">{item.quantity}</td>
                  <td className="p-3">{formatINR(item.subtotal)}</td>
                  <td className="p-3">{formatINR(item.vendor_payable)}</td>
                  <td className="p-3 text-xs text-slate-500">{formatDate(item.order_created_at)}</td>
                  <td className="p-3">
                    <select
                      value={item.status}
                      onChange={(e) => handleOrderStatus(item.id, e.target.value)}
                      className="px-2 py-1 border border-slate-300 rounded text-xs"
                    >
                      {["pending", "confirmed", "shipped", "delivered", "cancelled"].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500">
                    No customer orders for your store yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "earnings" && earnings && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              title="Gross Sales"
              value={formatINR(earnings.gross_sales)}
              subtitle={`${earnings.total_items_sold} item(s) sold`}
              icon={IndianRupee}
            />
            <StatsCard
              title="Platform Commission"
              value={formatINR(earnings.total_commission)}
              subtitle="10% marketplace fee"
              icon={Percent}
            />
            <StatsCard
              title="Pending Settlement"
              value={formatINR(earnings.pending_settlement)}
              accentClass="text-amber-700"
              subtitle="Awaiting admin payout"
              icon={Clock}
            />
            <StatsCard
              title="Settled Amount"
              value={formatINR(earnings.settled_amount)}
              accentClass="text-emerald-700"
              subtitle="Completed payouts"
              icon={CheckCircle2}
            />
          </div>
        </div>
      )}
    </div>
  );
}
