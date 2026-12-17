import { Link } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  ArrowRight,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { useIncidents } from '../../hooks/useIncidents';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../../utils/incidentConstants';
import { PriorityBadge, StatusBadge, SlaBadge } from '../common/Badge';
import { EmptyState } from '../common/EmptyState';
import { TableSkeleton } from '../common/TableSkeleton';
import { formatIncidentDate, getAssigneeMeta } from '../../utils/formatters';

export function IncidentTable({
  title = 'Incidents',
  subtitle,
  limit,
  showViewAll = false,
  showAssigneeFilter = false,
}) {
  const {
    incidents,
    pagination,
    filters,
    updateFilter,
    resetFilters,
    assignableUsers,
    globalSearch,
    setGlobalSearch,
    setSelectedIncidentId,
    isLoadingIncidents,
    incidentsError,
    refreshAll,
  } = useIncidents();

  const hasActiveFilters =
    globalSearch.trim() !== '' ||
    filters.severity !== 'All' ||
    filters.status !== 'All' ||
    filters.category !== 'All' ||
    filters.assignee !== 'All';

  const displayedIncidents = limit ? incidents.slice(0, limit) : incidents;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      {/* Header & Controls */}
      <div className="border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                {title}
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                {pagination.total}
              </span>
            </div>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshAll}
              disabled={isLoadingIncidents}
              title="Refresh incidents"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingIncidents ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {showViewAll && (
              <Link
                to="/incidents"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
              >
                All incidents
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search by incident ID or title..."
              aria-label="Filter incidents table"
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                aria-label="Clear search filter"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex dark:text-zinc-500">
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </span>

            <select
              value={filters.severity}
              onChange={(e) => updateFilter('severity', e.target.value)}
              aria-label="Filter by severity"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="All">All Severities</option>
              {INCIDENT_SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={filters.status}
              onChange={(e) => updateFilter('status', e.target.value)}
              aria-label="Filter by status"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="All">All Statuses</option>
              {INCIDENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {showAssigneeFilter && (
              <>
                <select
                  value={filters.category}
                  onChange={(e) => updateFilter('category', e.target.value)}
                  aria-label="Filter by category"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  <option value="All">All Categories</option>
                  {INCIDENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  value={filters.assignee}
                  onChange={(e) => updateFilter('assignee', e.target.value)}
                  aria-label="Filter by assigned engineer"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  <option value="All">All Engineers</option>
                  <option value="unassigned">Unassigned</option>
                  {assignableUsers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>

                <select
                  value={`${filters.sortBy}:${filters.sortOrder}`}
                  onChange={(e) => {
                    const [sortBy, sortOrder] = e.target.value.split(':');
                    updateFilter('sortBy', sortBy);
                    updateFilter('sortOrder', sortOrder);
                  }}
                  aria-label="Sort incidents"
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  <option value="createdAt:desc">Newest First</option>
                  <option value="createdAt:asc">Oldest First</option>
                  <option value="updatedAt:desc">Recently Updated</option>
                  <option value="incidentId:desc">ID Descending</option>
                </select>
              </>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-8 rounded-lg px-2.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Error State */}
      {incidentsError && !isLoadingIncidents && (
        <div className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-5 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{incidentsError}</span>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="rounded-md border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-zinc-900 dark:text-rose-300"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table Body / Loading / Empty */}
      {isLoadingIncidents ? (
        <TableSkeleton rows={limit ? Math.min(limit, 5) : 6} />
      ) : displayedIncidents.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No matching incidents' : 'No incidents logged yet'}
          description={
            hasActiveFilters
              ? 'Try adjusting your search query or clearing active severity, status, category, or assignee filters.'
              : 'Create an incident to start tracking triage, investigation, and resolution history.'
          }
          actionLabel={hasActiveFilters ? 'Reset filters' : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-400">
                  <th className="px-5 py-3">Incident ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned Engineer</th>
                  <th className="px-5 py-3 text-right">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {displayedIncidents.map((inc) => {
                  const assigneeMeta = getAssigneeMeta(inc.assignedTo);
                  return (
                    <tr
                      key={inc.id}
                      onClick={() => setSelectedIncidentId(inc.id)}
                      className="group cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-zinc-800/40"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-xs font-semibold text-indigo-600 group-hover:underline dark:text-indigo-400">
                          {inc.incidentId}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3.5">
                        <p className="truncate text-xs font-medium text-slate-900 sm:text-sm dark:text-zinc-100">
                          {inc.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                          <span>{inc.category}</span>
                          <span className="text-slate-300 dark:text-zinc-700">·</span>
                          <span>{inc.service}</span>
                          <span className="text-slate-300 dark:text-zinc-700">·</span>
                          <span>{inc.environment}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <PriorityBadge priority={inc.severity} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={inc.status} />
                          {inc.sla && <SlaBadge status={inc.sla.status} />}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${assigneeMeta.avatarColor}`}
                          >
                            {assigneeMeta.initials}
                          </span>
                          <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                            {assigneeMeta.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs whitespace-nowrap tabular-nums text-slate-500 dark:text-zinc-400">
                        {formatIncidentDate(inc.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!limit && pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
              <span>
                Page <strong className="text-slate-900 dark:text-zinc-100">{pagination.page}</strong> of{' '}
                <strong className="text-slate-900 dark:text-zinc-100">{pagination.totalPages}</strong>{' '}
                · {pagination.total} total incidents
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateFilter('page', pagination.page - 1)}
                  disabled={!pagination.hasPrevPage || isLoadingIncidents}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => updateFilter('page', pagination.page + 1)}
                  disabled={!pagination.hasNextPage || isLoadingIncidents}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
