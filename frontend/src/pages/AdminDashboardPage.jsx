import { useEffect, useState } from "react";
import { BarChart2, IndianRupee, ShoppingBag, Store } from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { adminApi } from "../api/services";
import { DashboardSkeleton } from "../components/ui/Skeleton";
import StatsCard from "../components/ui/StatsCard";
import { formatDate, formatINR, statusBadgeClass } from "../utils/format";

export default function AdminDashboardPage() {
  const [tab, setTab] = useState("vendors");
  const [stats, setStats] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [catForm, setCatForm] = useState({ name: "", description: "" });
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadAll = async () => {
    try {
      const [s, v, c, p, o, comm, cust] = await Promise.all([
        adminApi.getStats(),
        adminApi.listVendors(),
        adminApi.listCategories(),
        adminApi.listProducts(),
        adminApi.listOrders(),
        adminApi.listCommissions(),
        adminApi.listUsers("customer"),
      ]);
      setStats(s);
      setVendors(v);
      setCategories(c);
      setProducts(p);
      setOrders(o);
      setCommissions(comm);
      setCustomers(cust);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load admin data."));
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleVendorAction = async (id, action) => {
    setError("");
    setFeedback("");
    try {
      if (action === "approve") await adminApi.approveVendor(id);
      else await adminApi.rejectVendor(id);
      setFeedback(`Vendor #${id} ${action}d.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Action failed."));
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");
    try {
      await adminApi.createCategory(catForm);
      setCatForm({ name: "", description: "" });
      setFeedback("Category created.");
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not create category."));
    }
  };

  const handleToggleProduct = async (product) => {
    setError("");
    try {
      await adminApi.toggleProductStatus(product.id, !product.is_active);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not update product."));
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    setError("");
    try {
      await adminApi.updateOrderStatus(orderId, status);
      setFeedback(`Order #${orderId} updated.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not update order status."));
    }
  };

  const handleSettle = async (commissionId) => {
    setError("");
    try {
      await adminApi.settleCommission(commissionId);
      setFeedback(`Commission #${commissionId} marked settled.`);
      await loadAll();
    } catch (err) {
      setError(getApiErrorMessage(err, "Settlement failed."));
    }
  };

  if (!stats && !error) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Administrator Dashboard</h1>
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Administrator Dashboard</h1>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Vendors"
            value={stats.total_vendors}
            icon={Store}
            rows={[
              { label: "Approved:", value: stats.approved_vendors },
              { label: "Pending Approval:", value: stats.pending_vendors },
            ]}
          />
          <StatsCard
            title="Catalog & Orders"
            value={stats.total_orders}
            subtitle="Total customer orders"
            icon={ShoppingBag}
            rows={[
              { label: "Products:", value: stats.total_products },
              { label: "Customers:", value: stats.total_customers },
            ]}
          />
          <StatsCard
            title="Gross Merchandise Value"
            value={formatINR(stats.gross_merchandise_value)}
            subtitle="Total marketplace sales"
            icon={IndianRupee}
          />
          <StatsCard
            title="Platform Commission"
            value={formatINR(stats.total_platform_commission)}
            accentClass="text-emerald-700"
            icon={BarChart2}
            rows={[
              { label: "Pending Payouts:", value: formatINR(stats.pending_vendor_settlements) },
            ]}
          />
        </div>
      )}

      {error && (
        <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}
      {feedback && (
        <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{feedback}</div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {["vendors", "categories", "products", "orders", "commissions", "customers"].map((t) => (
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

      {tab === "vendors" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-3">Store Name</th>
                <th className="p-3">Description</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {vendors.map((v) => (
                <tr key={v.id}>
                  <td className="p-3 font-medium">{v.store_name}</td>
                  <td className="p-3 text-slate-600">{v.description || "-"}</td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-0.5 rounded border capitalize ${statusBadgeClass(v.status)}`}>
                      {v.status}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      onClick={() => handleVendorAction(v.id, "approve")}
                      className="px-2.5 py-1 text-xs rounded bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleVendorAction(v.id, "reject")}
                      className="px-2.5 py-1 text-xs rounded bg-rose-600 text-white hover:bg-rose-700"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "categories" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateCategory}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 h-fit"
          >
            <h2 className="font-bold">Add Category</h2>
            <input
              type="text"
              required
              placeholder="Category Name"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
            <button type="submit" className="w-full py-2 rounded bg-slate-900 text-white text-sm font-medium">
              Create Category
            </button>
          </form>

          <div className="md:col-span-2 bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Slug</th>
                  <th className="p-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-medium">{c.name}</td>
                    <td className="p-3 text-slate-500">{c.slug}</td>
                    <td className="p-3 text-slate-600">{c.description || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-3">Product</th>
                <th className="p-3">Vendor</th>
                <th className="p-3">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-medium">{p.name}</td>
                  <td className="p-3">{p.vendor_name}</td>
                  <td className="p-3">{p.category_name}</td>
                  <td className="p-3">{formatINR(p.price)}</td>
                  <td className="p-3">{p.stock_quantity}</td>
                  <td className="p-3">{p.is_active ? "Active" : "Inactive"}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleToggleProduct(p)}
                      className="text-xs px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                    >
                      {p.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "orders" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Items / Vendors</th>
                <th className="p-3">Total</th>
                <th className="p-3">Date</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-medium">#{o.id}</td>
                  <td className="p-3">
                    {o.items.length} items across {o.vendor_groups.length} vendor(s)
                  </td>
                  <td className="p-3 font-medium">{formatINR(o.total_amount)}</td>
                  <td className="p-3 text-xs text-slate-500">{formatDate(o.created_at)}</td>
                  <td className="p-3">
                    <select
                      value={o.status}
                      onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                      className="px-2 py-1 border border-slate-300 rounded text-xs"
                    >
                      {["pending", "processing", "completed", "cancelled"].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "commissions" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">Vendor ID</th>
                <th className="p-3">Gross</th>
                <th className="p-3">Fee (10%)</th>
                <th className="p-3">Vendor Payable</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {commissions.map((c) => (
                <tr key={c.id}>
                  <td className="p-3">#{c.id}</td>
                  <td className="p-3">Vendor #{c.vendor_id}</td>
                  <td className="p-3">{formatINR(c.gross_amount)}</td>
                  <td className="p-3">{formatINR(c.commission_amount)}</td>
                  <td className="p-3 font-medium">{formatINR(c.vendor_payable)}</td>
                  <td className="p-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded border capitalize ${statusBadgeClass(c.settlement_status)}`}
                    >
                      {c.settlement_status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    {c.settlement_status === "pending" && (
                      <button
                        onClick={() => handleSettle(c.id)}
                        className="px-2.5 py-1 text-xs rounded bg-slate-900 text-white hover:bg-slate-800"
                      >
                        Settle Payout
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {commissions.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500">
                    No commission records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "customers" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {customers.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-medium">{u.full_name}</td>
                  <td className="p-3 text-slate-600">{u.email}</td>
                  <td className="p-3 text-xs text-slate-500">{formatDate(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
