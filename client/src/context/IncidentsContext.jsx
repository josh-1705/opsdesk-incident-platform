import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IncidentsContext } from './incidentsContextValue';
import { useAuth } from '../hooks/useAuth';
import {
  incidentsApi,
  usersApi,
  notificationsApi,
  extractApiError,
} from '../services/api';
import { formatRelativeTime, getInitials } from '../utils/formatters';

const DEFAULT_FILTERS = {
  search: '',
  status: 'All',
  severity: 'All',
  category: 'All',
  assignee: 'All',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  page: 1,
  limit: 10,
};

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

const EMPTY_DASHBOARD = {
  stats: {
    total: 0,
    open: 0,
    critical: 0,
    criticalAll: 0,
    resolved: 0,
    closed: 0,
    avgMttrMins: 0,
  },
  slaSummary: {
    onTrack: 0,
    atRisk: 0,
    breached: 0,
    compliancePercent: 100,
  },
  severityDistribution: [
    { name: 'Critical', count: 0 },
    { name: 'High', count: 0 },
    { name: 'Medium', count: 0 },
    { name: 'Low', count: 0 },
  ],
  statusDistribution: [],
  trend: [],
  serviceVolume: [],
  weeklyMttr: [],
  recentActivity: [],
};

const BACKGROUND_REFRESH_MS = 30000;

