import { motion } from 'framer-motion';
import { Sun, Moon, ShieldCheck } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export function AuthLayout({ title, subtitle, children }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 text-slate-900 sm:px-6 lg:px-8 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mx-auto w-full max-w-md"
      >
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs dark:bg-indigo-600">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 12.5H8.2L10.3 6.5L13.7 17.5L15.8 12.5H20"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
              OpsDesk
            </span>
            <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
              v1.0
            </span>
          </div>
          <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">{subtitle}</p>
        </div>

        {/* Auth Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-zinc-800 dark:bg-zinc-900">
          {children}
        </div>

        {/* Footer Note */}
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Engineering Incident Management &amp; Resolution Platform
        </p>
      </motion.div>
    </div>
  );
}
