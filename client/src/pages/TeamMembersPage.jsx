import { useState, useMemo } from 'react';
import {
  Search,
  ShieldCheck,
  CheckCircle2,
  Activity,
  Mail,
  UserCog,
} from 'lucide-react';
import { useIncidents } from '../hooks/useIncidents';
import { extractApiError } from '../services/api';
import { EmptyState } from '../components/common/EmptyState';
import { getAvatarColor, getInitials } from '../utils/formatters';

const ROLE_BADGES = {
  Admin:
    'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-500/30',
  Engineer:
    'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30',
  Reporter:
    'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400',
};

export function TeamMembersPage() {
  const { teamMembers, currentUser, updateUserAccess, showToast } = useIncidents();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [updatingUserId, setUpdatingUserId] = useState(null);

  const isAdmin = currentUser?.role === 'Admin';

  const uniqueMembers = useMemo(() => {
    const map = new Map();
    for (const member of teamMembers) {
      const key = member.id || member.email;
      if (key && !map.has(key)) {
        map.set(key, member);
      }
    }
    return Array.from(map.values());
  }, [teamMembers]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return uniqueMembers.filter((m) => {
      if (roleFilter !== 'All' && m.role !== roleFilter) return false;
      if (q) {
        const text = `${m.name} ${m.role} ${m.email}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [uniqueMembers, search, roleFilter]);

  const activeCount = uniqueMembers.filter((m) => m.isActive !== false).length;
  const responderCount = uniqueMembers.filter(
    (m) => m.isActive !== false && (m.role === 'Admin' || m.role === 'Engineer')
  ).length;

  const handleRoleChange = async (memberId, nextRole) => {
    setUpdatingUserId(memberId);
    try {
      await updateUserAccess(memberId, { role: nextRole });
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to update user role.');
      showToast('error', parsed.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleToggleActive = async (member) => {
    setUpdatingUserId(member.id);
    try {
      await updateUserAccess(member.id, { isActive: member.isActive === false });
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to update account status.');
      showToast('error', parsed.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
            Team Members
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            {activeCount} active workspace users · {responderCount} responders (Admin &amp; Engineer).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users or emails..."
              aria-label="Search team members"
              className="h-9 w-56 rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by user role"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="All">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Engineer">Engineer</option>
            <option value="Reporter">Reporter</option>
          </select>
        </div>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <EmptyState
            title="No matching team members"
            description="Try adjusting your search query or role filter."
            actionLabel={search || roleFilter !== 'All' ? 'Reset filters' : undefined}
            onAction={
              search || roleFilter !== 'All'
                ? () => {
                    setSearch('');
                    setRoleFilter('All');
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredMembers.map((member) => {
            const initials = getInitials(member.name);
            const avatarColor = getAvatarColor(member.name);
            const isActive = member.isActive !== false;
            const isSelf = String(member.id) === String(currentUser?.id);
            const isBusy = updatingUserId === member.id;

            return (
              <div
                key={member.id}
                className={`rounded-xl border bg-white p-5 shadow-2xs transition-colors dark:bg-zinc-900 ${
                  isActive
                    ? 'border-slate-200 dark:border-zinc-800'
                    : 'border-slate-200/80 opacity-75 dark:border-zinc-800/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${avatarColor}`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          {member.name}
                        </h3>
                        {isSelf && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                            You
                          </span>
                        )}
                      </div>
                      <p className="flex items-center gap-1 truncate text-xs text-slate-500 dark:text-zinc-400">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">{member.email}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        ROLE_BADGES[member.role] || ROLE_BADGES.Reporter
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {member.role}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                        isActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5 text-center dark:border-zinc-800">
                  <div>
                    <p className="flex items-center justify-center gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      <Activity className="h-3 w-3 text-indigo-500" />
                      Active Assigned
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                      {member.activeAssigned || 0}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center justify-center gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                      Resolved
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                      {member.resolvedCount || 0}
                    </p>
                  </div>
                </div>

                {isAdmin && !isSelf && (
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
                    <div className="flex items-center gap-1.5">
                      <UserCog className="h-3.5 w-3.5 text-slate-400" />
                      <select
                        value={member.role}
                        disabled={isBusy}
                        aria-label={`Change role for ${member.name}`}
                        onChange={(e) => handleRoleChange(member.id, e.target.value)}
                        className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Engineer">Engineer</option>
                        <option value="Reporter">Reporter</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleActive(member)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-60 ${
                        isActive
                          ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40'
                          : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
                      }`}
                    >
                      {isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
