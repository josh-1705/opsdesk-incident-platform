import { useMemo } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useIncidents } from '../../hooks/useIncidents';

const SEVERITY_META = [
  { name: 'Critical', color: '#e11d48', dotClass: 'bg-rose-600' },
  { name: 'High', color: '#f59e0b', dotClass: 'bg-amber-500' },
  { name: 'Medium', color: '#0ea5e9', dotClass: 'bg-sky-500' },
  { name: 'Low', color: '#64748b', dotClass: 'bg-slate-500' },
];

function SeverityTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900">
      <span className="font-medium text-slate-900 dark:text-zinc-100">{item.name}: </span>
      <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
        {item.value}
      </span>
    </div>
  );
}

export function SeverityChart() {
  const { dashboardData } = useIncidents();

  const totalCount = dashboardData.stats?.total || 0;

  const data = useMemo(() => {
    const distMap = new Map(
      (dashboardData.severityDistribution || []).map((item) => [item.name, item.count])
    );
    const divisor = totalCount || 1;
    return SEVERITY_META.map((meta) => {
      const count = distMap.get(meta.name) || 0;
      return {
        ...meta,
        value: count,
        percent: totalCount > 0 ? Math.round((count / divisor) * 100) : 0,
      };
    });
  }, [dashboardData.severityDistribution, totalCount]);

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Severity Distribution
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Breakdown across all active &amp; archived incidents
        </p>
      </div>

      <div className="relative my-2 h-44 w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={74}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<SeverityTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-50">
            {totalCount}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">Total</span>
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${item.dotClass}`} />
              <span className="font-medium text-slate-700 dark:text-zinc-300">{item.name}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="font-semibold text-slate-900 dark:text-zinc-100">{item.value}</span>
              <span className="w-9 text-right text-slate-400 dark:text-zinc-500">
                {item.percent}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
