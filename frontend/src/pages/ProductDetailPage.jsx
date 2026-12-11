import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, ChevronRight, Lock, Package, ShieldCheck, Store, Truck } from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { catalogApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatINR } from "../utils/format";

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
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

  const handleAddToCart = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setFeedback("");
    setError("");
    try {
      await addToCart(product.id, quantity);
      setFeedback(`Added ${quantity} item(s) to cart.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to add to cart."));
    }
  };

  const handleOrderNow = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setFeedback("");
    setError("");
    try {
      await addToCart(product.id, quantity);
      navigate("/cart");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to proceed to checkout."));
    }
  };

  if (loading) return <p className="text-slate-500 text-sm">Loading product...</p>;
  if (error && !product) return <p className="text-rose-600 text-sm">{error}</p>;

  const inStock = product.stock_quantity > 0;
  const maxQty = Math.min(10, Math.max(1, product.stock_quantity));
  const showBuyBox = !user || user.role === "customer";

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link to="/" className="hover:text-slate-900 hover:underline">
          All Products
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to={`/?category=${product.category_id}`} className="hover:text-slate-900 hover:underline">
          {product.category_name}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-800 font-medium truncate">{product.name}</span>
      </nav>

      {/* 3-Column Amazon-Inspired Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Image / Visual */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-center aspect-square">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-contain rounded-lg"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-slate-400">
              <div className="p-6 rounded-2xl bg-slate-100 border border-slate-200">
                <Package className="w-16 h-16 text-slate-500" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {product.category_name}
              </span>
            </div>
          )}
        </div>

        {/* Center: Details & Highlights */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-100 pb-4 space-y-1.5">
            <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
            <p className="text-xs text-slate-600 inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Sold by <span className="font-semibold text-sky-700">{product.vendor_name}</span>
              </span>
            </p>
          </div>

          <div className="border-b border-slate-100 pb-4">
            <p className="text-3xl font-bold text-slate-900">{formatINR(product.price)}</p>
            <p className="text-xs text-slate-500 mt-1">Inclusive of all taxes</p>
          </div>

          {/* Service Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-100 pb-4 text-center text-[11px] text-slate-600">
            <div className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-slate-50">
              <ShieldCheck className="w-5 h-5 text-slate-700" />
              <span>Verified Vendor</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-slate-50">
              <Truck className="w-5 h-5 text-slate-700" />
              <span>Split Delivery</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-slate-50">
              <CheckCircle2 className="w-5 h-5 text-slate-700" />
              <span>Quality Assured</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 p-2 rounded-lg bg-slate-50">
              <Lock className="w-5 h-5 text-slate-700" />
              <span>Simulated Pay</span>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">About this item</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {product.description || "No additional description provided by the seller."}
            </p>
          </div>

          {/* Item Details Table */}
          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-2">Item Details</h3>
            <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
              <dt className="text-slate-500">Category</dt>
              <dd className="text-slate-900 font-medium">{product.category_name}</dd>
              <dt className="text-slate-500">Vendor Store</dt>
              <dd className="text-slate-900 font-medium">{product.vendor_name}</dd>
              <dt className="text-slate-500">Stock Available</dt>
              <dd className="text-slate-900 font-medium">{product.stock_quantity} unit(s)</dd>
              <dt className="text-slate-500">Product ID</dt>
              <dd className="text-slate-900 font-medium">#{product.id}</dd>
            </dl>
          </div>
        </div>

        {/* Right: Amazon-Style Buy Box */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <p className="text-2xl font-bold text-slate-900">{formatINR(product.price)}</p>
            <p className="text-xs text-slate-500 mt-1">Delivery across India (INR)</p>
          </div>

          <p className={`text-sm font-semibold ${inStock ? "text-emerald-700" : "text-rose-600"}`}>
            {inStock ? `In Stock (${product.stock_quantity} left)` : "Currently Out of Stock"}
          </p>

          {feedback && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              {feedback}
            </div>
          )}
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          {showBuyBox ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="qty-select" className="text-slate-700 font-medium">
                  Quantity:
                </label>
                <select
                  id="qty-select"
                  value={quantity}
                  disabled={!inStock}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg bg-slate-50 text-sm"
                >
                  {Array.from({ length: maxQty }, (_, idx) => idx + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock}
                className="w-full py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Add to Cart
              </button>

              <button
                type="button"
                onClick={handleOrderNow}
                disabled={!inStock}
                className="w-full py-2.5 rounded-full bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Buy Now
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Sign in with a Customer account to purchase items.
            </p>
          )}

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Ships from</span>
              <span className="font-medium">B-Power Marketplace</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Sold by</span>
              <span className="font-medium">{product.vendor_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Payment</span>
              <span className="font-medium">Simulated Secure</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
