import { Link } from "react-router-dom";
import { Package, ShoppingCart, Store } from "lucide-react";
import { formatINR } from "../../utils/format";

/**
 * Product card adapted from 21st.dev Product Listing Card (id: 28227).
 * Strictly presentation-only: receives backend product data and callbacks.
 */
export default function ProductCard({ product, canAddToCart, onAddToCart }) {
  const inStock = product.stock_quantity > 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-shadow duration-200 hover:shadow-md">
      <div className="p-4 flex-1 flex flex-col gap-3">
        {/* Visual header / placeholder when image_url is not set */}
        <Link
          to={`/products/${product.id}`}
          className="aspect-[4/3] w-full rounded-lg bg-slate-100 border border-slate-200/70 overflow-hidden flex items-center justify-center relative group"
        >
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-slate-400">
              <Package className="w-8 h-8" />
              <span className="text-[11px] font-medium uppercase tracking-wider">
                {product.category_name}
              </span>
            </div>
          )}
          <span
            className={`absolute top-2 right-2 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
              inStock
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            }`}
          >
            {inStock ? `${product.stock_quantity} in stock` : "Out of stock"}
          </span>
        </Link>

        <div className="flex-1 flex flex-col">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
            <Store className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium text-slate-700 truncate">{product.vendor_name}</span>
          </div>

          <Link
            to={`/products/${product.id}`}
            className="font-semibold text-base text-slate-900 hover:text-slate-700 line-clamp-1"
          >
            {product.name}
          </Link>

          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
            {product.description || "Verified marketplace item."}
          </p>

          <div className="mt-auto pt-3 flex items-baseline justify-between">
            <span className="text-lg font-bold text-slate-900">{formatINR(product.price)}</span>
            <span className="text-xs text-slate-400">{product.category_name}</span>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-0 flex items-center gap-2">
        <Link
          to={`/products/${product.id}`}
          className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-center"
        >
          Details
        </Link>
        {canAddToCart && (
          <button
            type="button"
            onClick={() => onAddToCart(product.id)}
            disabled={!inStock}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Add to Cart
          </button>
        )}
      </div>
    </div>
  );
}
