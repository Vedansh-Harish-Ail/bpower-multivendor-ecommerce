import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ordersApi } from "../api/services";
import { OrdersSkeleton } from "../components/ui/Skeleton";
import { formatDate, formatINR, statusBadgeClass } from "../utils/format";

export default function OrdersPage() {
  const [searchParams] = useSearchParams();
  const placedOrderId = searchParams.get("placed");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ordersApi
      .listOrders()
      .then(setOrders)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <OrdersSkeleton />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Orders</h1>

      {placedOrderId && (
        <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          Order #{placedOrderId} placed successfully (simulated payment recorded).
        </div>
      )}

      {orders.length === 0 ? (
        <p className="text-slate-600 text-sm">You have not placed any orders yet.</p>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="font-bold text-slate-900">Order #{order.id}</p>
                  <p className="text-xs text-slate-500">
                    Placed {formatDate(order.created_at)} • Ship to: {order.shipping_address}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs px-2.5 py-0.5 rounded border capitalize ${statusBadgeClass(order.status)}`}>
                    {order.status}
                  </span>
                  <span className="font-bold text-base">{formatINR(order.total_amount)}</span>
                </div>
              </div>

              {order.payment && (
                <p className="text-xs text-slate-600">
                  Payment: <span className="font-medium">{order.payment.payment_method}</span> (Ref:{" "}
                  <code>{order.payment.transaction_ref}</code>) •{" "}
                  <span className="uppercase font-semibold">{order.payment.is_simulated ? "Simulated" : "Live"}</span>
                </p>
              )}

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase text-slate-500">Vendor-Wise Order Split</p>
                {order.vendor_groups.map((group) => (
                  <div key={group.vendor_id} className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between text-sm font-semibold">
                      <span>Vendor: {group.vendor_name}</span>
                      <span>Subtotal: {formatINR(group.vendor_subtotal)}</span>
                    </div>
                    <div className="divide-y divide-slate-200">
                      {group.items.map((item) => (
                        <div key={item.id} className="py-1.5 flex items-center justify-between text-sm">
                          <span>
                            {item.product_name_snapshot} × {item.quantity} ({formatINR(item.unit_price_snapshot)} each)
                          </span>
                          <div className="flex items-center gap-3">
                            <span
                              className={`text-xs px-2 py-0.5 rounded border capitalize ${statusBadgeClass(item.status)}`}
                            >
                              {item.status}
                            </span>
                            <span className="font-medium">{formatINR(item.subtotal)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
