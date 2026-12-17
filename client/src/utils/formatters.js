const AVATAR_PALETTE = [
  'bg-indigo-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-sky-600 text-white',
  'bg-rose-600 text-white',
  'bg-violet-600 text-white',
];

export function formatIncidentDate(isoString) {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return isoString;
  }
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatIncidentDate(isoString);
  } catch {
    return '';
  }
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'UN';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UN';
  return parts
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getAvatarColor(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function getAssigneeMeta(assignee) {
  if (!assignee) {
    return {
      name: 'Unassigned',
      initials: '—',
      avatarColor: 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400',
      role: 'Unassigned',
    };
  }

  const name = typeof assignee === 'string' ? assignee : assignee.name || 'Engineer';
  const role = typeof assignee === 'object' ? assignee.role || 'Engineer' : 'Engineer';

  return {
    name,
    initials: getInitials(name),
    avatarColor: getAvatarColor(name),
    role,
  };
}
