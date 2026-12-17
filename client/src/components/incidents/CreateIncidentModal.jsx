import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertCircle, Loader2 } from 'lucide-react';
import { useIncidents } from '../../hooks/useIncidents';
import { extractApiError } from '../../services/api';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_ENVIRONMENTS,
  SERVICES,
} from '../../utils/incidentConstants';

const INITIAL_FORM = {
  title: '',
  category: INCIDENT_CATEGORIES[1], // Application
  severity: 'High',
  service: SERVICES[0],
  environment: INCIDENT_ENVIRONMENTS[0],
  assignedTo: '',
  description: '',
};

export function CreateIncidentModal() {
  const {
    isCreateModalOpen,
    closeCreateModal,
    createIncident,
    assignableUsers,
    currentUser,
  } = useIncidents();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAdmin = currentUser?.role === 'Admin';

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    setErrors({});
    setServerError('');
    setForm(INITIAL_FORM);
    closeCreateModal();
  }, [isSubmitting, closeCreateModal]);

  useEffect(() => {
    if (!isCreateModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreateModalOpen, handleClose]);

  const validate = () => {
    const nextErrors = {};
    if (!form.title.trim()) {
      nextErrors.title = 'Incident title is required.';
    } else if (form.title.trim().length < 5) {
      nextErrors.title = 'Please enter at least 5 characters for clarity.';
    }

    if (!form.service.trim()) {
      nextErrors.service = 'Affected service is required.';
    }

    if (!form.description.trim()) {
      nextErrors.description = 'Description and initial impact details are required.';
    } else if (form.description.trim().length < 10) {
      nextErrors.description = 'Provide at least 10 characters describing the issue.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        severity: form.severity,
        service: form.service.trim(),
        environment: form.environment,
        description: form.description.trim(),
      };
      if (isAdmin && form.assignedTo) {
        payload.assignedTo = form.assignedTo;
      }
      await createIncident(payload);
      setErrors({});
      setServerError('');
      setForm(INITIAL_FORM);
      closeCreateModal();
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to create incident.');
      setServerError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (serverError) setServerError('');
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  return (
    <AnimatePresence>
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-incident-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] dark:bg-black/65"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-zinc-800">
              <div>
                <h2
                  id="create-incident-title"
                  className="text-base font-semibold text-slate-900 dark:text-zinc-100"
                >
                  Create New Incident
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                  Log an engineering incident into the OpsDesk MongoDB queue
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label
                  htmlFor="inc-title"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Incident Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="inc-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  disabled={isSubmitting}
                  placeholder="e.g., Elevated 503 latency on Checkout API us-east-1"
                  className={`mt-1.5 h-9 w-full rounded-lg border px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:opacity-60 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 ${
                    errors.title
                      ? 'border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-zinc-800 dark:focus:border-indigo-400'
                  }`}
                />
                {errors.title && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.title}
                  </p>
                )}
              </div>

              {/* Severity & Category */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="inc-severity"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Severity
                  </label>
                  <select
                    id="inc-severity"
                    value={form.severity}
                    onChange={(e) => updateField('severity', e.target.value)}
                    disabled={isSubmitting}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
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
                    htmlFor="inc-category"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Category
                  </label>
                  <select
                    id="inc-category"
                    value={form.category}
                    onChange={(e) => updateField('category', e.target.value)}
                    disabled={isSubmitting}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {INCIDENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Service & Environment */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="inc-service"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Affected Service <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="inc-service"
                    value={form.service}
                    onChange={(e) => updateField('service', e.target.value)}
                    disabled={isSubmitting}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {SERVICES.map((svc) => (
                      <option key={svc} value={svc}>
                        {svc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inc-env"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Environment
                  </label>
                  <select
                    id="inc-env"
                    value={form.environment}
                    onChange={(e) => updateField('environment', e.target.value)}
                    disabled={isSubmitting}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {INCIDENT_ENVIRONMENTS.map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Admin-only Initial Assignment */}
              {isAdmin && (
                <div>
                  <label
                    htmlFor="inc-assignee"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Assign Engineer (Optional)
                  </label>
                  <select
                    id="inc-assignee"
                    value={form.assignedTo}
                    onChange={(e) => updateField('assignedTo', e.target.value)}
                    disabled={isSubmitting}
                    className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    <option value="">Unassigned (Starts as New)</option>
                    {assignableUsers.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name} ({member.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Description */}
              <div>
                <label
                  htmlFor="inc-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Impact &amp; Initial Diagnostics <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="inc-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Describe symptoms, error rates, affected regions, and suspected triggers..."
                  className={`mt-1.5 w-full rounded-lg border p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:opacity-60 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 ${
                    errors.description
                      ? 'border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-zinc-800 dark:focus:border-indigo-400'
                  }`}
                />
                {errors.description && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500/30 focus:outline-none disabled:opacity-65 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isSubmitting ? 'Creating...' : 'Create Incident'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
