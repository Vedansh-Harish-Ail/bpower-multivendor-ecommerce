import { Link } from "react-router-dom";
import { ShoppingCart, Store, Zap } from "lucide-react";
import { formatINR } from "../../utils/format";

const FALLBACK_IMAGE = "https://cdn.dummyjson.com/product-images/groceries/honey-jar/thumbnail.webp";

/**
 * Product card adapted from 21st.dev Product Listing Card (id: 28227).
 * Strictly presentation-only: receives backend product data and callbacks.
 */
export default function ProductCard({ product, showBuyActions, onAddToCart, onOrderNow }) {
  const inStock = product.stock_quantity > 0;
  const imgSrc = product.image_url || FALLBACK_IMAGE;

  return (
    <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-shadow duration-200 hover:shadow-md hover:border-slate-300">
      <div className="p-4 flex-1 flex flex-col gap-3">
        <Link
          to={`/products/${product.id}`}
          className="aspect-[4/3] w-full rounded-lg bg-white border border-slate-200/80 overflow-hidden flex items-center justify-center relative group p-2"
        >
          <img
            src={imgSrc}
            alt={product.name}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />

          <span
            className={`absolute top-2 right-2 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border backdrop-blur-sm ${
              inStock
                ? "bg-emerald-50/95 text-emerald-700 border-emerald-200"
                : "bg-rose-50/95 text-rose-700 border-rose-200"
            }`}
          >
            {inStock ? `${product.stock_quantity} in stock` : "Out of stock"}
          </span>
        </Link>

        <div className="flex-1 flex flex-col">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700 truncate">
              <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {product.vendor_name}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
              {product.category_name}
            </span>
          </div>

          <Link
            to={`/products/${product.id}`}
            className="font-semibold text-base text-slate-900 hover:text-slate-700 line-clamp-1"
          >
            {product.name}
          </Link>

          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
            {product.description || "Verified marketplace item."}
          </p>

          <div className="mt-auto pt-3 flex items-baseline justify-between border-t border-slate-100">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              {formatINR(product.price)}
            </span>
            <span className="text-[11px] text-slate-400">Incl. all taxes</span>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-0 flex items-center gap-2">
        {showBuyActions ? (
          <>
            <button
              type="button"
              onClick={() => onAddToCart(product.id)}
              disabled={!inStock}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              onClick={() => onOrderNow(product.id)}
              disabled={!inStock}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Order Now</span>
            </button>
          </>
        ) : (
          <Link
            to={`/products/${product.id}`}
            className="w-full inline-flex items-center justify-center px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            View Details
          </Link>
        )}
      </div>
    </article>
  );
}
