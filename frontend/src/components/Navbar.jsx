import { Link, useNavigate } from "react-router-dom";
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
    <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="font-bold text-lg text-slate-900">
            B-Power Marketplace
          </Link>
          <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
            <Link to="/" className="hover:text-slate-900">
              Products
            </Link>
            {user?.role === "customer" && (
              <>
                <Link to="/cart" className="hover:text-slate-900">
                  Cart ({cart.total_items || 0})
                </Link>
                <Link to="/orders" className="hover:text-slate-900">
                  My Orders
                </Link>
              </>
            )}
            {user?.role === "seller" && (
              <Link to="/seller" className="hover:text-slate-900">
                Seller Dashboard
              </Link>
            )}
            {user?.role === "admin" && (
              <Link to="/admin" className="hover:text-slate-900">
                Admin Panel
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              <span className="text-slate-600 hidden sm:inline">
                {user.full_name}{" "}
                <span className="text-xs uppercase px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                  {user.role}
                </span>
              </span>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-1.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-3 py-1.5 rounded bg-slate-900 text-white hover:bg-slate-800"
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
