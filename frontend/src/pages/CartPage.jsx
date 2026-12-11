import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { ordersApi } from "../api/services";
import { useCart } from "../context/CartContext";
import { formatINR } from "../utils/format";

export default function CartPage() {
  const { cart, updateItemQuantity, removeItem, clearLocalCart } = useCart();
  const navigate = useNavigate();

  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("simulated_card");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleQtyChange = async (itemId, newQty) => {
    setError("");
    if (newQty < 1) return;
    try {
      await updateItemQuantity(itemId, newQty);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not update quantity."));
    }
  };

  const handleRemove = async (itemId) => {
    setError("");
    try {
      await removeItem(itemId);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not remove item."));
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const order = await ordersApi.checkout({
        shipping_address: shippingAddress,
        payment_method: paymentMethod,
      });
      clearLocalCart();
      navigate(`/orders?placed=${order.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Checkout failed."));
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
        <h1 className="text-xl font-bold">Your Cart is Empty</h1>
        <p className="text-sm text-slate-600">Browse products from our approved vendors to get started.</p>
        <Link
          to="/"
          className="inline-block px-4 py-2 rounded bg-slate-900 text-white text-sm font-medium"
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-3">
        <h1 className="text-2xl font-bold">Shopping Cart ({cart.total_items} items)</h1>

        {error && (
          <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {cart.items.map((item) => (
            <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">{item.product_name}</p>
                <p className="text-xs text-slate-500">
                  Vendor: {item.vendor_name} • Unit Price: {formatINR(item.unit_price)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center border border-slate-300 rounded">
                  <button
                    type="button"
                    onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                    className="px-2.5 py-1 text-sm hover:bg-slate-100 disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                    disabled={item.quantity >= item.available_stock}
                    className="px-2.5 py-1 text-sm hover:bg-slate-100 disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <p className="font-semibold w-24 text-right text-sm">{formatINR(item.subtotal)}</p>

                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 h-fit space-y-4">
        <h2 className="text-lg font-bold">Checkout</h2>
        <div className="flex justify-between text-sm border-b border-slate-200 pb-3">
          <span>Backend-Calculated Total</span>
          <span className="font-bold text-base">{formatINR(cart.total_amount)}</span>
        </div>

        <form onSubmit={handleCheckout} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Shipping Address</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="Flat, Street, City, PIN"
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Payment Method (Simulated)</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            >
              <option value="simulated_card">Simulated Card</option>
              <option value="simulated_upi">Simulated UPI</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Placing Order..." : "Place Order"}
          </button>
        </form>
      </div>
    </div>
  );
}
