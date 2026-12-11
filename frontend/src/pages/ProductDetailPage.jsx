import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { catalogApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatINR } from "../utils/format";

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setLoading(true);
    catalogApi
      .getProduct(id)
      .then(setProduct)
      .catch((err) => setError(getApiErrorMessage(err, "Product not found.")))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAdd = async () => {
    setFeedback("");
    setError("");
    try {
      await addToCart(product.id, quantity);
      setFeedback("Added to cart.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to add to cart."));
    }
  };

  if (loading) return <p className="text-slate-500 text-sm">Loading product...</p>;
  if (error && !product) return <p className="text-rose-600 text-sm">{error}</p>;

  return (
    <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-lg p-6 space-y-4">
      <Link to="/" className="text-sm text-slate-600 hover:underline">
        ← Back to Catalog
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">
            {product.category_name} • Sold by <span className="font-semibold">{product.vendor_name}</span>
          </p>
          <h1 className="text-2xl font-bold mt-1">{product.name}</h1>
        </div>
        <p className="text-2xl font-bold text-slate-900">{formatINR(product.price)}</p>
      </div>

      <p className="text-slate-700 text-sm leading-relaxed">
        {product.description || "No description provided."}
      </p>

      <p className="text-sm font-medium">
        Availability:{" "}
        <span className={product.stock_quantity > 0 ? "text-emerald-700" : "text-rose-600"}>
          {product.stock_quantity > 0 ? `${product.stock_quantity} units in stock` : "Out of stock"}
        </span>
      </p>

      {feedback && (
        <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {user?.role === "customer" ? (
        <div className="flex items-center gap-3 pt-2">
          <input
            type="number"
            min={1}
            max={Math.max(1, product.stock_quantity)}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
            className="w-20 px-3 py-2 border border-slate-300 rounded text-sm"
          />
          <button
            onClick={handleAdd}
            disabled={product.stock_quantity <= 0}
            className="px-4 py-2 rounded bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-40"
          >
            Add to Cart
          </button>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          {user ? "Switch to a customer account to purchase." : "Sign in as a customer to add items to cart."}
        </p>
      )}
    </div>
  );
}
