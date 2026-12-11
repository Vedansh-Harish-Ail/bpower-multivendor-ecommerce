import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { authApi } from "../api/services";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState("customer");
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
        setSuccess("Customer account created! Redirecting to login...");
      } else {
        await authApi.registerVendor({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          store_name: form.store_name,
          description: form.description,
        });
        setSuccess("Vendor registration submitted (pending admin approval). Redirecting to login...");
      }
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setError(getApiErrorMessage(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-10 bg-white p-6 rounded-lg border border-slate-200">
      <h1 className="text-xl font-bold mb-4">Create Account</h1>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <button
          type="button"
          onClick={() => setAccountType("customer")}
          className={`py-2 text-sm font-medium rounded border ${
            accountType === "customer"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-300"
          }`}
        >
          Customer
        </button>
        <button
          type="button"
          onClick={() => setAccountType("seller")}
          className={`py-2 text-sm font-medium rounded border ${
            accountType === "seller"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-300"
          }`}
        >
          Seller / Vendor
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-sm font-medium mb-1">Full Name</label>
          <input
            type="text"
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Password (min 6 chars)</label>
          <input
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
          />
        </div>

        {accountType === "seller" && (
          <>
            <div>
              <label className="block text-sm font-medium mb-1">Store Name</label>
              <input
                type="text"
                required
                value={form.store_name}
                onChange={(e) => setForm({ ...form, store_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Store Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2 rounded bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? "Submitting..." : accountType === "customer" ? "Register Customer" : "Register Vendor"}
        </button>
      </form>

      <p className="mt-4 text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/login" className="text-slate-900 font-medium underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
