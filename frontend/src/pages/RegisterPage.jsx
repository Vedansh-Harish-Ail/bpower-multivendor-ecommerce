import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, ShoppingBag, Store, User } from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { authApi } from "../api/services";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState("customer");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    store_name: "",
    description: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      if (accountType === "customer") {
        await authApi.registerCustomer({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
        });
        setSuccess("Customer account created! Redirecting to sign in...");
      } else {
        await authApi.registerVendor({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          store_name: form.store_name,
          description: form.description,
        });
        setSuccess("Vendor registration submitted (pending admin approval). Redirecting...");
      }
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setError(getApiErrorMessage(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-2">
        {/* Left brand panel */}
        <div className="bg-slate-900 text-white p-8 lg:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-white/10">
                <ShoppingBag className="w-5 h-5" />
              </span>
              <span className="font-bold text-lg">B-Power Marketplace</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {accountType === "customer"
                ? "Shop across verified multi-vendor stores"
                : "Launch your store on B-Power Marketplace"}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {accountType === "customer"
                ? "Create a customer account to browse products, build multi-vendor carts, and track vendor-wise order fulfillment."
                : "Register as a seller to list products, manage stock, and track your earnings. New stores are reviewed and approved by an administrator."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="font-semibold text-white mb-1">For Customers</p>
              <p>Single checkout across multiple stores with instant order splitting.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="font-semibold text-white mb-1">For Vendors</p>
              <p>Dedicated inventory, order fulfillment, and transparent 10% commission tracking.</p>
            </div>
          </div>
        </div>

        {/* Right sign-up form */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-5">
            <h2 className="text-2xl font-bold text-slate-900">Create Account</h2>
            <p className="text-sm text-slate-500 mt-1">Choose your account type to get started.</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-5">
            <button
              type="button"
              onClick={() => setAccountType("customer")}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                accountType === "customer"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <User className="w-4 h-4" />
              Customer
            </button>
            <button
              type="button"
              onClick={() => setAccountType("seller")}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                accountType === "seller"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <Store className="w-4 h-4" />
              Seller / Vendor
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Aarav Sharma"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Password <span className="text-xs text-slate-400">(min 6 chars)</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {accountType === "seller" && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Store Name</label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={form.store_name}
                      onChange={(e) => setForm({ ...form, store_name: e.target.value })}
                      placeholder="FreshMart"
                      className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Store Description</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="What products does your store sell?"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? "Creating account..."
                : accountType === "customer"
                ? "Register Customer"
                : "Submit Vendor Application"}
            </button>
          </form>

          <p className="mt-5 text-sm text-slate-600 text-center">
            Already have an account?{" "}
            <Link to="/login" className="text-slate-900 font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
