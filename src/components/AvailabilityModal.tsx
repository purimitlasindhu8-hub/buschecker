import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  CheckCircle2,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import {
  BusRoute,
  ConnectionOption,
  DateBusAvailabilityItem,
  JourneyEvaluation,
} from '../types/transit';
import { calculateBookingFare, formatInr } from '../lib/bookingUtils';

interface AvailabilityModalProps {
  evaluation: JourneyEvaluation;
  routes: BusRoute[];
  availability: DateBusAvailabilityItem[];
  notificationsEnabled: boolean;
  onToggleNotifications: () => void;
  onClose: () => void;
  onBookConnection: (option: ConnectionOption) => void;
  onBookRoute: (option: ConnectionOption, origin: string, destination: string) => void;
}

export function AvailabilityModal({
  evaluation,
  routes,
  availability,
  notificationsEnabled,
  onToggleNotifications,
  onClose,
  onBookConnection,
  onBookRoute,
}: AvailabilityModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const runningCount = availability.filter((a) => a.runningCount > 0).length;
  const unavailableCount = availability.length - runningCount;
  const primary = evaluation.primaryConnection;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="availability-modal-title"
      data-testid="availability-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface border border-line rounded-2xl w-full max-w-3xl shadow-xl overflow-hidden animate-modal-pop my-auto max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            {evaluation.status === 'works' ? (
              <CheckCircle2 className="w-6 h-6 text-nominal shrink-0 mt-0.5" aria-hidden="true" />
            ) : evaluation.status === 'delayed_works' ? (
              <AlertTriangle className="w-6 h-6 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <XCircle className="w-6 h-6 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-mono tabular-nums text-muted">
                {evaluation.dayName}, {evaluation.date} · {evaluation.origin} → {evaluation.destination}
              </div>
              <h2
                id="availability-modal-title"
                className={`font-display text-lg sm:text-xl font-bold tracking-tight ${
                  evaluation.status === 'works'
                    ? 'text-nominal'
                    : evaluation.status === 'delayed_works'
                      ? 'text-warning'
                      : 'text-danger'
                }`}
              >
                {evaluation.summaryTitle}
              </h2>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {evaluation.summaryDetail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close availability popup"
            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-subtle cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          {/* Primary working connection or backup CTA */}
          {primary && primary.works && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-semibold text-nominal">
                  Best connection for your time
                </div>
                <div className="text-sm font-bold text-ink flex flex-wrap items-center gap-1.5">
                  {primary.legs.map((leg, i) => (
                    <span key={leg.routeId + leg.scheduledDeparture} className="inline-flex items-center gap-1.5">
                      {i > 0 && <ArrowRight className="w-3.5 h-3.5 text-faint" aria-hidden="true" />}
                      <span>{leg.routeName}</span>
                    </span>
                  ))}
                  <span aria-hidden="true" className="text-faint font-normal">·</span>
                  <span className="font-mono text-xs tabular-nums text-muted font-medium">
                    {primary.legs[0].effectiveDeparture} – {primary.legs[primary.legs.length - 1].effectiveArrival} ({primary.totalMinutes} min)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onBookConnection(primary)}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                Book connection · {formatInr(calculateBookingFare(primary, routes, 1).totalFareInr)}
              </button>
            </div>
          )}

          {!evaluation.works && evaluation.backupSuggestions.length > 0 && (
            <div className="px-4 py-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="text-xs font-semibold text-warning">
                Recommended backup bus available
              </div>
              {evaluation.backupSuggestions.slice(0, 2).map((backup) => (
                <div
                  key={backup.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-ink">
                      {backup.legs.map((l) => l.routeName).join(' → ')}
                    </span>
                    <span className="text-faint mx-1.5">·</span>
                    <span className="font-mono tabular-nums text-nominal font-semibold">
                      {backup.legs[0].effectiveDeparture} – {backup.legs[backup.legs.length - 1].effectiveArrival}
                    </span>
                    <span className="text-faint mx-1.5">·</span>
                    <span className="font-mono tabular-nums text-muted">
                      {formatInr(calculateBookingFare(backup, routes, 1).totalFareInr)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onBookConnection(backup)}
                    className="h-8 px-3 rounded-md bg-nominal text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Book backup
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Full per-date bus availability */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">
                All buses on {evaluation.dayName}, {evaluation.date}
              </h3>
              <span className="text-xs font-mono tabular-nums">
                <span className="font-semibold text-nominal">
                  {runningCount} of {availability.length} running
                </span>
                {unavailableCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-faint mx-1.5">·</span>
                    <span className="font-semibold text-danger">
                      {unavailableCount} unavailable
                    </span>
                  </>
                )}
              </span>
            </div>

            <div className="border border-line rounded-xl divide-y divide-line overflow-hidden">
              {availability.map((item) => {
                const isOpen = item.runningCount > 0;
                const statusColor =
                  item.status === 'suspended' ||
                  item.status === 'cancelled' ||
                  item.status === 'no_service_day'
                    ? 'text-danger'
                    : item.status === 'delayed' || item.status === 'reduced'
                      ? 'text-warning'
                      : 'text-nominal';

                return (
                  <div
                    key={item.route.id}
                    className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isOpen ? 'bg-surface' : 'bg-subtle/40 opacity-85'
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.route.color }}
                          aria-hidden="true"
                        />
                        <span className="font-bold text-ink">{item.route.name}</span>
                        <span aria-hidden="true" className="text-faint text-xs">·</span>
                        <span className={`text-xs font-semibold ${statusColor}`}>
                          {item.statusLabel}
                        </span>
                        {item.coversSelection && (
                          <>
                            <span aria-hidden="true" className="text-faint text-xs">·</span>
                            <span className="text-xs text-accent font-medium">
                              Your corridor
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-muted">
                        {item.route.direction} ·{' '}
                        <span className="font-mono tabular-nums text-ink font-medium">
                          {item.runningCount}/{item.totalDepartures} trips
                        </span>
                        {' · '}
                        <span className={isOpen ? 'text-nominal font-medium' : 'text-danger font-medium'}>
                          {isOpen ? `${item.seatsAvailable} seats left` : '0 seats'}
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums">
                        {item.allDepartures.slice(0, 9).map((dep) => {
                          const depOk = dep.status === 'on_time' || dep.status === 'delayed';
                          return (
                            <span
                              key={`${item.route.id}-m-${dep.originTime}`}
                              className={
                                !depOk
                                  ? 'text-faint line-through'
                                  : dep.delayMinutes > 0
                                    ? 'text-warning font-semibold'
                                    : 'text-ink/85'
                              }
                            >
                              {dep.effectiveOriginTime}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                      <span className="font-mono text-sm font-bold text-ink tabular-nums">
                        {isOpen ? formatInr(item.fareInr) : '—'}
                      </span>
                      {isOpen && item.bookableOption && item.nextDeparture ? (
                        <button
                          type="button"
                          onClick={() =>
                            onBookRoute(
                              item.bookableOption!,
                              item.route.stops[0]?.name ?? 'Start',
                              item.route.stops[item.route.stops.length - 1]?.name ?? 'End',
                            )
                          }
                          className="h-8 px-3 text-xs font-semibold rounded-md bg-accent text-white hover:bg-accent-hover cursor-pointer whitespace-nowrap"
                        >
                          Book {item.nextDeparture.effectiveOriginTime}
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-faint">
                          Unavailable
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-line bg-subtle/30 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleNotifications}
            className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              notificationsEnabled
                ? 'bg-emerald-50 border-nominal text-nominal'
                : 'bg-surface border-line text-ink hover:bg-subtle'
            }`}
          >
            {notificationsEnabled ? (
              <>
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                Notifications enabled
              </>
            ) : (
              <>
                <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                Enable notifications
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 text-xs font-semibold rounded-lg bg-ink text-white hover:bg-ink/90 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
