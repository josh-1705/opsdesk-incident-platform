import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  AlertTriangle,
  Users,
  Activity,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogOut,
} from 'lucide-react';
import { useIncidents } from '../../hooks/useIncidents';
import { useAuth } from '../../hooks/useAuth';

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Incidents', path: '/incidents', icon: AlertTriangle, showOpenCount: true },
  { label: 'Team Members', path: '/team', icon: Users },
  { label: 'Activity Logs', path: '/activity', icon: Activity },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Settings', path: '/settings', icon: Settings },
];

function OpsDeskLogo({ collapsed }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs dark:bg-indigo-600">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 12.5H8.2L10.3 6.5L13.7 17.5L15.8 12.5H20"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              OpsDesk
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
              v1.0
            </span>
          </div>
          <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
            Incident Platform
          </p>
        </div>
      )}
    </div>
  );
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { stats, currentUser } = useIncidents();
  const { logout } = useAuth();

  const handleLogout = (onNavigate) => {
    if (typeof onNavigate === 'function') {
      onNavigate();
    }
    logout();
    navigate('/login', { replace: true });
  };

  const renderNavContent = (isCollapsed, onNavigate) => (
    <div className="flex h-full min-h-0 flex-col">
      {/* Top logo and branding */}
      <div className="shrink-0">
        <div
          className={`flex h-16 items-center border-b border-slate-200 dark:border-zinc-800 ${
            isCollapsed ? 'justify-center px-3' : 'justify-between px-4'
          }`}
        >
          <OpsDeskLogo collapsed={isCollapsed} />
          {!isCollapsed && !mobileOpen && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:inline-flex dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {isCollapsed && (
          <div className="hidden justify-center border-b border-slate-200 py-2.5 lg:flex dark:border-zinc-800">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable navigation menu */}
      <nav
        className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3"
        aria-label="Primary Navigation"
      >
        {!isCollapsed && (
          <p className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider text-slate-400 uppercase dark:text-zinc-500">
            Operations
          </p>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path);

          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              title={isCollapsed ? item.label : undefined}
              className={`group relative flex items-center rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                isCollapsed ? 'justify-center' : 'justify-between'
              } ${
                isActive
                  ? 'text-slate-900 dark:text-zinc-50'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-slate-100 ring-1 ring-slate-200/80 dark:bg-zinc-800/90 dark:ring-zinc-700/80"
                />
              )}
              {isActive && (
                <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-r bg-indigo-600 dark:bg-indigo-400" />
              )}

              <span className="relative z-10 flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-400 group-hover:text-slate-600 dark:text-zinc-500 dark:group-hover:text-zinc-300'
                  }`}
                />
                {!isCollapsed && <span>{item.label}</span>}
              </span>

              {!isCollapsed && item.showOpenCount && stats.open > 0 && (
                <span className="relative z-10 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-rose-700 ring-1 ring-rose-600/15 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-500/30">
                  {stats.open}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom user profile card & Sign Out (pinned) */}
      <div className="shrink-0 border-t border-slate-200 p-3 dark:border-zinc-800">
        <div
          className={`flex items-center rounded-lg p-2 transition-colors hover:bg-slate-100/80 dark:hover:bg-zinc-800/60 ${
            isCollapsed ? 'flex-col gap-2' : 'gap-2.5'
          }`}
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
            {currentUser.initials}
            <span
              title="On-Call Active"
              className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900"
            />
          </div>
          {!isCollapsed ? (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  {currentUser.name}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                  {currentUser.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLogout(onNavigate)}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleLogout(onNavigate)}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col dark:border-zinc-800 dark:bg-zinc-900 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNavContent(collapsed, undefined)}
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] dark:bg-black/60"
            />
            <motion.aside
              initial={{ x: -264 }}
              animate={{ x: 0 }}
              exit={{ x: -264 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 flex h-full w-64 flex-col border-r border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
            >
              {renderNavContent(false, onCloseMobile)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
