import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { LogOut, MapPin, Search, ShieldCheck, ShoppingBag, ShoppingCart, Store } from "lucide-react";
import { catalogApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isSellerOrAdmin = user?.role === "seller" || user?.role === "admin";
  const isOnCatalog = location.pathname === "/" || location.pathname.startsWith("/products");
  const dashboardPath = user?.role === "admin" ? "/admin" : "/seller";

  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [selectedCat, setSelectedCat] = useState(searchParams.get("category") || "");

  useEffect(() => {
    catalogApi.listCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setSearchTerm(searchParams.get("search") || "");
    setSelectedCat(searchParams.get("category") || "");
  }, [searchParams]);

  const applyCatalogFilter = (nextSearch, nextCat) => {
    const params = new URLSearchParams();
    if (nextSearch.trim()) params.set("search", nextSearch.trim());
    if (nextCat) params.set("category", nextCat);
    const qs = params.toString();
    navigate(qs ? `/?${qs}` : "/");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    applyCatalogFilter(searchTerm, selectedCat);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-30 shadow-sm">
      {/* Top Tier: Brand, Search, Account, Orders, Cart */}
      <div className="bg-slate-950 text-white">
        <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center gap-4">
          {/* Brand */}
          <Link to="/" className="inline-flex items-center gap-2 shrink-0 hover:opacity-90">
            <span className="p-1.5 rounded-lg bg-amber-400 text-slate-950">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <span className="font-bold text-lg tracking-tight">
              B-Power<span className="text-amber-400">.in</span>
            </span>
          </Link>

          {/* Location hint (desktop) */}
          <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-300 shrink-0 pl-2">
            <MapPin className="w-4 h-4 text-slate-400" />
            <div className="leading-tight">
              <p className="text-[10px] text-slate-400">Delivering across</p>
              <p className="font-semibold text-white">India (INR)</p>
            </div>
          </div>

          {/* Integrated Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center h-10 max-w-3xl mx-auto">
            <select
              value={selectedCat}
              onChange={(e) => {
                setSelectedCat(e.target.value);
                applyCatalogFilter(searchTerm, e.target.value);
              }}
              aria-label="Category filter"
              className="hidden sm:block h-full px-2.5 bg-slate-100 text-slate-800 text-xs font-medium rounded-l-lg border-r border-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="">All</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search B-Power.in products..."
              className="flex-1 h-full px-3.5 bg-white text-slate-900 text-sm focus:outline-none sm:rounded-none rounded-l-lg"
            />
            <button
              type="submit"
              aria-label="Search"
              className="h-full px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-r-lg flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* Right Account & Cart Controls */}
          <div className="flex items-center gap-4 text-xs shrink-0">
            {user ? (
              <>
                <div className="hidden md:block leading-tight">
                  <p className="text-[11px] text-slate-300">Hello, {user.full_name.split(" ")[0]}</p>
                  <p className="font-semibold uppercase text-amber-400">{user.role}</p>
                </div>

                {user.role === "customer" && (
                  <>
                    <Link to="/orders" className="hidden sm:block leading-tight hover:text-amber-300">
                      <p className="text-[11px] text-slate-300">Returns</p>
                      <p className="font-semibold">& Orders</p>
                    </Link>
                    <Link
                      to="/cart"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-800"
                    >
                      <div className="relative">
                        <ShoppingCart className="w-5 h-5" />
                        <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center justify-center">
                          {cart.total_items || 0}
                        </span>
                      </div>
                      <span className="font-semibold hidden sm:inline">Cart</span>
                    </Link>
                  </>
                )}

                {user.role === "seller" && (
                  <Link
                    to="/seller"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold"
                  >
                    <Store className="w-4 h-4 text-amber-400" />
                    <span>Seller Hub</span>
                  </Link>
                )}

                {user.role === "admin" && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>Admin Panel</span>
                  </Link>
                )}

                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="leading-tight hover:text-amber-300">
                  <p className="text-[11px] text-slate-300">Hello, sign in</p>
                  <p className="font-semibold">Account & Login</p>
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-block px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold"
                >
                  Register
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-800"
                >
                  <ShoppingCart className="w-5 h-5" />
                  <span className="font-semibold hidden sm:inline">Cart</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tier: Category Strip for Customers/Guests, or Products + Dashboard for Seller/Admin */}
      <div className="bg-slate-800 text-slate-100 border-b border-slate-700">
        <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-10 h-10 flex items-center gap-5 overflow-x-auto text-xs font-medium whitespace-nowrap">
          {isSellerOrAdmin ? (
            <>
              <Link
                to={dashboardPath}
                className={`hover:text-amber-300 ${
                  !isOnCatalog ? "text-amber-300 font-semibold" : ""
                }`}
              >
                Dashboard
              </Link>
              <Link
                to="/"
                className={`hover:text-amber-300 ${
                  isOnCatalog && !selectedCat && !searchTerm ? "text-amber-300 font-semibold" : ""
                }`}
              >
                Products
              </Link>
              {isOnCatalog &&
                categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => applyCatalogFilter(searchTerm, String(c.id))}
                    className={`hover:text-amber-300 cursor-pointer ${
                      selectedCat === String(c.id) ? "text-amber-300 font-semibold" : ""
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => applyCatalogFilter("", "")}
                className={`hover:text-amber-300 cursor-pointer ${
                  selectedCat === "" && !searchTerm ? "text-amber-300 font-semibold" : ""
                }`}
              >
                All Products
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => applyCatalogFilter(searchTerm, String(c.id))}
                  className={`hover:text-amber-300 cursor-pointer ${
                    selectedCat === String(c.id) ? "text-amber-300 font-semibold" : ""
                  }`}
                >
                  {c.name}
                </button>
              ))}
              {!user && (
                <Link to="/register" className="ml-auto text-amber-300 hover:underline">
                  Sell on B-Power
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
