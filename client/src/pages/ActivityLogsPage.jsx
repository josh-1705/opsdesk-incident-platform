import { useState, useMemo } from 'react';
import { Activity } from 'lucide-react';
import { useIncidents } from '../hooks/useIncidents';
import { EmptyState } from '../components/common/EmptyState';

const FILTERS = [
  'All',
  'Incident',
  'Assignment',
  'Status',
  'Severity',
  'Comment',
  'Resolution',
];

const TYPE_STYLES = {
  Incident: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30',
  Assignment:
    'bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-500/30',
  Status:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30',
  Severity:
    'bg-orange-50 text-orange-700 ring-orange-600/20 dark:bg-orange-950/60 dark:text-orange-300 dark:ring-orange-500/30',
  Comment:
    'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-500/30',
  Resolution:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30',
  Archive:
    'bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40',
  System:
    'bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-600/40',
};

export function ActivityLogsPage() {
  const { activities, setSelectedIncidentId } = useIncidents();
  const [typeFilter, setTypeFilter] = useState('All');

  const filtered = useMemo(() => {
    if (typeFilter === 'All') return activities;
    return activities.filter((a) => a.type === typeFilter);
  }, [activities, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
            Activity Logs
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Audit stream of incident transitions, assignments, severity changes, and comments.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setTypeFilter(filter)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                typeFilter === filter
                  ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No activity entries"
            description={
              typeFilter === 'All'
                ? 'Incident events will appear here as incidents are created and updated.'
                : 'No audit events match the selected filter.'
            }
            actionLabel={typeFilter !== 'All' ? 'Show all events' : undefined}
            onAction={typeFilter !== 'All' ? () => setTypeFilter('All') : undefined}
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {filtered.map((item) => {
              const targetLookup = item.targetId || item.target;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {item.actorInitials}
                    </div>
                    <div>
                      <p className="text-sm text-slate-700 dark:text-zinc-300">
                        <span className="font-semibold text-slate-900 dark:text-zinc-100">
                          {item.actor}
                        </span>{' '}
                        {item.action}{' '}
                        {targetLookup && !item.incidentArchived && item.type !== 'Archive' ? (
                          <button
                            type="button"
                            onClick={() => setSelectedIncidentId(targetLookup)}
                            className="font-mono text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {item.target}
                          </button>
                        ) : (
                          <span className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                            {item.target}
                            {item.incidentArchived ? ' (archived)' : ''}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                        {item.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pl-11 sm:pl-0">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                        TYPE_STYLES[item.type] || TYPE_STYLES.System
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="min-w-20 text-right text-xs text-slate-400 dark:text-zinc-500">
                      {item.timestamp}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
