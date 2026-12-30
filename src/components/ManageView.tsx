import React, { useState } from 'react';
import { Cloud, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  BusRoute,
  HolidayException,
  HolidayExceptionType,
  LiveRouteStatus,
  RouteStop,
} from '../types/transit';
import { formatOperatingDays } from '../lib/transitEngine';
import {
  slugifyId,
  validateHolidayDraft,
  validateLiveStatus,
  validateRouteDraft,
} from '../lib/validation';
import { DEFAULT_TRAVEL_DATE } from '../data/seedData';

interface ManageViewProps {
  routes: BusRoute[];
  holidays: HolidayException[];
  liveStatuses: Record<string, LiveRouteStatus>;
  isSignedIn: boolean;
  isAdmin: boolean;
  cloudStatusMessage: string | null;
  onSaveRoute: (route: BusRoute) => void;
  onDeleteRoute: (routeId: string) => void;
  onSaveHoliday: (holiday: HolidayException) => void;
  onDeleteHoliday: (holidayId: string) => void;
  onSaveLiveStatus: (status: LiveRouteStatus) => void;
  onSyncSeedToCloud: () => void;
  onResetDefaults: () => void;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const COLOR_OPTIONS = ['#1d4ed8', '#0f766e', '#4338ca', '#b45309', '#b91c1c', '#0f172a'];

type ManageSubTab = 'routes' | 'holidays' | 'status';

export function ManageView({
  routes,
  holidays,
  liveStatuses,
  isSignedIn,
  isAdmin,
  cloudStatusMessage,
  onSaveRoute,
  onDeleteRoute,
  onSaveHoliday,
  onDeleteHoliday,
  onSaveLiveStatus,
  onSyncSeedToCloud,
  onResetDefaults,
}: ManageViewProps) {
  const [subTab, setSubTab] = useState<ManageSubTab>('routes');

  // Route editor state
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [routeColor, setRouteColor] = useState('#9a3412');
  const [routeDirection, setRouteDirection] = useState('');
  const [routeIsBackup, setRouteIsBackup] = useState(false);
  const [routeDays, setRouteDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [stopsText, setStopsText] = useState(
    'Tirupati Central Bus Stand:0\nAlipiri Toll Gate:16\nKapila Theertham:28',
  );
  const [departuresText, setDeparturesText] = useState('07:30, 08:15, 09:00, 17:15, 18:00');
  const [routeNotes, setRouteNotes] = useState('');
  const [routeFareInr, setRouteFareInr] = useState(50);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Holiday editor state
  const [holDate, setHolDate] = useState(DEFAULT_TRAVEL_DATE);
  const [holName, setHolName] = useState('');
  const [holRouteId, setHolRouteId] = useState(routes[0]?.id ?? 'route-saptagiri');
  const [holType, setHolType] = useState<HolidayExceptionType>('suspended');
  const [holDelay, setHolDelay] = useState(0);
  const [holReason, setHolReason] = useState('');
  const [holBackupId, setHolBackupId] = useState(
    routes.find((r) => r.isBackup)?.id ?? '',
  );
  const [holError, setHolError] = useState<string | null>(null);

  // Status error feedback
  const [statusError, setStatusError] = useState<string | null>(null);

  const resetRouteForm = () => {
    setEditingRouteId(null);
    setRouteCode('');
    setRouteName('');
    setRouteColor('#9a3412');
    setRouteDirection('');
    setRouteIsBackup(false);
    setRouteDays([1, 2, 3, 4, 5]);
    setStopsText('Tirupati Central Bus Stand:0\nAlipiri Toll Gate:16\nKapila Theertham:28');
    setDeparturesText('07:30, 08:15, 09:00, 17:15, 18:00');
    setRouteNotes('');
    setRouteFareInr(50);
    setRouteError(null);
  };

  const loadRouteForEdit = (r: BusRoute) => {
    setEditingRouteId(r.id);
    setRouteCode(r.code);
    setRouteName(r.name);
    setRouteColor(r.color);
    setRouteDirection(r.direction);
    setRouteIsBackup(r.isBackup);
    setRouteDays([...r.operatingDays]);
    setStopsText(r.stops.map((s) => `${s.name}:${s.offsetMinutes}`).join('\n'));
    setDeparturesText(r.departures.join(', '));
    setRouteNotes(r.notes);
    setRouteFareInr(r.fareInr ?? 50);
    setRouteError(null);
  };

  const handleSubmitRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedStops: RouteStop[] = stopsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [namePart, offsetPart] = line.split(':');
        return {
          name: (namePart ?? '').trim(),
          offsetMinutes: Number((offsetPart ?? '0').trim()),
        };
      });

