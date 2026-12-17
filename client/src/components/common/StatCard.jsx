import { motion } from 'framer-motion';

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  accentClass = 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
  trend,
  trendTone = 'neutral',
}) {
  const trendColor =
    trendTone === 'positive'
      ? 'text-emerald-700 dark:text-emerald-400'
      : trendTone === 'danger'
        ? 'text-rose-700 dark:text-rose-400'
        : 'text-slate-500 dark:text-zinc-400';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition-colors dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-zinc-400">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-zinc-50">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClass}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      {(trend || subtext) && (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          {trend && <span className={`font-medium ${trendColor}`}>{trend}</span>}
          {subtext && <span className="text-slate-500 dark:text-zinc-400">{subtext}</span>}
        </div>
      )}
    </motion.div>
  );
}
