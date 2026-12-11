import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { catalogApi } from "../api/services";
import ProductCard from "../components/ui/ProductCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function CatalogPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") || "";
  const selectedCategory = searchParams.get("category") || "";

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");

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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {search ? `Results for "${search}"` : "Marketplace Catalog"}
          </h1>
          <p className="text-xs text-slate-500">
            Showing {total} active product(s) from approved vendors
          </p>
        </div>

        {(search || selectedCategory) && (
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 underline self-start sm:self-auto cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500 text-sm">Loading products...</p>
      ) : products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500 text-sm">
          No products match your search or category filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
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