    const parsedDepartures = departuresText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const draft: Omit<BusRoute, 'id'> = {
      code: routeCode.trim(),
      name: routeName.trim(),
      color: routeColor,
      isBackup: routeIsBackup,
      direction:
        routeDirection.trim() ||
        `${parsedStops[0]?.name ?? 'Start'} to ${parsedStops[parsedStops.length - 1]?.name ?? 'End'}`,
      operatingDays: [...routeDays].sort((a, b) => a - b),
      stops: parsedStops,
      departures: parsedDepartures,
      notes: routeNotes.trim(),
      fareInr: Math.max(10, Math.min(2000, Math.round(Number(routeFareInr) || 50))),
    };

    const err = validateRouteDraft(draft);
    if (err) {
      setRouteError(err);
      return;
    }

    const id = editingRouteId ?? slugifyId(draft.code, 'route');
    onSaveRoute({ id, ...draft });
    resetRouteForm();
  };

  const handleSubmitHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    const draft: Omit<HolidayException, 'id'> = {
      date: holDate,
      holidayName: holName.trim(),
      routeId: holRouteId,
      exceptionType: holType,
      delayMinutes: holType === 'suspended' ? 0 : Number(holDelay),
      reason: holReason.trim(),
      backupRouteId: holBackupId,
    };
    const err = validateHolidayDraft(draft);
    if (err) {
      setHolError(err);
      return;
    }
    setHolError(null);
    onSaveHoliday({ id: slugifyId(draft.holidayName, 'hol'), ...draft });
    setHolName('');
    setHolReason('');
    setHolDelay(0);
  };

  const toggleDay = (d: number) => {
    setRouteDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Manage Routes &amp; Exceptions
          </h1>
          <p className="text-sm text-muted">
            Enter routes by hand, edit stop offsets and departure times, configure holiday schedule exceptions, and update live bus statuses.
            {isSignedIn
              ? isAdmin
                ? ' Signed in as verified network admin — edits sync to the public Firebase database.'
                : ' Signed in — edits save to your private Firebase workspace.'
              : ' Sign in with Google to persist changes to Firebase Firestore.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSignedIn && (
            <button
              type="button"
              onClick={onSyncSeedToCloud}
              className="h-10 px-3.5 bg-surface border border-line rounded-lg text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              Sync network to Firebase
            </button>
          )}
          <button
            type="button"
            onClick={onResetDefaults}
            className="h-10 px-3.5 bg-surface border border-line rounded-lg text-xs font-medium text-muted hover:text-ink hover:bg-subtle cursor-pointer whitespace-nowrap"
          >
            Reset sample data
          </button>
        </div>
      </div>

      {cloudStatusMessage && (
        <p className="text-xs font-medium text-ink bg-subtle border border-line rounded-lg px-4 py-2.5">
          {cloudStatusMessage}
        </p>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-subtle rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('routes')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            subTab === 'routes'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-muted hover:text-ink'
          }`}
        >
          Routes ({routes.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('holidays')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            subTab === 'holidays'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-muted hover:text-ink'
          }`}
        >
          Holiday Exceptions ({holidays.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('status')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            subTab === 'status'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-muted hover:text-ink'
          }`}
        >
          Live Status
        </button>
      </div>

      {/* ROUTES TAB */}
      {subTab === 'routes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-ink">
              Existing routes
            </h2>
            <ul className="divide-y divide-line">
              {routes.map((route) => (
                <li
                  key={route.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: route.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-ink truncate">
                        {route.name}
                      </span>
                      <span className="text-xs font-mono text-accent tabular-nums">
                        ₹{route.fareInr ?? 50}
                      </span>
                      {route.isBackup && (
                        <span className="text-xs text-muted">· Backup</span>
                      )}
                    </div>
                    <div className="text-xs text-muted">
                      Badge: {route.code} · {route.stops.length} stops · {route.departures.length} departures ·{' '}
                      {formatOperatingDays(route.operatingDays)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadRouteForEdit(route)}
                      aria-label={`Edit route ${route.code}`}
                      className="p-2 text-muted hover:text-ink rounded-md hover:bg-subtle cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRoute(route.id)}
                      disabled={routes.length <= 1}
                      aria-label={`Delete route ${route.code}`}
                      className="p-2 text-faint hover:text-danger disabled:opacity-40 rounded-md hover:bg-subtle cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <form
            onSubmit={handleSubmitRoute}
            className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                {editingRouteId ? 'Edit bus route' : 'Enter a new bus route by hand'}
              </h2>
              {editingRouteId && (
                <button
                  type="button"
                  onClick={resetRouteForm}
                  className="text-xs font-medium text-muted hover:text-ink cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {routeError && (
              <p className="text-xs font-medium text-danger bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {routeError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="r-code" className="text-xs font-medium text-muted">
                  Short badge name
                </label>
                <input
                  id="r-code"
                  type="text"
                  value={routeCode}
                  onChange={(e) => setRouteCode(e.target.value)}
                  placeholder="e.g. Brindavan"
                  maxLength={16}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="r-name" className="text-xs font-medium text-muted">
                  Bus name
                </label>
                <input
                  id="r-name"
                  type="text"
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="e.g. Brindavan Express"
                  maxLength={80}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="r-dir" className="text-xs font-medium text-muted">
                  Direction label
                </label>
                <input
                  id="r-dir"
                  type="text"
                  value={routeDirection}
                  onChange={(e) => setRouteDirection(e.target.value)}
                  placeholder="e.g. Central Hub to Harbor Park"
                  maxLength={80}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                />
              </div>
              <div className="space-y-1">
                <span className="block text-xs font-medium text-muted">
                  Line color
                </span>
                <div className="flex items-center gap-2 h-10">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setRouteColor(c)}
                      aria-label={`Select color ${c}`}
                      className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                        routeColor === c ? 'border-ink scale-105' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-muted">
                Operating days
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DAY_LABELS.map((lbl, idx) => {
                  const checked = routeDays.includes(idx);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                        checked
                          ? 'bg-accent text-white border-accent'
                          : 'bg-surface border-line text-muted hover:text-ink'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="r-stops" className="text-xs font-medium text-muted">
                Stops (one per line as <span className="font-mono">Stop Name:Minutes</span>)
              </label>
              <textarea
                id="r-stops"
                rows={4}
                value={stopsText}
                onChange={(e) => setStopsText(e.target.value)}
                className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-sm font-mono text-ink"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="r-deps" className="text-xs font-medium text-muted">
                Departure times (comma-separated 24h <span className="font-mono">HH:MM</span>)
              </label>
              <input
                id="r-deps"
                type="text"
                value={departuresText}
                onChange={(e) => setDeparturesText(e.target.value)}
                className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-mono text-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="r-notes" className="text-xs font-medium text-muted">
                  Notes (optional)
                </label>
                <input
                  id="r-notes"
                  type="text"
                  value={routeNotes}
                  onChange={(e) => setRouteNotes(e.target.value)}
                  maxLength={240}
                  placeholder="Notes shown on the timetable"
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="r-fare" className="text-xs font-medium text-muted">
                  Fare per seat (₹)
                </label>
                <input
                  id="r-fare"
                  type="number"
                  min={10}
                  max={2000}
                  value={routeFareInr}
                  onChange={(e) => setRouteFareInr(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={routeIsBackup}
                onChange={(e) => setRouteIsBackup(e.target.checked)}
                className="accent-accent w-4 h-4"
              />
              Mark as backup relief bus (suggested when primary routes fail)
            </label>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="h-10 px-4 bg-accent text-white text-sm font-semibold rounded-lg hover:bg-accent-hover inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {editingRouteId ? 'Update route' : 'Add route'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HOLIDAY EXCEPTIONS TAB */}
      {subTab === 'holidays' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 bg-surface border border-line rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-ink">
              Active holiday exceptions
            </h2>
            {holidays.length === 0 ? (
              <p className="text-sm text-muted py-4">
                No holiday exceptions configured yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {holidays.map((h) => {
                  const rName = routes.find((r) => r.id === h.routeId)?.name ?? h.routeId;
                  const bName = h.backupRouteId
                    ? routes.find((r) => r.id === h.backupRouteId)?.name
                    : null;
                  return (
                    <li
                      key={h.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-muted">
                          <span className="font-semibold text-ink">{h.date}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{rName}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-sans font-semibold ${
                              h.exceptionType === 'suspended'
                                ? 'text-danger'
                                : 'text-warning'
                            }`}
                          >
                            {h.exceptionType === 'suspended'
                              ? 'Suspended'
                              : h.exceptionType === 'delayed'
                                ? `Delayed +${h.delayMinutes}m`
                                : h.exceptionType === 'reduced'
                                  ? `Reduced (+${h.delayMinutes}m)`
                                  : 'Special only'}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-ink">
                          {h.holidayName}
                        </div>
                        <p className="text-xs text-muted leading-relaxed">
                          {h.reason}
                          {bName ? ` · Backup: ${bName}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteHoliday(h.id)}
                        aria-label={`Remove holiday exception ${h.holidayName}`}
                        className="p-2 text-faint hover:text-danger rounded-md hover:bg-subtle cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <form
            onSubmit={handleSubmitHoliday}
            className="lg:col-span-6 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-ink">
              Add holiday exception
            </h2>
            {holError && (
              <p className="text-xs font-medium text-danger bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {holError}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="h-date" className="text-xs font-medium text-muted">
                  Holiday date
                </label>
                <input
                  id="h-date"
                  type="date"
                  value={holDate}
                  onChange={(e) => setHolDate(e.target.value)}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="h-name" className="text-xs font-medium text-muted">
                  Holiday name
                </label>
                <input
                  id="h-name"
                  type="text"
                  value={holName}
                  onChange={(e) => setHolName(e.target.value)}
                  placeholder="e.g. Founders Day"
                  maxLength={80}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="h-route" className="text-xs font-medium text-muted">
                  Affected route
                </label>
                <select
                  id="h-route"
                  value={holRouteId}
                  onChange={(e) => setHolRouteId(e.target.value)}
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
                <label htmlFor="h-type" className="text-xs font-medium text-muted">
                  Exception type
                </label>
                <select
                  id="h-type"
                  value={holType}
                  onChange={(e) =>
                    setHolType(e.target.value as HolidayExceptionType)
                  }
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                >
                  <option value="suspended">Suspended all day</option>
                  <option value="delayed">Added holiday delay</option>
                  <option value="reduced">Reduced frequency</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="h-delay" className="text-xs font-medium text-muted">
                  Added delay (minutes)
                </label>
                <input
                  id="h-delay"
                  type="number"
                  min={0}
                  max={240}
                  disabled={holType === 'suspended'}
                  value={holType === 'suspended' ? 0 : holDelay}
                  onChange={(e) => setHolDelay(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink disabled:opacity-50"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="h-backup" className="text-xs font-medium text-muted">
                  Backup route
                </label>
                <select
                  id="h-backup"
                  value={holBackupId}
                  onChange={(e) => setHolBackupId(e.target.value)}
                  className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm text-ink"
                >
                  <option value="">None specified</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="h-reason" className="text-xs font-medium text-muted">
                Explanation shown to passengers
              </label>
              <textarea
                id="h-reason"
                rows={2}
                value={holReason}
                onChange={(e) => setHolReason(e.target.value)}
                maxLength={240}
                placeholder="e.g. Festival procession suspends Venkata Flyer all day."
                className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-sm text-ink"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-10 px-4 bg-accent text-white text-sm font-semibold rounded-lg hover:bg-accent-hover cursor-pointer"
              >
                Save exception
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LIVE STATUS TAB */}
      {subTab === 'status' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Operational status per route
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Changes immediately update the Planner connection check, Live Track map, and passenger delay banners.
            </p>
          </div>
          {statusError && (
            <p className="text-xs font-medium text-danger bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {statusError}
            </p>
          )}
          <div className="divide-y divide-line">
            {routes.map((route) => {
              const current: LiveRouteStatus = liveStatuses[route.id] ?? {
                routeId: route.id,
                status: 'on_time',
                delayMinutes: 0,
                cancelledDeparture: '',
                reason: '',
              };
              return (
                <div
                  key={route.id}
                  className="py-4 first:pt-2 last:pb-1 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <div className="md:col-span-3 flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: route.color }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-ink truncate">
                      {route.name}
                    </span>
                  </div>

                  <div className="md:col-span-3">
                    <label htmlFor={`st-${route.id}`} className="sr-only">
                      Status for route {route.code}
                    </label>
                    <select
                      id={`st-${route.id}`}
                      value={current.status}
                      onChange={(e) => {
                        const next: LiveRouteStatus = {
                          ...current,
                          status: e.target.value as LiveRouteStatus['status'],
                          delayMinutes:
                            e.target.value === 'delayed'
                              ? current.delayMinutes || 12
                              : 0,
                        };
                        const err = validateLiveStatus(next);
                        if (err) {
                          setStatusError(err);
                          return;
                        }
                        setStatusError(null);
                        onSaveLiveStatus(next);
                      }}
                      className="w-full h-9 px-2.5 bg-surface border border-line rounded-lg text-sm text-ink"
                    >
                      <option value="on_time">On time</option>
                      <option value="delayed">Delayed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor={`dl-${route.id}`} className="sr-only">
                      Delay minutes for route {route.code}
                    </label>
                    <input
                      id={`dl-${route.id}`}
                      type="number"
                      min={0}
                      max={240}
                      disabled={current.status !== 'delayed'}
                      value={current.delayMinutes}
                      onChange={(e) => {
                        const next: LiveRouteStatus = {
                          ...current,
                          delayMinutes: Number(e.target.value),
                        };
                        const err = validateLiveStatus(next);
                        if (err) {
                          setStatusError(err);
                          return;
                        }
                        setStatusError(null);
                        onSaveLiveStatus(next);
                      }}
                      className="w-full h-9 px-2.5 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink disabled:opacity-40"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label htmlFor={`rs-${route.id}`} className="sr-only">
                      Reason for route {route.code}
                    </label>
                    <input
                      id={`rs-${route.id}`}
                      type="text"
                      maxLength={240}
                      value={current.reason}
                      placeholder="Status note shown to riders"
                      onChange={(e) => {
                        onSaveLiveStatus({
                          ...current,
                          reason: e.target.value,
                        });
                      }}
                      className="w-full h-9 px-2.5 bg-surface border border-line rounded-lg text-xs text-ink"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
