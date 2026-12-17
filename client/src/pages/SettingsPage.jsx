import { useState } from 'react';
import { Sun, Moon, RefreshCw, ShieldCheck, Database, Clock } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useIncidents } from '../hooks/useIncidents';

const SLA_POLICY_ROWS = [
  { severity: 'Critical', response: '15 minutes', resolution: '2 hours' },
  { severity: 'High', response: '30 minutes', resolution: '4 hours' },
  { severity: 'Medium', response: '2 hours', resolution: '24 hours' },
  { severity: 'Low', response: '4 hours', resolution: '72 hours' },
];

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { currentUser, refreshAll, isLoadingIncidents, showToast } = useIncidents();
  const [syncMessage, setSyncMessage] = useState(false);

  const handleSync = async () => {
    await refreshAll();
    setSyncMessage(true);
    showToast('success', 'Workspace synchronized with MongoDB.');
    setTimeout(() => setSyncMessage(false), 2500);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
          Settings
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Configure workspace appearance, review your role permissions, and sync live MongoDB data.
        </p>
      </div>

      {/* Account & Role */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-indigo-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Authenticated Account
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-slate-500 dark:text-zinc-400">Name</p>
            <p className="mt-0.5 font-semibold text-slate-900 dark:text-zinc-100">
              {currentUser.name}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-zinc-400">Email</p>
            <p className="mt-0.5 truncate font-medium text-slate-900 dark:text-zinc-100">
              {currentUser.email}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-zinc-400">Role</p>
            <span className="mt-1 inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {currentUser.role}
            </span>
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Appearance
        </h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
          Select your preferred interface theme. Saved automatically in browser localStorage.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
              theme === 'light'
                ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/30'
                : 'border-slate-200 hover:bg-slate-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50'
            }`}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-zinc-800">
              <Sun className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Light Mode
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                High-contrast slate surfaces
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
              theme === 'dark'
                ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/30'
                : 'border-slate-200 hover:bg-slate-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50'
            }`}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-indigo-400 dark:bg-zinc-800">
              <Moon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Dark Mode
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Low-glare zinc palette for on-call
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* SLA Targets Policy Reference */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Severity-Based SLA Policy
          </h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
          Server-enforced response and resolution deadlines evaluated on each incident.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-zinc-800 dark:text-zinc-400">
                <th className="py-2 pr-4">Severity</th>
                <th className="py-2 pr-4">Response Target</th>
                <th className="py-2">Resolution Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {SLA_POLICY_ROWS.map((row) => (
                <tr key={row.severity}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-zinc-100">
                    {row.severity}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-zinc-300">{row.response}</td>
                  <td className="py-2.5 text-slate-600 dark:text-zinc-300">{row.resolution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* MongoDB Workspace Sync */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Live Workspace Data
          </h3>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
          OpsDesk is connected to the Express &amp; MongoDB Atlas backend. Incidents, comments, notifications, SLA tracking, and audit timelines persist directly in MongoDB.
        </p>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={handleSync}
            disabled={isLoadingIncidents}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingIncidents ? 'animate-spin' : ''}`} />
            Sync Workspace Data
          </button>
          {syncMessage && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Workspace synchronized with MongoDB.
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
