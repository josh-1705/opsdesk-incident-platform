import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Server,
  Clock,
  UserCheck,
  MessageSquare,
  Send,
  Loader2,
  AlertCircle,
  Trash2,
  History,
  FileText,
  User,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import { useIncidents } from '../../hooks/useIncidents';
import { extractApiError } from '../../services/api';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
} from '../../utils/incidentConstants';
import { PriorityBadge, StatusBadge, SlaBadge } from '../common/Badge';
import {
  formatIncidentDate,
  formatRelativeTime,
  getAssigneeMeta,
  getInitials,
} from '../../utils/formatters';

function IncidentDrawerBody({
  selectedIncident,
  isAdmin,
  canModifyIncident,
  assignableUsers,
  updateIncident,
  archiveIncident,
  addComment,
}) {
  const [commentText, setCommentText] = useState('');
  const [rootCauseDraft, setRootCauseDraft] = useState(selectedIncident.rootCause || '');
  const [resolutionDraft, setResolutionDraft] = useState(
    selectedIncident.resolutionSummary || ''
  );
  const [actionError, setActionError] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const runIncidentUpdate = async (payload) => {
    setActionError('');
    setIsMutating(true);
    try {
      await updateIncident(selectedIncident.id, payload);
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to update incident.');
      setActionError(parsed.message);
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    await runIncidentUpdate({
      rootCause: rootCauseDraft,
      resolutionSummary: resolutionDraft,
    });
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) {
      setActionError('Please enter a comment before posting.');
      return;
    }

    setActionError('');
    setIsSubmittingComment(true);
    try {
      await addComment(selectedIncident.id, trimmed);
      setCommentText('');
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to post comment.');
      setActionError(parsed.message);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleArchive = async () => {
    setActionError('');
    setIsMutating(true);
    try {
      await archiveIncident(selectedIncident.id);
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to archive incident.');
      setActionError(parsed.message);
      setIsMutating(false);
    }
  };

  const assigneeMeta = getAssigneeMeta(selectedIncident.assignedTo);
  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[selectedIncident.status] || [];
  const isReopenable =
    selectedIncident.status === 'Resolved' || selectedIncident.status === 'Closed';
  const hasUnsavedNotes =
    rootCauseDraft.trim() !== (selectedIncident.rootCause || '').trim() ||
    resolutionDraft.trim() !== (selectedIncident.resolutionSummary || '').trim();

  return (
    <>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
          <div>
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
              <Server className="h-3.5 w-3.5" />
              Service &amp; Category
            </span>
            <p className="mt-1 font-medium text-slate-900 dark:text-zinc-100">
              {selectedIncident.service} · {selectedIncident.category}
            </p>
          </div>
          <div>
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              Created
            </span>
            <p className="mt-1 font-medium tabular-nums text-slate-900 dark:text-zinc-100">
              {formatIncidentDate(selectedIncident.createdAt)}
            </p>
          </div>
          <div>
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
              <User className="h-3.5 w-3.5" />
              Reported By
            </span>
            <p className="mt-1 font-medium text-slate-900 dark:text-zinc-100">
              {selectedIncident.createdBy?.name || 'Unknown'}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Environment</span>
            <p className="mt-1 font-medium text-slate-900 dark:text-zinc-100">
              {selectedIncident.environment}
            </p>
          </div>
          {selectedIncident.resolvedAt && (
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Resolved At</span>
              <p className="mt-1 font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatIncidentDate(selectedIncident.resolvedAt)}
              </p>
            </div>
          )}
          {selectedIncident.closedAt && (
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Closed At</span>
              <p className="mt-1 font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                {formatIncidentDate(selectedIncident.closedAt)}
              </p>
            </div>
          )}
        </div>

        {/* SLA Tracking */}
        {selectedIncident.sla && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
                SLA Tracking ({selectedIncident.severity})
              </span>
              <SlaBadge status={selectedIncident.sla.status} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-500 dark:text-zinc-400">
                  Response Target ({selectedIncident.sla.responseTargetMins}m)
                </span>
                <p className="mt-0.5 font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatIncidentDate(selectedIncident.sla.responseDeadline)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                  {selectedIncident.sla.firstRespondedAt
                    ? `Responded ${formatIncidentDate(selectedIncident.sla.firstRespondedAt)}`
                    : selectedIncident.sla.responseMet
                      ? 'Response within window'
                      : 'Response deadline passed'}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">
                  Resolution Target ({Math.round(selectedIncident.sla.resolutionTargetMins / 60)}h)
                </span>
                <p className="mt-0.5 font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatIncidentDate(selectedIncident.sla.resolutionDeadline)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                  {selectedIncident.resolvedAt
                    ? `Resolved ${formatIncidentDate(selectedIncident.resolvedAt)}`
                    : 'Active resolution clock'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Description */}
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
            Incident Summary
          </h3>
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-zinc-300">
            {selectedIncident.description}
          </p>
        </div>

        {/* Status Controls */}
        <div>
          <span className="block text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
            Workflow Status
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {INCIDENT_STATUSES.map((status) => {
              const isCurrent = selectedIncident.status === status;
              const isTransitionValid = allowedTransitions.includes(status);
              const isReopenAction = isReopenable && status === 'Investigating';
              const disabled =
                !canModifyIncident || isMutating || isCurrent || !isTransitionValid;

              return (
                <button
                  key={status}
                  type="button"
                  disabled={disabled}
                  title={
                    !canModifyIncident
                      ? 'Reporters cannot change incident status'
                      : isCurrent
                        ? 'Current status'
                        : !isTransitionValid
                          ? `Cannot transition from ${selectedIncident.status} to ${status}`
                          : isReopenAction
                            ? 'Reopen incident for further investigation'
                            : `Transition to ${status}`
                  }
                  onClick={() => runIncidentUpdate({ status })}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    isCurrent
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : !canModifyIncident || !isTransitionValid
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {isReopenAction && <RotateCcw className="h-3 w-3" />}
                  {isReopenAction ? 'Reopen Incident' : status}
                </button>
              );
            })}
          </div>
        </div>

        {/* Severity & Assignee Controls */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="drawer-severity"
              className="block text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400"
            >
              Severity
            </label>
            <select
              id="drawer-severity"
              value={selectedIncident.severity}
              disabled={!canModifyIncident || isMutating}
              onChange={(e) => runIncidentUpdate({ severity: e.target.value })}
              className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="drawer-assignee"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Assigned Engineer
            </label>
            <div className="mt-2 flex items-center gap-2">
              {assigneeMeta && (
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${assigneeMeta.avatarColor}`}
                >
                  {assigneeMeta.initials}
                </span>
              )}
              {isAdmin ? (
                <select
                  id="drawer-assignee"
                  value={selectedIncident.assignedTo?.id || ''}
                  disabled={isMutating}
                  onChange={(e) =>
                    runIncidentUpdate({
                      assignedTo: e.target.value || null,
                    })
                  }
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="">Unassigned</option>
                  {assignableUsers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} ({member.role})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="truncate text-xs font-medium text-slate-800 dark:text-zinc-200">
                  {assigneeMeta?.name || 'Unassigned'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Root Cause & Resolution Summary */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          <div className="flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-slate-400" />
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
              Investigation &amp; Resolution Notes
            </h3>
          </div>

          {canModifyIncident ? (
            <form onSubmit={handleSaveNotes} className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="drawer-root-cause"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Root Cause
                </label>
                <textarea
                  id="drawer-root-cause"
                  rows={2}
                  value={rootCauseDraft}
                  onChange={(e) => setRootCauseDraft(e.target.value)}
                  disabled={isMutating}
                  placeholder="Document the confirmed or suspected root cause..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label
                  htmlFor="drawer-resolution"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Resolution Summary
                </label>
                <textarea
                  id="drawer-resolution"
                  rows={2}
                  value={resolutionDraft}
                  onChange={(e) => setResolutionDraft(e.target.value)}
                  disabled={isMutating}
                  placeholder="Summarize mitigation steps and permanent fix..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isMutating || !hasUnsavedNotes}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  {isMutating && <Loader2 className="h-3 w-3 animate-spin" />}
                  Save Notes
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-3 space-y-2 text-xs">
              <div>
                <span className="font-medium text-slate-500 dark:text-zinc-400">
                  Root Cause:{' '}
                </span>
                <span className="text-slate-700 dark:text-zinc-300">
                  {selectedIncident.rootCause || 'Not documented yet.'}
                </span>
              </div>
              <div>
                <span className="font-medium text-slate-500 dark:text-zinc-400">
                  Resolution:{' '}
                </span>
                <span className="text-slate-700 dark:text-zinc-300">
                  {selectedIncident.resolutionSummary || 'Pending resolution.'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Investigation Comments */}
        <div>
          <div className="flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
              Comments ({selectedIncident.comments?.length || 0})
            </h3>
          </div>

          <form onSubmit={handleAddComment} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              disabled={isSubmittingComment}
              placeholder="Add an investigation update or comment..."
              aria-label="Add incident comment"
              className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={isSubmittingComment || !commentText.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              {isSubmittingComment ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Post
            </button>
          </form>

          <div className="mt-3 space-y-2.5">
            {!selectedIncident.comments || selectedIncident.comments.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-zinc-500">
                No comments yet.
              </p>
            ) : (
              selectedIncident.comments.map((comment) => (
                <div
                  key={comment.id}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[9px] font-semibold text-white">
                        {getInitials(comment.author?.name || 'User')}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {comment.author?.name || 'Team Member'}
                      </span>
                      {comment.author?.role && (
                        <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {comment.author.role}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                      {formatRelativeTime(comment.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-zinc-300">
                    {comment.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chronological Investigation Timeline */}
        <div>
          <div className="flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-slate-400" />
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-zinc-400">
              Investigation Timeline ({selectedIncident.timeline?.length || 0})
            </h3>
          </div>

          <div className="mt-3 space-y-3 border-l border-slate-200 pl-4 dark:border-zinc-800">
            {(selectedIncident.timeline || []).map((entry) => (
              <div key={entry.id} className="relative text-xs">
                <span className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full bg-indigo-500 ring-4 ring-white dark:ring-zinc-900" />
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-slate-700 dark:text-zinc-300">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {entry.actor?.name || 'System'}
                    </span>{' '}
                    {entry.action}
                  </p>
                  <span className="shrink-0 text-[11px] text-slate-400 dark:text-zinc-500">
                    {formatIncidentDate(entry.createdAt)}
                  </span>
                </div>
                {entry.detail && (
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    {entry.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer (Admin Archive Action) */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-3 text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-400">
        <span>Persisted in MongoDB Atlas</span>
        {isAdmin && (
          <div className="flex items-center gap-2">
            {confirmArchive ? (
              <>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={handleArchive}
                  className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  Confirm Archive
                </button>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => setConfirmArchive(false)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmArchive(true)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Archive
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

export function IncidentDetailDrawer() {
  const {
    selectedIncident,
    selectedIncidentId,
    setSelectedIncidentId,
    isLoadingDetail,
    updateIncident,
    archiveIncident,
    addComment,
    assignableUsers,
    currentUser,
    showToast,
  } = useIncidents();

  const [copiedLink, setCopiedLink] = useState(false);

  const isOpen = Boolean(selectedIncidentId);
  const isAdmin = currentUser?.role === 'Admin';
  const canModifyIncident =
    currentUser?.role === 'Admin' || currentUser?.role === 'Engineer';

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setSelectedIncidentId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, setSelectedIncidentId]);

  const handleClose = () => {
    setCopiedLink(false);
    setSelectedIncidentId(null);
  };

  const handleCopyIncidentLink = async () => {
    if (!selectedIncident) return;
    const shareUrl = `${window.location.origin}/incidents?incident=${encodeURIComponent(selectedIncident.incidentId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      showToast('success', `Copied link for ${selectedIncident.incidentId}`);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('error', 'Unable to copy link to clipboard.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Incident details"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] dark:bg-black/60"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-zinc-800">
              <div className="min-w-0">
                {selectedIncident ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {selectedIncident.incidentId}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyIncidentLink}
                        title="Copy direct incident link"
                        aria-label={`Copy link for ${selectedIncident.incidentId}`}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        {copiedLink ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <PriorityBadge priority={selectedIncident.severity} />
                      <StatusBadge status={selectedIncident.status} />
                      {selectedIncident.sla && <SlaBadge status={selectedIncident.sla.status} />}
                    </div>
                    <h2 className="mt-2 text-base font-semibold leading-snug text-slate-900 dark:text-zinc-100">
                      {selectedIncident.title}
                    </h2>
                  </>
                ) : (
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    Loading incident...
                  </h2>
                )}
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close incident details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isLoadingDetail || !selectedIncident ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-xs text-slate-500 dark:text-zinc-400">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
                <span>Loading incident details and timeline...</span>
              </div>
            ) : (
              <IncidentDrawerBody
                key={selectedIncident.id}
                selectedIncident={selectedIncident}
                isAdmin={isAdmin}
                canModifyIncident={canModifyIncident}
                assignableUsers={assignableUsers}
                updateIncident={updateIncident}
                archiveIncident={archiveIncident}
                addComment={addComment}
              />
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
