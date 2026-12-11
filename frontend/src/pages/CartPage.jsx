import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getApiErrorMessage } from "../api/client";
import { catalogApi, ordersApi } from "../api/services";
import { useCart } from "../context/CartContext";
import { formatINR } from "../utils/format";

export default function CartPage() {
  const { cart, updateItemQuantity, removeItem, clearLocalCart } = useCart();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const buyNowProductId = searchParams.get("buyNow");
  const initialBuyNowQty = Math.max(1, Number(searchParams.get("qty") || 1));

  const [buyNowProduct, setBuyNowProduct] = useState(null);
  const [buyNowQty, setBuyNowQty] = useState(initialBuyNowQty);
  const [buyNowLoading, setBuyNowLoading] = useState(Boolean(buyNowProductId));

  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("simulated_card");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!buyNowProductId) {
      setBuyNowProduct(null);
      setBuyNowLoading(false);
      return;
    }
    setBuyNowLoading(true);
    setError("");
    setBuyNowQty(initialBuyNowQty);
    catalogApi
      .getProduct(buyNowProductId)
      .then(setBuyNowProduct)
      .catch((err) => setError(getApiErrorMessage(err, "Product not found.")))
      .finally(() => setBuyNowLoading(false));
  }, [buyNowProductId, initialBuyNowQty]);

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

  const handleDirectOrder = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const order = await ordersApi.directOrder({
        product_id: buyNowProduct.id,
        quantity: buyNowQty,
        shipping_address: shippingAddress,
        payment_method: paymentMethod,
      });
      navigate(`/orders?placed=${order.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Direct order failed."));
    } finally {
      setSubmitting(false);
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

  // Express "Order Now" mode (does not touch the customer's cart)
  if (buyNowProductId) {
    if (buyNowLoading) return <p className="text-slate-500 text-sm">Loading express checkout...</p>;
    if (!buyNowProduct) {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <p className="text-rose-600 text-sm">{error || "Product not available."}</p>
          <Link to="/" className="text-sm text-slate-900 underline">
            Back to Catalog
          </Link>
        </div>
      );
    }

    const expressTotal = Number(buyNowProduct.price) * buyNowQty;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">Express Order Checkout</h1>
            <Link to="/cart" className="text-xs text-slate-600 hover:underline">
              View Saved Cart ({cart.total_items || 0})
            </Link>
          </div>
          <p className="text-xs text-slate-500">
            Ordering this item directly—your existing shopping cart will not be modified.
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-slate-900">{buyNowProduct.name}</p>
              <p className="text-xs text-slate-500">
                Vendor: {buyNowProduct.vendor_name} • Unit Price: {formatINR(buyNowProduct.price)}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-slate-300 rounded-lg">
                <button
                  type="button"
                  onClick={() => setBuyNowQty((q) => Math.max(1, q - 1))}
                  disabled={buyNowQty <= 1}
                  className="px-2.5 py-1 text-sm hover:bg-slate-100 disabled:opacity-40"
                >
                  -
                </button>
                <span className="px-3 text-sm">{buyNowQty}</span>
                <button
                  type="button"
                  onClick={() => setBuyNowQty((q) => Math.min(buyNowProduct.stock_quantity, q + 1))}
                  disabled={buyNowQty >= buyNowProduct.stock_quantity}
                  className="px-2.5 py-1 text-sm hover:bg-slate-100 disabled:opacity-40"
                >
                  +
                </button>
              </div>
              <p className="font-semibold w-24 text-right text-sm">{formatINR(expressTotal)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 h-fit space-y-4">
          <h2 className="text-lg font-bold">Order Summary</h2>
          <div className="flex justify-between text-sm border-b border-slate-200 pb-3">
            <span>Total Amount</span>
            <span className="font-bold text-base">{formatINR(expressTotal)}</span>
          </div>

          <form onSubmit={handleDirectOrder} className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Shipping Address</label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Flat, Street, City, PIN"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Payment Method (Simulated)</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="simulated_card">Simulated Card</option>
                <option value="simulated_upi">Simulated UPI</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting || buyNowProduct.stock_quantity < buyNowQty}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Placing Order..." : "Confirm Order Now"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <h1 className="text-xl font-bold">Your Cart is Empty</h1>
        <p className="text-sm text-slate-600">Browse products from our approved vendors to get started.</p>
        <Link
          to="/"
          className="inline-block px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium"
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
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {cart.items.map((item) => (
            <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">{item.product_name}</p>
                <p className="text-xs text-slate-500">
                  Vendor: {item.vendor_name} • Unit Price: {formatINR(item.unit_price)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center border border-slate-300 rounded-lg">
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

      <div className="bg-white border border-slate-200 rounded-xl p-5 h-fit space-y-4">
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
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Payment Method (Simulated)</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="simulated_card">Simulated Card</option>
              <option value="simulated_upi">Simulated UPI</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Placing Order..." : "Place Order"}
          </button>
        </form>
      </div>
    </div>
  );
}
