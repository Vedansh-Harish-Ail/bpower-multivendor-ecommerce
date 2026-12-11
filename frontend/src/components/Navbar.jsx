import { Link, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Package, ShieldCheck, ShoppingBag, ShoppingCart, Store } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-20">
      <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="inline-flex items-center gap-2 font-bold text-lg text-slate-900">
            <span className="p-1.5 rounded-lg bg-slate-900 text-white">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <span>B-Power Marketplace</span>
          </Link>

          <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
            <Link to="/" className="inline-flex items-center gap-1.5 hover:text-slate-900">
              <Package className="w-4 h-4" />
              <span>Products</span>
            </Link>
            {user?.role === "customer" && (
              <>
                <Link to="/cart" className="inline-flex items-center gap-1.5 hover:text-slate-900">
                  <ShoppingCart className="w-4 h-4" />
                  <span>Cart</span>
                  <span className="px-1.5 py-0.5 text-xs rounded-full bg-slate-900 text-white">
                    {cart.total_items || 0}
                  </span>
                </Link>
                <Link to="/orders" className="hover:text-slate-900">
                  My Orders
                </Link>
              </>
            )}
            {user?.role === "seller" && (
              <Link to="/seller" className="inline-flex items-center gap-1.5 hover:text-slate-900">
                <Store className="w-4 h-4" />
                <span>Seller Dashboard</span>
              </Link>
            )}
            {user?.role === "admin" && (
              <Link to="/admin" className="inline-flex items-center gap-1.5 hover:text-slate-900">
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Panel</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              <span className="text-slate-600 hidden sm:inline-flex items-center gap-2">
                <span>{user.full_name}</span>
                <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
                  {user.role}
                </span>
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-medium"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 font-medium"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
