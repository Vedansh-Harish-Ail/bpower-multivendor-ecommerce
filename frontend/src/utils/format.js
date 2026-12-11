export function formatINR(amount) {
  const numeric = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(numeric);
}

export function formatDate(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function statusBadgeClass(status) {
  switch (status) {
    case "approved":
    case "completed":
    case "delivered":
    case "settled":
    case "success":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "pending":
    case "processing":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "confirmed":
    case "shipped":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "rejected":
    case "cancelled":
    case "failed":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-800 border-slate-200";
  }
}