export function IncidentsProvider({ children }) {
  const { user: authUser, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedIncidentId = searchParams.get('incident') || null;

  const currentUser = useMemo(
    () =>
      authUser || {
        id: '',
        name: 'OpsDesk User',
        initials: 'OP',
        role: 'Reporter',
        email: '',
      },
    [authUser]
  );

  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [dashboardData, setDashboardData] = useState(EMPTY_DASHBOARD);
  const [teamUsers, setTeamUsers] = useState([]);
  const [rawNotifications, setRawNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);

  const [isLoadingIncidents, setIsLoadingIncidents] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [incidentsError, setIncidentsError] = useState('');
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((type, message) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  }, []);

  const openCreateModal = useCallback(() => setIsCreateModalOpen(true), []);
  const closeCreateModal = useCallback(() => setIsCreateModalOpen(false), []);

  // Debounce global search input into filters.search
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (prev.search === searchInput) return prev;
        return { ...prev, search: searchInput, page: 1 };
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchIncidents = useCallback(
    async (overrideFilters) => {
      if (!isAuthenticated) return;
      const activeFilters = overrideFilters || filters;
      setIsLoadingIncidents(true);
      setIncidentsError('');

      try {
        const data = await incidentsApi.list(activeFilters);
        setIncidents(data.incidents || []);
        setPagination(data.pagination || DEFAULT_PAGINATION);
      } catch (error) {
        const parsed = extractApiError(error, 'Failed to load incidents.');
        setIncidentsError(parsed.message);
      } finally {
        setIsLoadingIncidents(false);
      }
    },
    [isAuthenticated, filters]
  );

  const fetchStats = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingStats(true);
    try {
      const data = await incidentsApi.getStats();
      setDashboardData({
        stats: data.stats || EMPTY_DASHBOARD.stats,
        slaSummary: data.slaSummary || EMPTY_DASHBOARD.slaSummary,
        severityDistribution:
          data.severityDistribution || EMPTY_DASHBOARD.severityDistribution,
        statusDistribution: data.statusDistribution || [],
        trend: data.trend || [],
        serviceVolume: data.serviceVolume || [],
        weeklyMttr: data.weeklyMttr || [],
        recentActivity: data.recentActivity || [],
      });
    } catch {
      // Errors surfaced via incidents list or actions
    } finally {
      setIsLoadingStats(false);
    }
  }, [isAuthenticated]);

  const fetchUsers = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const params =
        currentUser.role === 'Admin' ? { includeInactive: 'true' } : {};
      const data = await usersApi.list(params);
      setTeamUsers(data.users || []);
    } catch {
      // Ignore non-critical team fetch errors
    }
  }, [isAuthenticated, currentUser]);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await notificationsApi.list();
      setRawNotifications(data.notifications || []);
      setUnreadNotificationCount(data.unreadCount || 0);
    } catch {
      // Non-fatal
    }
  }, [isAuthenticated]);

  // Initial load & refresh on filter changes when authenticated
  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let isMounted = true;
    incidentsApi
      .list(filters)
      .then((data) => {
        if (!isMounted) return;
        setIncidents(data.incidents || []);
        setPagination(data.pagination || DEFAULT_PAGINATION);
        setIncidentsError('');
      })
      .catch((error) => {
        if (!isMounted) return;
        const parsed = extractApiError(error, 'Failed to load incidents.');
        setIncidentsError(parsed.message);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingIncidents(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, filters]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let isMounted = true;
    const userParams =
      currentUser?.role === 'Admin' ? { includeInactive: 'true' } : {};

    Promise.all([
      incidentsApi.getStats(),
      usersApi.list(userParams),
      notificationsApi.list(),
    ])
      .then(([statsRes, usersRes, notifRes]) => {
        if (!isMounted) return;
        setDashboardData({
          stats: statsRes.stats || EMPTY_DASHBOARD.stats,
          slaSummary: statsRes.slaSummary || EMPTY_DASHBOARD.slaSummary,
          severityDistribution:
            statsRes.severityDistribution || EMPTY_DASHBOARD.severityDistribution,
          statusDistribution: statsRes.statusDistribution || [],
          trend: statsRes.trend || [],
          serviceVolume: statsRes.serviceVolume || [],
          weeklyMttr: statsRes.weeklyMttr || [],
          recentActivity: statsRes.recentActivity || [],
        });
        setTeamUsers(usersRes.users || []);
        setRawNotifications(notifRes.notifications || []);
        setUnreadNotificationCount(notifRes.unreadCount || 0);
      })
      .catch(() => {
        // Non-fatal; surfaced via incident list or explicit refresh
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, currentUser?.role]);

  // Background refresh for notifications and live SLA/stats on focus or 30s interval
  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let isMounted = true;
    const syncBackground = () => {
      if (document.visibilityState === 'hidden') return;
      Promise.all([notificationsApi.list(), incidentsApi.getStats()])
        .then(([notifRes, statsRes]) => {
          if (!isMounted) return;
          setRawNotifications(notifRes.notifications || []);
          setUnreadNotificationCount(notifRes.unreadCount || 0);
          setDashboardData({
            stats: statsRes.stats || EMPTY_DASHBOARD.stats,
            slaSummary: statsRes.slaSummary || EMPTY_DASHBOARD.slaSummary,
            severityDistribution:
              statsRes.severityDistribution || EMPTY_DASHBOARD.severityDistribution,
            statusDistribution: statsRes.statusDistribution || [],
            trend: statsRes.trend || [],
            serviceVolume: statsRes.serviceVolume || [],
            weeklyMttr: statsRes.weeklyMttr || [],
            recentActivity: statsRes.recentActivity || [],
          });
        })
        .catch(() => {
          // Silent background refresh
        });
    };

    const intervalId = setInterval(syncBackground, BACKGROUND_REFRESH_MS);
    window.addEventListener('focus', syncBackground);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      window.removeEventListener('focus', syncBackground);
    };
  }, [isAuthenticated]);

  const handleSelectIncidentId = useCallback(
    (nextId) => {
      if (!nextId) {
        setSelectedIncident(null);
        setSearchParams(
          (prev) => {
            if (!prev.has('incident')) return prev;
            const next = new URLSearchParams(prev);
            next.delete('incident');
            return next;
          },
          { replace: true }
        );
        return;
      }

      const matched = incidents.find(
        (item) => item.id === nextId || item.incidentId === nextId
      );
      const urlKey = matched?.incidentId || nextId;
      setSelectedIncident(null);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('incident', urlKey);
        return next;
      });
    },
    [incidents, setSearchParams]
  );

  // Load full detail (populated reporter, assignee, comments, chronological timeline)
  useEffect(() => {
    if (!isAuthenticated || !selectedIncidentId) return undefined;

    let isMounted = true;

    incidentsApi
      .getById(selectedIncidentId)
      .then((data) => {
        if (!isMounted) return;
        setSelectedIncident(data.incident);
      })
      .catch((error) => {
        if (!isMounted) return;
        const parsed = extractApiError(error, 'Unable to load incident details.');
        showToast('error', parsed.message);
        setSelectedIncident(null);
        setSearchParams(
          (prev) => {
            if (!prev.has('incident')) return prev;
            const next = new URLSearchParams(prev);
            next.delete('incident');
            return next;
          },
          { replace: true }
        );
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, selectedIncidentId, showToast, setSearchParams]);

  const isLoadingDetail = Boolean(
    selectedIncidentId &&
      (!selectedIncident ||
        (selectedIncident.id !== selectedIncidentId &&
          selectedIncident.incidentId !== selectedIncidentId))
  );

  const syncIncidentAfterMutation = useCallback(
    async (updatedIncident) => {
      if (updatedIncident) {
        setSelectedIncident(updatedIncident);
        setIncidents((prev) =>
          prev.map((item) =>
            item.id === updatedIncident.id || item.incidentId === updatedIncident.incidentId
              ? updatedIncident
              : item
          )
        );
      }
      await Promise.all([
        fetchIncidents(),
        fetchStats(),
        fetchUsers(),
        fetchNotifications(),
      ]);
    },
    [fetchIncidents, fetchStats, fetchUsers, fetchNotifications]
  );

  const createIncident = useCallback(
    async (payload) => {
      const data = await incidentsApi.create(payload);
      await Promise.all([
        fetchIncidents(),
        fetchStats(),
        fetchUsers(),
        fetchNotifications(),
      ]);
      showToast('success', data.message || `Incident ${data.incident?.incidentId} created.`);
      return data.incident;
    },
    [fetchIncidents, fetchStats, fetchUsers, fetchNotifications, showToast]
  );

  const updateIncident = useCallback(
    async (incidentId, payload) => {
      const data = await incidentsApi.update(incidentId, payload);
      await syncIncidentAfterMutation(data.incident);
      showToast('success', data.message || 'Incident updated successfully.');
      return data.incident;
    },
    [syncIncidentAfterMutation, showToast]
  );

  const archiveIncident = useCallback(
    async (incidentId) => {
      const data = await incidentsApi.archive(incidentId);
      handleSelectIncidentId(null);
      await Promise.all([
        fetchIncidents(),
        fetchStats(),
        fetchUsers(),
        fetchNotifications(),
      ]);
      showToast('success', data.message || 'Incident archived.');
    },
    [handleSelectIncidentId, fetchIncidents, fetchStats, fetchUsers, fetchNotifications, showToast]
  );

  const addComment = useCallback(
    async (incidentId, text) => {
      const data = await incidentsApi.addComment(incidentId, text);
      await syncIncidentAfterMutation(data.incident);
      showToast('success', 'Investigation comment added.');
      return data.incident;
    },
    [syncIncidentAfterMutation, showToast]
  );

  const updateUserAccess = useCallback(
    async (userId, payload) => {
      const data = await usersApi.updateAccess(userId, payload);
      await fetchUsers();
      showToast('success', data.message || 'User permissions updated.');
      return data.user;
    },
    [fetchUsers, showToast]
  );

  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? value : 1,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setSearchInput('');
    setFilters(DEFAULT_FILTERS);
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchIncidents(),
      fetchStats(),
      fetchUsers(),
      fetchNotifications(),
    ]);
  }, [fetchIncidents, fetchStats, fetchUsers, fetchNotifications]);

  const markNotificationRead = useCallback(async (notificationId) => {
    try {
      const data = await notificationsApi.markRead(notificationId);
      setRawNotifications((prev) =>
        prev.map((item) =>
          item.id === notificationId ? { ...item, isRead: true } : item
        )
      );
      if (typeof data.unreadCount === 'number') {
        setUnreadNotificationCount(data.unreadCount);
      } else {
        setUnreadNotificationCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await notificationsApi.markAllRead();
      setRawNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadNotificationCount(0);
    } catch {
      // Non-fatal
    }
  }, []);

  const assignableUsers = useMemo(
    () =>
      teamUsers.filter(
        (u) =>
          u.isActive !== false &&
          (u.role === 'Admin' || u.role === 'Engineer')
      ),
    [teamUsers]
  );

  const activities = useMemo(
    () =>
      (dashboardData.recentActivity || []).map((act) => ({
        id: act.id,
        type: act.type || 'Incident',
        actor: act.actor?.name || 'System',
        actorInitials: getInitials(act.actor?.name || 'System'),
        action: act.action,
        target: act.incidentId,
        targetId: act.incidentObjectId,
        incidentArchived: Boolean(act.incidentArchived),
        detail: act.detail,
        timestamp: formatRelativeTime(act.createdAt),
        createdAt: act.createdAt,
      })),
    [dashboardData.recentActivity]
  );

  const notifications = useMemo(
    () =>
      rawNotifications.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        subtitle: item.message,
        incidentId: item.incidentId,
        incidentObjectId: item.incidentObjectId,
        time: formatRelativeTime(item.createdAt),
        unread: !item.isRead,
      })),
    [rawNotifications]
  );

  const value = {
    incidents,
    pagination,
    filters,
    globalSearch: searchInput,
    setGlobalSearch: setSearchInput,
    updateFilter,
    resetFilters,
    dashboardData,
    stats: dashboardData.stats,
    slaSummary: dashboardData.slaSummary,
    activities,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    teamMembers: teamUsers,
    assignableUsers,
    currentUser,
    isCreateModalOpen,
    openCreateModal,
    closeCreateModal,
    selectedIncident,
    selectedIncidentId,
    setSelectedIncidentId: handleSelectIncidentId,
    isLoadingIncidents,
    isLoadingStats,
    isLoadingDetail,
    isSimulatingLoad: isLoadingIncidents,
    incidentsError,
    toast,
    showToast,
    dismissToast,
    createIncident,
    updateIncident,
    archiveIncident,
    addComment,
    updateUserAccess,
    refreshAll,
    triggerSimulatedRefresh: refreshAll,
  };

  return <IncidentsContext.Provider value={value}>{children}</IncidentsContext.Provider>;
}
