import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Info,
  XCircle,
} from 'lucide-react';
import {
  AlertSeverity,
  BusRoute,
  ServiceAlert,
} from '../types/transit';
import { validateAlertDraft } from '../lib/validation';
import { DEFAULT_TRAVEL_DATE } from '../data/seedData';

interface AlertsViewProps {
  routes: BusRoute[];
  alerts: ServiceAlert[];
  notificationsEnabled: boolean;
  onToggleNotifications: () => void;
  onAddAlert: (draft: Omit<ServiceAlert, 'id'>) => void;
  onToggleAlertActive: (alertId: string) => void;
}

export function AlertsView({
  routes,
  alerts,
  notificationsEnabled,
  onToggleNotifications,
  onAddAlert,
  onToggleAlertActive,
}: AlertsViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [showForm, setShowForm] = useState(false);
  const [routeId, setRouteId] = useState(routes[0]?.id ?? 'route-saptagiri');
  const [severity, setSeverity] = useState<AlertSeverity>('warning');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(DEFAULT_TRAVEL_DATE);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return alerts.filter((a) =>
      severityFilter === 'all' ? true : a.severity === severityFilter,
    );
  }, [alerts, severityFilter]);

  const activeCount = useMemo(
    () => alerts.filter((a) => a.active).length,
    [alerts],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const draft: Omit<ServiceAlert, 'id'> = {
      routeId,
      severity,
      title: title.trim(),
      message: message.trim(),
      effectiveDate,
      active: true,
    };
    const err = validateAlertDraft(draft);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    onAddAlert(draft);
    setTitle('');
    setMessage('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Delay &amp; Service Alerts
          </h1>
          <p className="text-sm text-muted">
            {activeCount} active passenger {activeCount === 1 ? 'advisory' : 'advisories'} covering delayed buses, cancellations, and holiday schedule changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleNotifications}
            className={`h-10 px-3.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              notificationsEnabled
                ? 'bg-emerald-50 border-nominal text-nominal'
                : 'bg-surface border-line text-muted hover:text-ink'
            }`}
          >
            {notificationsEnabled ? (
              <>
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                Delay banners on
              </>
            ) : (
              <>
                <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                Delay banners off
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="h-10 px-4 bg-accent text-white text-xs font-semibold rounded-lg hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            {showForm ? 'Cancel' : 'Post alert'}
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-ink">
            Publish passenger delay alert
          </h2>
          {formError && (
            <p className="text-xs font-medium text-danger bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="alert-route" className="text-xs font-medium text-muted">
                Route
              </label>
              <select
                id="alert-route"
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="alert-severity" className="text-xs font-medium text-muted">
                Severity
              </label>
              <select
                id="alert-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
              >
                <option value="info">Advisory</option>
                <option value="warning">Delay warning</option>
                <option value="critical">Cancellation / Suspended</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="alert-date" className="text-xs font-medium text-muted">
                Effective date
              </label>
              <input
                id="alert-date"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="alert-title" className="text-xs font-medium text-muted">
              Headline
            </label>
            <input
              id="alert-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              placeholder="e.g. Saptagiri Express delayed 12 min near Alipiri Toll Gate"
              className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="alert-msg" className="text-xs font-medium text-muted">
              Details for commuters
            </label>
            <textarea
              id="alert-msg"
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={320}
              placeholder="Explain impact on transfers and suggest backup buses."
              className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-sm text-ink"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="h-10 px-4 bg-ink text-white text-xs font-semibold rounded-lg hover:bg-ink/90 cursor-pointer"
            >
              Publish notification
            </button>
          </div>
        </form>
      )}

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-subtle rounded-lg w-fit">
        {(['all', 'critical', 'warning', 'info'] as const).map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => setSeverityFilter(level)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap capitalize ${
              severityFilter === level
                ? 'bg-surface text-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            {level === 'all' ? `All (${alerts.length})` : level}
          </button>
        ))}
      </div>

      {/* Alerts feed */}
      <section className="bg-surface border border-line rounded-xl divide-y divide-line">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            No alerts match this filter. All buses in this category are running normally.
          </div>
        ) : (
          filtered.map((alert) => {
            const route = routes.find((r) => r.id === alert.routeId);
            return (
              <article
                key={alert.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  alert.active ? '' : 'opacity-60'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {alert.severity === 'critical' ? (
                    <XCircle
                      className="w-5 h-5 text-danger shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : alert.severity === 'warning' ? (
                    <AlertTriangle
                      className="w-5 h-5 text-warning shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Info
                      className="w-5 h-5 text-accent shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted font-mono tabular-nums">
                      <span>{route?.name ?? alert.routeId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{alert.effectiveDate}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-sans font-semibold ${
                          alert.severity === 'critical'
                            ? 'text-danger'
                            : alert.severity === 'warning'
                              ? 'text-warning'
                              : 'text-accent'
                        }`}
                      >
                        {alert.severity === 'critical'
                          ? 'Cancellation'
                          : alert.severity === 'warning'
                            ? 'Delay warning'
                            : 'Schedule advisory'}
                      </span>
                      {!alert.active && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">Resolved</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-ink">
                      {alert.title}
                    </h2>
                    <p className="text-sm text-muted leading-relaxed">
                      {alert.message}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleAlertActive(alert.id)}
                  className="px-3 py-1.5 text-xs font-medium border border-line rounded-lg text-ink hover:bg-subtle whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {alert.active ? 'Mark resolved' : 'Reopen'}
                </button>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
