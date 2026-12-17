import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ShieldCheck, AlertTriangle, XCircle, Clock } from 'lucide-react';
import { useIncidents } from '../hooks/useIncidents';
import { useTheme } from '../hooks/useTheme';
import { SeverityChart } from '../components/dashboard/SeverityChart';
import { IncidentTrendChart } from '../components/dashboard/IncidentTrendChart';
import { StatCard } from '../components/common/StatCard';

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md dark:border-zinc-700 dark:bg-zinc-900">
      <p className="mb-1 font-semibold text-slate-900 dark:text-zinc-100">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4">
          <span className="text-slate-600 dark:text-zinc-400">{entry.name}</span>
          <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
            {entry.value}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AnalyticsPage() {
  const { theme } = useTheme();
  const { dashboardData, stats, slaSummary } = useIncidents();
  const gridColor = theme === 'dark' ? '#27272a' : '#e2e8f0';
  const tickColor = theme === 'dark' ? '#a1a1aa' : '#64748b';

  const weeklyMttr = dashboardData.weeklyMttr || [];
  const serviceVolume = dashboardData.serviceVolume || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
          Reliability Analytics
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Live mean time to resolution (MTTR), service incident volume, and severity-based SLA compliance from MongoDB.
        </p>
      </div>

      {/* SLA & MTTR Summary Cards */}
      <section aria-label="SLA and MTTR Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="SLA Compliance"
          value={stats.total > 0 ? `${slaSummary.compliancePercent}%` : '—'}
          trend={`${slaSummary.onTrack} on track`}
          trendTone="positive"
          subtext={stats.total > 0 ? `across ${stats.total} incidents` : 'no incidents yet'}
          icon={ShieldCheck}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          label="SLA At Risk"
          value={slaSummary.atRisk}
          trend="> 75% window elapsed"
          trendTone={slaSummary.atRisk > 0 ? 'danger' : 'neutral'}
          subtext="active incidents"
          icon={AlertTriangle}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
        <StatCard
          label="SLA Breached"
          value={slaSummary.breached}
          trend={slaSummary.breached > 0 ? 'Action required' : 'Zero breaches'}
          trendTone={slaSummary.breached > 0 ? 'danger' : 'positive'}
          subtext="response or resolution"
          icon={XCircle}
          accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
        />
        <StatCard
          label="Average MTTR"
          value={stats.avgMttrMins > 0 ? `${stats.avgMttrMins}m` : '—'}
          trend={`${stats.resolved} resolved`}
          trendTone="positive"
          subtext={stats.avgMttrMins > 0 ? 'mean resolution time' : 'awaiting resolved data'}
          icon={Clock}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncidentTrendChart />
        </div>
        <div>
          <SeverityChart />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* MTTR Trend */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Weekly Mean Time to Resolve (MTTR)
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Average minutes from incident creation to verified resolution
            </p>
          </div>
          {weeklyMttr.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400 dark:text-zinc-500">
              Resolve incidents to compute weekly MTTR metrics.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={weeklyMttr} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="week"
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip suffix="m" />} />
                  <Line
                    type="monotone"
                    dataKey="mttrMins"
                    name="MTTR"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#6366f1' }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Service Incident Volume */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Incidents by Service
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Active and resolved incident count per engineering service
            </p>
          </div>
          {serviceVolume.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400 dark:text-zinc-500">
              No incidents recorded per service yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={serviceVolume}
                  margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="service"
                    tick={{ fill: tickColor, fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={44}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar
                    dataKey="incidents"
                    name="Incidents"
                    fill="#0ea5e9"
                    radius={[6, 6, 0, 0]}
                    barSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Metric Definitions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Metric &amp; SLA Policy Definitions
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
          <p>
            <strong className="text-slate-800 dark:text-zinc-200">MTTR:</strong> Mean elapsed minutes
            between incident creation (`createdAt`) and first verified resolution (`resolvedAt`).
          </p>
          <p>
            <strong className="text-slate-800 dark:text-zinc-200">SLA Targets:</strong> Critical (15m
            response / 2h resolve), High (30m / 4h), Medium (2h / 24h), Low (4h / 72h). Incidents
            at ≥75% elapsed deadline are marked <em>At Risk</em>; past deadline are <em>Breached</em>.
          </p>
        </div>
      </section>
    </div>
  );
}
