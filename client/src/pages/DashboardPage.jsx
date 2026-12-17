import {
  Plus,
  Layers,
  AlertCircle,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import { useIncidents } from '../hooks/useIncidents';
import { StatCard } from '../components/common/StatCard';
import { IncidentTrendChart } from '../components/dashboard/IncidentTrendChart';
import { SeverityChart } from '../components/dashboard/SeverityChart';
import { IncidentTable } from '../components/incidents/IncidentTable';
import { RecentActivityFeed } from '../components/dashboard/RecentActivityFeed';

export function DashboardPage() {
  const { stats, slaSummary, openCreateModal, currentUser } = useIncidents();

  const resolvedRateText =
    stats.total > 0
      ? `${slaSummary?.compliancePercent ?? 100}% SLA · ${stats.closed} closed`
      : 'No incidents logged';

  return (
    <div className="space-y-6">
      {/* Welcome Heading + Primary Action */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
            Welcome back, {currentUser.name.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Operational overview across production services and active engineering rotations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 sm:inline-flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live MongoDB Workspace
          </span>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500/30 focus:outline-none dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Create Incident
          </button>
        </div>
      </div>

      {/* Four Stat Cards */}
      <section aria-label="Incident Summary Statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Incidents"
          value={stats.total}
          trend={stats.total > 0 ? `${stats.open} open` : 'No incidents'}
          subtext="persisted in MongoDB"
          icon={Layers}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
        />
        <StatCard
          label="Open Incidents"
          value={stats.open}
          trend={stats.open > 0 ? `${stats.open} active` : 'All clear'}
          trendTone={stats.open > 0 ? 'danger' : 'positive'}
          subtext="new, assigned & investigating"
          icon={AlertCircle}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
        <StatCard
          label="Critical Incidents"
          value={stats.critical}
          trend={`${stats.criticalAll} total P1`}
          trendTone={stats.critical > 0 ? 'danger' : 'positive'}
          subtext="currently unresolved"
          icon={Flame}
          accentClass="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
        />
        <StatCard
          label="Resolved Incidents"
          value={stats.resolved}
          trend={stats.avgMttrMins > 0 ? `${stats.avgMttrMins}m avg MTTR` : 'No MTTR yet'}
          trendTone="positive"
          subtext={resolvedRateText}
          icon={CheckCircle2}
          accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncidentTrendChart />
        </div>
        <div>
          <SeverityChart />
        </div>
      </section>

      {/* Recent Incidents Table + Recent Team Activity */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <IncidentTable
            title="Recent Incidents"
            subtitle="Click any row to inspect details or update resolution status"
            limit={6}
            showViewAll
          />
        </div>
        <div>
          <RecentActivityFeed limit={6} />
        </div>
      </section>
    </div>
  );
}
