import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useIncidents } from '../../hooks/useIncidents';

const TYPE_BADGE = {
  Incident: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  Assignment: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  Status: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  Severity: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
  Comment: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  Resolution: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Archive: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
  System: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
};

export function RecentActivityFeed({ limit = 5 }) {
  const { activities, setSelectedIncidentId } = useIncidents();
  const visible = activities.slice(0, limit);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Recent Team Activity
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Latest incident updates and investigation events
          </p>
        </div>
        <Link
          to="/activity"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {visible.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
          No incident activity recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-zinc-800">
          {visible.map((act) => {
            const targetLookup = act.targetId || act.target;
            return (
              <div key={act.id} className="flex items-start gap-3 px-5 py-3.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {act.actorInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {act.actor}
                    </span>{' '}
                    {act.action}{' '}
                    {targetLookup && !act.incidentArchived && act.type !== 'Archive' ? (
                      <button
                        type="button"
                        onClick={() => setSelectedIncidentId(targetLookup)}
                        className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {act.target}
                      </button>
                    ) : (
                      <span className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                        {act.target}
                        {act.incidentArchived ? ' (archived)' : ''}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-zinc-400">
                    {act.detail}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        TYPE_BADGE[act.type] || TYPE_BADGE.System
                      }`}
                    >
                      {act.type}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                      {act.timestamp}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
