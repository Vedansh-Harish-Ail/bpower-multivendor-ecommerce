import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { catalogApi } from "../api/services";
import ProductCard from "../components/ui/ProductCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function CatalogPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();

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
    if (!user) {
      navigate("/login");
      return;
    }
    setFeedback("");
    try {
      await addToCart(productId, 1);
      setFeedback("Added to cart.");
    } catch (err) {
      setFeedback(getApiErrorMessage(err, "Could not add to cart."));
    }
  };

  const handleOrderNow = async (productId) => {
    if (!user) {
      navigate("/login");
      return;
    }
    setFeedback("");
    try {
      await addToCart(productId, 1);
      navigate("/cart");
    } catch (err) {
      setFeedback(getApiErrorMessage(err, "Could not proceed to order."));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Marketplace Catalog</h1>
          <p className="text-sm text-slate-500">
            {total} active products from approved vendors
          </p>
        </div>
      </div>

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
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              showBuyActions={!user || user.role === "customer"}
              onAddToCart={handleAddToCart}
              onOrderNow={handleOrderNow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
