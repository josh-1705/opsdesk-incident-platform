import { Plus } from 'lucide-react';
import { useIncidents } from '../hooks/useIncidents';
import { IncidentTable } from '../components/incidents/IncidentTable';

export function IncidentsPage() {
  const { openCreateModal, stats } = useIncidents();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
            Incident Queue
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Track, triage, and resolve active engineering incidents ({stats.open} open, {stats.resolved} resolved).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500/30 focus:outline-none dark:bg-indigo-500 dark:hover:bg-indigo-600"
        >
          <Plus className="h-4 w-4" />
          Create Incident
        </button>
      </div>

      <IncidentTable
        title="All Incidents"
        subtitle="Filter by severity, resolution status, assigned engineer, or search keyword"
        showAssigneeFilter
      />
    </div>
  );
}
