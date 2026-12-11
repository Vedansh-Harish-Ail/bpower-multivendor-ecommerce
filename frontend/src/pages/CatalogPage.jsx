import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { catalogApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatINR } from "../utils/format";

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Marketplace Catalog</h1>
          <p className="text-sm text-slate-600">{total} active products from approved vendors</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="px-3 py-2 border border-slate-300 rounded bg-white text-sm w-56"
          />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded bg-white text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded bg-slate-100 border border-slate-300 text-sm text-slate-800">
          {feedback}
        </div>
      )}

      {loading ? (
        <p className="text-slate-500 text-sm">Loading products...</p>
      ) : products.length === 0 ? (
        <p className="text-slate-500 text-sm">No products match your filter.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => (
            <div
              key={product.id}
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>{product.category_name}</span>
                  <span>By {product.vendor_name}</span>
                </div>
                <Link
                  to={`/products/${product.id}`}
                  className="font-semibold text-base text-slate-900 hover:underline block"
                >
                  {product.name}
                </Link>
                <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                  {product.description || "No description provided."}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{formatINR(product.price)}</p>
                  <p className="text-xs text-slate-500">
                    {product.stock_quantity > 0 ? `${product.stock_quantity} in stock` : "Out of stock"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/products/${product.id}`}
                    className="px-2.5 py-1.5 text-xs rounded border border-slate-300 hover:bg-slate-50"
                  >
                    Details
                  </Link>
                  {user?.role === "customer" && (
                    <button
                      onClick={() => handleAddToCart(product.id)}
                      disabled={product.stock_quantity <= 0}
                      className="px-3 py-1.5 text-xs rounded bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40"
                    >
                      Add to Cart
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
