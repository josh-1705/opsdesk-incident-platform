export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="divide-y divide-slate-100 dark:divide-zinc-800" aria-busy="true" aria-label="Loading incidents">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="grid grid-cols-12 items-center gap-4 px-5 py-3.5">
          <div className="col-span-2 h-4 w-20 animate-pulse rounded bg-slate-200 dark:bg-zinc-800" />
          <div className="col-span-4 space-y-1.5">
            <div className="h-4 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-zinc-800" />
            <div className="h-3 w-24 animate-pulse rounded bg-slate-100 dark:bg-zinc-800/70" />
          </div>
          <div className="col-span-2 h-5 w-16 animate-pulse rounded-md bg-slate-200 dark:bg-zinc-800" />
          <div className="col-span-1 h-5 w-16 animate-pulse rounded-md bg-slate-200 dark:bg-zinc-800" />
          <div className="col-span-2 flex items-center gap-2">
            <div className="h-6 w-6 animate-pulse rounded-full bg-slate-200 dark:bg-zinc-800" />
            <div className="h-3.5 w-20 animate-pulse rounded bg-slate-200 dark:bg-zinc-800" />
          </div>
          <div className="col-span-1 h-3.5 w-14 animate-pulse rounded bg-slate-100 dark:bg-zinc-800/70" />
        </div>
      ))}
    </div>
  );
}
