import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Ticket,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_HOLIDAY_DEMO_DATE,
  DEFAULT_NYE_DEMO_DATE,
  DEFAULT_REPUBLIC_DEMO_DATE,
  DEFAULT_TRAVEL_DATE,
} from '../data/seedData';
import { BusCorridorAnimation } from './BusCorridorAnimation';
import {
  BusBooking,
  BusRoute,
  ConnectionOption,
  HolidayException,
  JourneyEvaluation,
  LiveRouteStatus,
  SavedTrip,
} from '../types/transit';
import { getAllStops, getDateBusAvailability } from '../lib/transitEngine';
import { calculateBookingFare, formatInr } from '../lib/bookingUtils';

interface PlannerViewProps {
  routes: BusRoute[];
  holidays: HolidayException[];
  liveStatuses: Record<string, LiveRouteStatus>;
  savedTrips: SavedTrip[];
  bookings: BusBooking[];
  origin: string;
  destination: string;
  travelDate: string;
  preferredTime: string;
  evaluation: JourneyEvaluation;
  onChangeOrigin: (v: string) => void;
  onChangeDestination: (v: string) => void;
  onChangeDate: (v: string) => void;
  onChangeTime: (v: string) => void;
  onSwapStops: () => void;
  onCheck: () => void;
  onSaveTrip: (trip: Omit<SavedTrip, 'id'>) => void;
  onDeleteTrip: (tripId: string) => void;
  onLoadTrip: (trip: SavedTrip) => void;
  onOpenTimetables: () => void;
  onOpenLiveTrack: () => void;
  onOpenBooking: (option: ConnectionOption) => void;
  onOpenRouteBooking: (option: ConnectionOption, busOrigin: string, busDest: string) => void;
  onOpenAlerts: () => void;
}

const DATE_PRESETS = [
  { date: DEFAULT_TRAVEL_DATE, label: 'Dec 30 · Normal' },
  { date: DEFAULT_NYE_DEMO_DATE, label: 'Dec 31 · Eve delay' },
  { date: DEFAULT_HOLIDAY_DEMO_DATE, label: 'Jan 1 · Holiday' },
  { date: '2027-01-03', label: 'Jan 3 · Sunday' },
  { date: '2027-01-14', label: 'Jan 14 · Sankranti' },
  { date: DEFAULT_REPUBLIC_DEMO_DATE, label: 'Jan 26 · Republic' },
];

