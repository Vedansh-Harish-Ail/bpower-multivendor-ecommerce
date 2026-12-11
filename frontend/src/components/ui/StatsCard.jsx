/**
 * Statistics card adapted from 21st.dev Statistics Card 10 (id: 4245).
 * Displays a KPI metric, optional icon, badge, and secondary breakdown rows.
 */
export default function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accentClass = "text-slate-900",
  rows = [],
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </span>
        {Icon && (
          <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div>
        <p className={`text-2xl font-bold tracking-tight ${accentClass}`}>{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>

      {rows.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          {rows.map((row) => (
            <div
              key={row.label}
              className="px-2.5 py-1.5 bg-slate-50 rounded-lg flex items-center justify-between text-xs"
            >
              <span className="text-slate-600">{row.label}</span>
              <span className="font-semibold text-slate-900">{row.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
