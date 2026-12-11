import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ShieldCheck, Store, Truck } from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { catalogApi } from "../api/services";
import ProductCard from "../components/ui/ProductCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function CatalogPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    catalogApi.listCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (selectedCategory) params.category_id = Number(selectedCategory);

    catalogApi
      .listProducts(params)
      .then((res) => {
        setProducts(res.items);
        setTotal(res.total);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, selectedCategory]);

  const handleAddToCart = async (productId) => {
    setFeedback("");
    try {
      await addToCart(productId, 1);
      setFeedback("Added to cart.");
    } catch (err) {
      setFeedback(getApiErrorMessage(err, "Could not add to cart."));
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Storefront Banner */}
      <section className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-white/10 text-slate-200">
            <Store className="w-3.5 h-3.5" />
            Multi-Vendor Marketplace
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Everyday Essentials from Verified Sellers
          </h1>
          <p className="text-sm text-slate-300">
            Browse {total} active products across approved stores, split orders automatically by vendor, and track every item.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-slate-300">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Admin-Approved Vendors</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5">
            <Truck className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Vendor-Wise Order Tracking</span>
          </div>
          {!user && (
            <Link
              to="/register"
              className="px-4 py-2.5 rounded-xl bg-white text-slate-900 font-semibold hover:bg-slate-100"
            >
              Become a Seller / Customer
            </Link>
          )}
        </div>
      </section>

      {/* Search + Category Pills */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              selectedCategory === ""
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(String(c.id))}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                selectedCategory === String(c.id)
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500 text-sm">Loading products...</p>
      ) : products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500 text-sm">
          No products match your search or category filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              canAddToCart={user?.role === "customer"}
              onAddToCart={handleAddToCart}
            />
          ))}
        </div>
      )}
    </div>
  );
}