function ItineraryTimeline({ option }: { option: ConnectionOption }) {
  return (
    <div className="space-y-4">
      {option.legs.map((leg, idx) => {
        const isUnavailable =
          leg.status === 'cancelled' || leg.status === 'holiday_suspended';
        const isDelayed = leg.status === 'delayed';
        return (
          <div key={`${leg.routeId}-${leg.scheduledDeparture}-${idx}`}>
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5 py-3.5 px-4 bg-subtle/60 border border-line rounded-lg">
              <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-1 min-w-[140px]">
                <span
                  className="text-xs font-semibold px-2.5 py-1 rounded text-white whitespace-nowrap"
                  style={{ backgroundColor: leg.routeColor }}
                >
                  {leg.routeName}
                </span>
                <span className="text-[11px] text-muted font-medium">
                  {leg.isBackup ? 'Backup AC Coach' : 'AC Express Coach'}
                </span>
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink">
                  <span className="font-semibold">{leg.fromStop}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-faint shrink-0" aria-hidden="true" />
                  <span className="font-semibold">{leg.toStop}</span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted font-mono tabular-nums">
                  <span>
                    Dep {leg.effectiveDeparture}
                    {isDelayed && leg.effectiveDeparture !== leg.scheduledDeparture && (
                      <span className="text-faint line-through ml-1.5">
                        {leg.scheduledDeparture}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Arr {leg.effectiveArrival}
                    {isDelayed && leg.effectiveArrival !== leg.scheduledArrival && (
                      <span className="text-faint line-through ml-1.5">
                        {leg.scheduledArrival}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{leg.durationMinutes} min ride</span>
                </div>

                <div className="text-xs">
                  {isUnavailable ? (
                    <span className="text-danger font-medium">
                      {leg.status === 'holiday_suspended' ? 'Suspended (holiday/schedule)' : 'Cancelled'} — {leg.statusNote}
                    </span>
                  ) : isDelayed ? (
                    <span className="text-warning font-medium">
                      Delayed +{leg.delayMinutes} min — {leg.statusNote}
                    </span>
                  ) : (
                    <span className="text-nominal font-medium">On time</span>
                  )}
                </div>
              </div>
            </div>

            {option.type === 'two_bus' && idx === 0 && (
              <div className="flex items-center gap-3 pl-5 py-2.5 text-xs">
                <div className="h-5 w-px bg-line ml-2" aria-hidden="true" />
                <Clock className="w-3.5 h-3.5 text-faint shrink-0" aria-hidden="true" />
                <span className="font-medium text-ink">
                  Transfer at {option.transferStop}
                </span>
                <span aria-hidden="true" className="text-faint">·</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    (option.transferMinutes ?? 0) < 6
                      ? 'text-danger'
                      : (option.transferMinutes ?? 0) < 10
                        ? 'text-warning'
                        : 'text-muted'
                  }`}
                >
                  {(option.transferMinutes ?? 0) < 0
                    ? `Missed by ${Math.abs(option.transferMinutes ?? 0)} min`
                    : `${option.transferMinutes} min wait`}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function PlannerView({
  routes,
  holidays,
  liveStatuses,
  savedTrips,
  bookings,
  origin,
  destination,
  travelDate,
  preferredTime,
  evaluation,
  onChangeOrigin,
  onChangeDestination,
  onChangeDate,
  onChangeTime,
  onSwapStops,
  onCheck,
  onSaveTrip,
  onDeleteTrip,
  onLoadTrip,
  onOpenTimetables,
  onOpenLiveTrack,
  onOpenBooking,
  onOpenRouteBooking,
  onOpenAlerts,
}: PlannerViewProps) {
  const allStops = useMemo(() => getAllStops(routes), [routes]);
  const dateAvailability = useMemo(
    () =>
      getDateBusAvailability(
        travelDate,
        routes,
        holidays,
        liveStatuses,
        origin,
        destination,
        preferredTime,
        bookings,
      ),
    [travelDate, routes, holidays, liveStatuses, origin, destination, preferredTime, bookings],
  );
  const runningBusesCount = useMemo(
    () => dateAvailability.filter((item) => item.runningCount > 0).length,
    [dateAvailability],
  );
  const unavailableBusesCount = dateAvailability.length - runningBusesCount;
  const [selectedBackupId, setSelectedBackupId] = useState<string | null>(null);
  const [tripLabel, setTripLabel] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);

  const activeBackup = useMemo(
    () => evaluation.backupSuggestions.find((b) => b.id === selectedBackupId) ?? null,
    [evaluation.backupSuggestions, selectedBackupId],
  );

  const displayedConnection = activeBackup ?? evaluation.primaryConnection;
  const activeDelayedCount = useMemo(
    () =>
      Object.values(liveStatuses).filter(
        (s) => s.status === 'delayed' || s.status === 'cancelled',
      ).length,
    [liveStatuses],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedBackupId(null);
    onCheck();
  };

  const handleSaveCurrentTrip = (e: React.FormEvent) => {
    e.preventDefault();
    const label = tripLabel.trim() || `${origin} to ${destination}`;
    onSaveTrip({
      label: label.slice(0, 80),
      origin,
      destination,
      preferredTime,
      notifyOnDelay: true,
    });
    setTripLabel('');
    setShowSaveInput(false);
  };

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <div className="space-y-1 max-w-3xl animate-fade-up">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink leading-tight">
            Verify your Tirupati bus connection before you leave
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            Live Tirupati &amp; Tirumala corridor schedules with automatic festival exceptions (New Year, Sankranti, Republic Day), failure explanations, and relief coach backups.
          </p>
        </div>
        <div className="animate-fade-up-delay">
          <BusCorridorAnimation
            routeCodeLeft={displayedConnection?.legs[0]?.routeCode ?? 'Saptagiri'}
            routeCodeRight={
              displayedConnection?.legs[1]?.routeCode ??
              displayedConnection?.legs[0]?.routeCode ??
              'Venkata'
            }
            status={activeBackup ? 'works' : evaluation.status}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-up-delay">
        {/* Left: Journey Form */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleSubmit}
            className="bg-surface border border-line rounded-xl p-5 space-y-3.5"
          >
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-ink">Plan journey</h2>
              <p className="text-xs text-muted">
                {routes.length} routes configured · {holidays.length} holiday exceptions active
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="planner-origin"
                  className="block text-xs font-medium text-muted"
                >
                  Origin stop
                </label>
                <select
                  id="planner-origin"
                  value={origin}
                  onChange={(e) => {
                    setSelectedBackupId(null);
                    onChangeOrigin(e.target.value);
                  }}
                  className="w-full h-11 px-3 bg-surface border border-line rounded-lg text-sm text-ink focus:border-accent"
                >
                  {allStops.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end -my-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBackupId(null);
                    onSwapStops();
                  }}
                  aria-label="Swap origin and destination stops"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink hover:bg-subtle rounded-md transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  Swap stops
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="planner-destination"
                  className="block text-xs font-medium text-muted"
                >
                  Destination stop
                </label>
                <select
                  id="planner-destination"
                  value={destination}
                  onChange={(e) => {
                    setSelectedBackupId(null);
                    onChangeDestination(e.target.value);
                  }}
                  className="w-full h-11 px-3 bg-surface border border-line rounded-lg text-sm text-ink focus:border-accent"
                >
                  {allStops.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label
                    htmlFor="planner-date"
                    className="block text-xs font-medium text-muted"
                  >
                    Travel date
                  </label>
                  <input
                    id="planner-date"
                    type="date"
                    value={travelDate}
                    onChange={(e) => {
                      setSelectedBackupId(null);
                      onChangeDate(e.target.value);
                    }}
                    className="w-full h-11 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink focus:border-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="planner-time"
                    className="block text-xs font-medium text-muted"
                  >
                    Depart around
                  </label>
                  <input
                    id="planner-time"
                    type="time"
                    value={preferredTime}
                    onChange={(e) => {
                      setSelectedBackupId(null);
                      onChangeTime(e.target.value);
                    }}
                    className="w-full h-11 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink focus:border-accent"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-muted">
                Quick date checks
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {DATE_PRESETS.map((preset) => {
                  const active = travelDate === preset.date;
                  return (
                    <button
                      key={preset.date}
                      type="button"
                      onClick={() => {
                        setSelectedBackupId(null);
                        onChangeDate(preset.date);
                      }}
                      className={`px-2.5 py-2 text-xs font-medium rounded-md border text-left transition-colors cursor-pointer truncate ${
                        active
                          ? 'bg-accent/10 border-accent text-accent'
                          : 'bg-subtle/60 border-line text-muted hover:text-ink hover:bg-subtle'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="btn-sheen w-full h-11 px-4 bg-accent text-white text-sm font-semibold rounded-lg hover:bg-accent-hover transition-all duration-200 cursor-pointer"
            >
              Check Connection
            </button>

            <div className="flex items-center justify-between pt-1 text-xs text-muted border-t border-line">
              <button
                type="button"
                onClick={() => setShowSaveInput((v) => !v)}
                className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-accent transition-colors cursor-pointer py-1"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                Save daily commute
              </button>
              <button
                type="button"
                onClick={activeDelayedCount > 0 ? onOpenAlerts : onOpenLiveTrack}
                className="font-medium text-muted hover:text-ink transition-colors cursor-pointer py-1"
              >
                {activeDelayedCount > 0
                  ? `${activeDelayedCount} active delay alert${activeDelayedCount === 1 ? '' : 's'}`
                  : 'View live map'}
              </button>
            </div>

            {showSaveInput && (
              <div className="flex gap-2 pt-1">
                <label htmlFor="save-trip-label" className="sr-only">
                  Commute name
                </label>
                <input
                  id="save-trip-label"
                  type="text"
                  value={tripLabel}
                  onChange={(e) => setTripLabel(e.target.value)}
                  placeholder="e.g. Weekday Morning Shift"
                  maxLength={80}
                  className="flex-1 h-9 px-3 bg-surface border border-line rounded-lg text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentTrip}
                  className="h-9 px-3 bg-ink text-white text-xs font-medium rounded-lg hover:bg-ink/90 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            )}
          </form>

          {/* Saved Commutes */}
          <section className="bg-surface border border-line rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Saved commutes</h2>
              <span className="text-xs text-faint tabular-nums">
                {savedTrips.length} saved
              </span>
            </div>
            {savedTrips.length === 0 ? (
              <p className="text-xs text-muted py-2">
                Save your frequent origin-destination pairs above for one-click checks.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {savedTrips.map((trip) => (
                  <li
                    key={trip.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBackupId(null);
                        onLoadTrip(trip);
                      }}
                      className="text-left min-w-0 flex-1 group cursor-pointer"
                    >
                      <div className="text-sm font-medium text-ink group-hover:text-accent truncate">
                        {trip.label}
                      </div>
                      <div className="text-xs text-muted truncate font-mono tabular-nums">
                        {trip.origin} → {trip.destination} · {trip.preferredTime}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrip(trip.id)}
                      aria-label={`Remove saved commute ${trip.label}`}
                      className="p-2 text-faint hover:text-danger rounded-md transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Connection Verdict & Backup Suggestions */}
        <div className="lg:col-span-7 space-y-6">
          <section
            aria-live="polite"
            data-testid="connection-verdict"
            className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5"
          >
            {/* Verdict header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-line">
              <div className="flex items-start gap-3">
                {activeBackup ? (
                  <CheckCircle2
                    className="w-6 h-6 text-nominal shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : evaluation.status === 'works' ? (
                  <CheckCircle2
                    className="w-6 h-6 text-nominal shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : evaluation.status === 'delayed_works' ? (
                  <AlertTriangle
                    className="w-6 h-6 text-warning shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="w-6 h-6 text-danger shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted font-mono tabular-nums">
                    {evaluation.dayName}, {evaluation.date} · {evaluation.origin} → {evaluation.destination}
                  </div>
                  <h2
                    className={`text-xl font-bold tracking-tight ${
                      activeBackup
                        ? 'text-nominal'
                        : evaluation.status === 'works'
                          ? 'text-nominal'
                          : evaluation.status === 'delayed_works'
                            ? 'text-warning'
                            : 'text-danger'
                    }`}
                  >
                    {activeBackup
                      ? `Viewing backup: ${activeBackup.legs.map((l) => l.routeName).join(' → ')}`
                      : evaluation.summaryTitle}
                  </h2>
                  <p className="text-sm text-muted leading-relaxed">
                    {activeBackup
                      ? activeBackup.backupReason ?? activeBackup.explanation
                      : evaluation.summaryDetail}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {displayedConnection && displayedConnection.works && (
                  <button
                    type="button"
                    onClick={() => onOpenBooking(displayedConnection)}
                    data-testid="book-primary-btn"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                    Book ticket ·{' '}
                    {formatInr(
                      calculateBookingFare(displayedConnection, routes, 1).totalFareInr,
                    )}
                  </button>
                )}
                {activeBackup && (
                  <button
                    type="button"
                    onClick={() => setSelectedBackupId(null)}
                    className="text-xs font-medium text-accent hover:underline whitespace-nowrap cursor-pointer px-1"
                  >
                    Back to primary check
                  </button>
                )}
              </div>
            </div>

            {/* Holiday exceptions applied on this date */}
            {evaluation.appliedHolidays.length > 0 && (
              <div className="px-4 py-2.5 bg-amber-50/70 border border-amber-200 rounded-lg flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <Calendar className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
                <span className="font-semibold text-warning">
                  Holiday schedule applied:
                </span>
                <span className="text-ink/90">
                  {evaluation.appliedHolidays
                    .map((h) => {
                      const routeName =
                        routes.find((r) => r.id === h.routeId)?.name ?? h.routeId;
                      return `${h.holidayName} (${routeName}: ${h.exceptionType.replace('_', ' ')})`;
                    })
                    .join(' · ')}
                </span>
              </div>
            )}

            {/* Failure breakdown */}
            {!activeBackup && !evaluation.works && evaluation.failureReasons.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-ink">
                  Why this connection fails
                </h3>
                <ul className="space-y-1.5">
                  {evaluation.failureReasons.map((reason, idx) => (
                    <li
                      key={`${reason.code}-${idx}`}
                      className="px-4 py-2.5 bg-red-50/60 border border-red-200 rounded-lg text-sm space-y-0.5"
                    >
                      <div className="font-semibold text-danger">
                        {reason.title}
                      </div>
                      <p className="text-xs text-ink/85 leading-relaxed">
                        {reason.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Hoist backup bus recommendation directly above itinerary when primary fails */}
            {!activeBackup && !evaluation.works && evaluation.backupSuggestions.length > 0 && (
              <div
                data-testid="backup-suggestions-inline"
                className="px-4 py-3 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-2.5"
              >
                <div className="text-xs font-semibold text-nominal">
                  Recommended backup bus{evaluation.backupSuggestions.length > 1 ? 'es' : ''}
                </div>
                <div className="divide-y divide-emerald-200/70">
                  {evaluation.backupSuggestions.map((backup) => {
                    const summaryPath = backup.legs
                      .map((l) => l.routeName)
                      .join(' → ');
                    const first = backup.legs[0];
                    const last = backup.legs[backup.legs.length - 1];
                    const fareTotal = calculateBookingFare(backup, routes, 1).totalFareInr;
                    return (
                      <div
                        key={backup.id}
                        className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                            <span>{summaryPath}</span>
                            <span aria-hidden="true" className="text-faint">·</span>
                            <span className="font-mono tabular-nums text-nominal">
                              {first.effectiveDeparture} – {last.effectiveArrival}
                            </span>
                            <span aria-hidden="true" className="text-faint">·</span>
                            <span className="text-xs font-normal text-muted font-mono tabular-nums">
                              {backup.totalMinutes} min · {formatInr(fareTotal)}
                            </span>
                          </div>
                          <p className="text-xs text-ink/80">
                            {backup.backupReason ?? backup.explanation}
                            {backup.transferStop && backup.transferMinutes !== undefined
                              ? ` (${backup.transferMinutes} min wait at ${backup.transferStop})`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenBooking(backup)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-md bg-accent text-white hover:bg-accent-hover whitespace-nowrap cursor-pointer"
                          >
                            Book
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedBackupId(backup.id)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-md bg-nominal text-white hover:opacity-90 whitespace-nowrap cursor-pointer"
                          >
                            View backup
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step-by-step itinerary */}
            {displayedConnection && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-semibold text-ink">
                    {activeBackup
                      ? 'Backup itinerary'
                      : displayedConnection.type === 'two_bus'
                        ? 'Two-bus itinerary'
                        : 'Direct itinerary'}
                  </span>
                  <span className="font-mono tabular-nums">
                    Total {displayedConnection.totalMinutes} min
                  </span>
                </div>
                <ItineraryTimeline option={displayedConnection} />
              </div>
            )}

            {/* Footer action row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line text-xs">
              <span className="text-muted">
                Minimum safe transfer buffer: <span className="font-mono tabular-nums font-medium text-ink">6 min</span>
              </span>
              <button
                type="button"
                onClick={onOpenTimetables}
                className="font-medium text-accent hover:underline cursor-pointer"
              >
                Inspect full date timetable →
              </button>
            </div>
          </section>

          {/* Backup Suggestions (shown below when primary works or when inspecting a backup) */}
          {(evaluation.works || activeBackup) && evaluation.backupSuggestions.length > 0 && (
            <section
              data-testid="backup-suggestions"
              className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    {evaluation.works
                      ? 'Backup & relief bus options'
                      : 'Recommended backup buses'}
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    {evaluation.works
                      ? 'Alternative services available if your primary bus is delayed or cancelled.'
                      : 'These working alternatives bypass the cancelled or delayed leg on your selected date.'}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-line">
                {evaluation.backupSuggestions.map((backup) => {
                  const isSelected = activeBackup?.id === backup.id;
                  const summaryPath = backup.legs
                    .map((l) => l.routeName)
                    .join(' → ');
                  const first = backup.legs[0];
                  const last = backup.legs[backup.legs.length - 1];
                  const fareTotal = calculateBookingFare(backup, routes, 1).totalFareInr;
                  return (
                    <div
                      key={backup.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                          <span>{summaryPath}</span>
                          <span aria-hidden="true" className="text-faint">·</span>
                          <span className="font-mono tabular-nums text-nominal">
                            {first.effectiveDeparture} – {last.effectiveArrival}
                          </span>
                          <span aria-hidden="true" className="text-faint">·</span>
                          <span className="text-xs font-normal text-muted font-mono tabular-nums">
                            {backup.totalMinutes} min · {formatInr(fareTotal)}
                          </span>
                        </div>
                        <p className="text-xs text-muted leading-relaxed">
                          {backup.backupReason ?? backup.explanation}
                          {backup.transferStop && backup.transferMinutes !== undefined
                            ? ` (${backup.transferMinutes} min transfer at ${backup.transferStop})`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenBooking(backup)}
                          className="px-3 py-2 text-xs font-semibold rounded-lg bg-accent text-white hover:bg-accent-hover whitespace-nowrap transition-colors cursor-pointer"
                        >
                          Book
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedBackupId(backup.id)}
                          className={`px-3.5 py-2 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-nominal text-white border-nominal'
                              : 'bg-surface border-line text-ink hover:bg-subtle'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'View backup'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Date-reactive Bus & Seat Availability Panel */}
      <section
        data-testid="date-bus-availability"
        aria-live="polite"
        className="bg-surface border border-line rounded-xl overflow-hidden animate-fade-up"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-ink tracking-tight">
              Buses available on {evaluation.dayName}, {travelDate}
            </h2>
            <p className="text-xs text-muted">
              Automatically updates whenever you change the travel date — showing live schedules, holiday suspensions, seat counts, and fares.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums shrink-0">
            <span className="font-semibold text-nominal">
              {runningBusesCount} of {dateAvailability.length} running
            </span>
            {unavailableBusesCount > 0 && (
              <>
                <span aria-hidden="true" className="text-faint mx-1.5">·</span>
                <span className="font-semibold text-danger">
                  {unavailableBusesCount} unavailable
                </span>
              </>
            )}
          </div>
        </div>

        <div className="divide-y divide-line">
          {dateAvailability.map((item) => {
            const isAvailable = item.runningCount > 0;
            const statusColorClass =
              item.status === 'suspended' ||
              item.status === 'cancelled' ||
              item.status === 'no_service_day'
                ? 'text-danger'
                : item.status === 'delayed' || item.status === 'reduced'
                  ? 'text-warning'
                  : 'text-nominal';

            return (
              <article
                key={item.route.id}
                data-testid={`avail-bus-${item.route.id}`}
                className={`px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isAvailable ? '' : 'bg-subtle/35 opacity-85'
                }`}
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.route.color }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm sm:text-base font-bold text-ink">
                      {item.route.name}
                    </h3>
                    <span aria-hidden="true" className="text-faint text-xs">·</span>
                    <span className={`text-xs font-semibold ${statusColorClass}`}>
                      {item.statusLabel}
                    </span>
                    {item.route.isBackup && (
                      <>
                        <span aria-hidden="true" className="text-faint text-xs">·</span>
                        <span className="text-xs text-muted font-medium">
                          Backup relief coach
                        </span>
                      </>
                    )}
                    {item.coversSelection && (
                      <>
                        <span aria-hidden="true" className="text-faint text-xs">·</span>
                        <span className="text-xs text-accent font-medium">
                          Matches your route
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-muted leading-relaxed">
                    {item.route.direction} ·{' '}
                    <span className="font-mono tabular-nums text-ink font-medium">
                      {item.runningCount}/{item.totalDepartures} departures running
                    </span>{' '}
                    · {item.reason}
                  </p>

                  {/* Actual departure times on this travel date */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs font-mono tabular-nums">
                    <span className="font-sans text-faint font-medium mr-1">
                      Times:
                    </span>
                    {item.allDepartures.map((dep) => {
                      const depOk =
                        dep.status === 'on_time' || dep.status === 'delayed';
                      return (
                        <span
                          key={`${item.route.id}-t-${dep.originTime}`}
                          className={
                            !depOk
                              ? 'text-faint line-through'
                              : dep.delayMinutes > 0
                                ? 'text-warning font-semibold'
                                : 'text-ink'
                          }
                          title={dep.note}
                        >
                          {dep.effectiveOriginTime}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex lg:flex-col items-center lg:items-end justify-between gap-2.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-line shrink-0 min-w-[155px]">
                  <div className="text-left lg:text-right">
                    <div className="font-mono text-sm font-bold text-ink tabular-nums">
                      {isAvailable ? formatInr(item.fareInr) : '—'}
                      {isAvailable && (
                        <span className="text-[11px] font-sans font-normal text-muted ml-1">
                          / seat
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-xs font-mono tabular-nums font-medium ${
                        !isAvailable
                          ? 'text-danger'
                          : item.seatsAvailable <= 6
                            ? 'text-warning'
                            : 'text-nominal'
                      }`}
                    >
                      {isAvailable
                        ? `${item.seatsAvailable} of ${item.seatsTotal} seats left`
                        : '0 seats available'}
                    </div>
                  </div>

                  {isAvailable && item.bookableOption && item.nextDeparture ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenRouteBooking(
                          item.bookableOption!,
                          item.route.stops[0]?.name ?? 'Start',
                          item.route.stops[item.route.stops.length - 1]?.name ?? 'End',
                        )
                      }
                      className="h-9 px-3.5 text-xs font-semibold rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Book {item.nextDeparture.effectiveOriginTime}
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-faint">
                      Not running
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
