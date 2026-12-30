import { useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  DEFAULT_HOLIDAY_DEMO_DATE,
  DEFAULT_NYE_DEMO_DATE,
  DEFAULT_REPUBLIC_DEMO_DATE,
  DEFAULT_TRAVEL_DATE,
} from '../data/seedData';
import { BusRoute, ConnectionOption, HolidayException, LiveRouteStatus } from '../types/transit';
import {
  formatOperatingDays,
  getDayName,
  getEffectiveDepartures,
  parseTimeToMinutes,
  formatMinutesToTime,
} from '../lib/transitEngine';
import { formatInr } from '../lib/bookingUtils';

interface TimetablesViewProps {
  routes: BusRoute[];
  holidays: HolidayException[];
  liveStatuses: Record<string, LiveRouteStatus>;
  travelDate: string;
  onChangeDate: (date: string) => void;
  onBookDeparture: (option: ConnectionOption, origin: string, destination: string) => void;
}

export function TimetablesView({
  routes,
  holidays,
  liveStatuses,
  travelDate,
  onChangeDate,
  onBookDeparture,
}: TimetablesViewProps) {
  const [selectedRouteId, setSelectedRouteId] = useState<string>('all');
  const dayName = getDayName(travelDate);

  const filteredRoutes = useMemo(
    () =>
      selectedRouteId === 'all'
        ? routes
        : routes.filter((r) => r.id === selectedRouteId),
    [routes, selectedRouteId],
  );

  const dateHolidays = useMemo(
    () => holidays.filter((h) => h.date === travelDate),
    [holidays, travelDate],
  );

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Bus Route Timetables
          </h1>
          <p className="text-sm text-muted">
            Showing effective departures for{' '}
            <span className="font-medium text-ink font-mono tabular-nums">
              {dayName}, {travelDate}
            </span>
            , including holiday exceptions and live delays.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="tt-date" className="sr-only">
            Timetable date
          </label>
          <input
            id="tt-date"
            type="date"
            value={travelDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="h-10 px-3 bg-surface border border-line rounded-lg text-sm font-mono tabular-nums text-ink"
          />
          <button
            type="button"
            onClick={() => onChangeDate(DEFAULT_TRAVEL_DATE)}
            className={`h-10 px-3 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              travelDate === DEFAULT_TRAVEL_DATE
                ? 'bg-accent/10 border-accent text-accent'
                : 'bg-surface border-line text-muted hover:text-ink'
            }`}
          >
            Normal
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(DEFAULT_NYE_DEMO_DATE)}
            className={`h-10 px-3 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              travelDate === DEFAULT_NYE_DEMO_DATE
                ? 'bg-accent/10 border-accent text-accent'
                : 'bg-surface border-line text-muted hover:text-ink'
            }`}
          >
            Dec 31 Eve
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(DEFAULT_HOLIDAY_DEMO_DATE)}
            className={`h-10 px-3 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              travelDate === DEFAULT_HOLIDAY_DEMO_DATE
                ? 'bg-accent/10 border-accent text-accent'
                : 'bg-surface border-line text-muted hover:text-ink'
            }`}
          >
            Jan 1 Holiday
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(DEFAULT_REPUBLIC_DEMO_DATE)}
            className={`h-10 px-3 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              travelDate === DEFAULT_REPUBLIC_DEMO_DATE
                ? 'bg-accent/10 border-accent text-accent'
                : 'bg-surface border-line text-muted hover:text-ink'
            }`}
          >
            Jan 26 Republic
          </button>
        </div>
      </div>

      {/* Route Filter Segmented Control */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-subtle rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSelectedRouteId('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            selectedRouteId === 'all'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-muted hover:text-ink'
          }`}
        >
          All routes ({routes.length})
        </button>
        {routes.map((route) => (
          <button
            key={route.id}
            type="button"
            onClick={() => setSelectedRouteId(route.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              selectedRouteId === route.id
                ? 'bg-surface text-ink shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            {route.name}
            {route.isBackup ? ' (Backup)' : ''}
          </button>
        ))}
      </div>

      {dateHolidays.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-3 text-xs text-ink space-y-1">
          <div className="flex items-center gap-2 font-semibold text-warning">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            Holiday schedule exceptions active on {travelDate}
          </div>
          {dateHolidays.map((h) => {
            const name = routes.find((r) => r.id === h.routeId)?.name ?? h.routeId;
            return (
              <p key={h.id} className="text-ink/85">
                {h.holidayName} · <strong className="font-semibold">{name}</strong> — {h.reason}
              </p>
            );
          })}
        </div>
      )}

      {/* Route timetable sheets */}
      <div className="space-y-6">
        {filteredRoutes.map((route) => {
          const effective = getEffectiveDepartures(
            route,
            travelDate,
            holidays,
            liveStatuses,
            true,
          );
          const live = liveStatuses[route.id];
          return (
            <section
              key={route.id}
              className="bg-surface border border-line rounded-xl overflow-hidden"
            >
              <div className="p-5 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: route.color }}
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-semibold text-ink">
                      {route.name}
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-accent font-semibold">
                      · {formatInr(route.fareInr ?? 50)} / seat
                    </span>
                    {route.isBackup && (
                      <span className="text-xs text-muted font-medium">
                        · Backup relief coach
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">
                    {route.direction} · Operates {formatOperatingDays(route.operatingDays)}
                    {route.notes ? ` · ${route.notes}` : ''}
                  </p>
                </div>

                <div className="text-xs font-medium shrink-0">
                  {live?.status === 'cancelled' ? (
                    <span className="text-danger">Live: Cancelled</span>
                  ) : live?.status === 'delayed' ? (
                    <span className="text-warning font-mono tabular-nums">
                      Live: +{live.delayMinutes} min delay
                    </span>
                  ) : effective.holidayExceptions.some((h) => h.exceptionType === 'suspended') ? (
                    <span className="text-danger">Holiday: Suspended</span>
                  ) : !effective.runsRegularlyOnDay ? (
                    <span className="text-muted">No {dayName} service</span>
                  ) : (
                    <span className="text-nominal">Operating normally</span>
                  )}
                </div>
              </div>

              {/* Stop sequence */}
              <div className="px-5 py-3 bg-subtle/40 border-b border-line flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span className="font-medium text-ink">Stops:</span>
                {route.stops.map((stop, idx) => (
                  <span key={`${route.id}-stop-${idx}`} className="font-mono tabular-nums">
                    {stop.name}{' '}
                    <span className="text-faint">(+{stop.offsetMinutes}m)</span>
                  </span>
                ))}
              </div>

              {/* Departure table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted bg-subtle/20">
                      <th className="py-2.5 px-5 font-medium">Scheduled</th>
                      <th className="py-2.5 px-4 font-medium">Effective</th>
                      <th className="py-2.5 px-4 font-medium">Final arrival</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium">Explanation</th>
                      <th className="py-2.5 px-5 font-medium text-right">Booking</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {effective.departures.map((dep) => {
                      const totalSpan =
                        route.stops[route.stops.length - 1]?.offsetMinutes ?? 0;
                      const arrStr = formatMinutesToTime(
                        parseTimeToMinutes(dep.effectiveOriginTime) + totalSpan,
                      );
                      const schedArrStr = formatMinutesToTime(
                        parseTimeToMinutes(dep.originTime) + totalSpan,
                      );
                      const canBook =
                        dep.status === 'on_time' || dep.status === 'delayed';
                      const firstStop = route.stops[0]?.name ?? 'Start';
                      const lastStop =
                        route.stops[route.stops.length - 1]?.name ?? 'End';
                      return (
                        <tr
                          key={`${route.id}-${dep.originTime}`}
                          className="hover:bg-subtle/30 transition-colors"
                        >
                          <td className="py-2.5 px-5 font-mono tabular-nums text-ink font-medium">
                            {dep.originTime}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums">
                            {dep.status === 'cancelled' ||
                            dep.status === 'holiday_suspended' ? (
                              <span className="text-faint line-through">
                                {dep.originTime}
                              </span>
                            ) : (
                              <span
                                className={
                                  dep.delayMinutes > 0
                                    ? 'text-warning font-semibold'
                                    : 'text-ink'
                                }
                              >
                                {dep.effectiveOriginTime}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-muted">
                            {dep.status === 'cancelled' ||
                            dep.status === 'holiday_suspended'
                              ? '—'
                              : arrStr}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                            {dep.status === 'on_time' && (
                              <span className="text-nominal">On time</span>
                            )}
                            {dep.status === 'delayed' && (
                              <span className="text-warning font-mono tabular-nums">
                                Delayed +{dep.delayMinutes}m
                              </span>
                            )}
                            {dep.status === 'cancelled' && (
                              <span className="text-danger">Cancelled</span>
                            )}
                            {dep.status === 'holiday_suspended' && (
                              <span className="text-danger">Not running</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-muted">
                            {dep.note}
                          </td>
                          <td className="py-2.5 px-5 text-right whitespace-nowrap">
                            {canBook ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onBookDeparture(
                                    {
                                      id: `tt-${route.id}-${dep.originTime}`,
                                      type: 'direct',
                                      totalMinutes: totalSpan + dep.delayMinutes,
                                      legs: [
                                        {
                                          routeId: route.id,
                                          routeCode: route.code,
                                          routeName: route.name,
                                          routeColor: route.color,
                                          isBackup: route.isBackup,
                                          fromStop: firstStop,
                                          toStop: lastStop,
                                          scheduledDeparture: dep.originTime,
                                          effectiveDeparture: dep.effectiveOriginTime,
                                          scheduledArrival: schedArrStr,
                                          effectiveArrival: arrStr,
                                          delayMinutes: dep.delayMinutes,
                                          durationMinutes: totalSpan,
                                          status: dep.status,
                                          statusNote: dep.note,
                                        },
                                      ],
                                      works: true,
                                      severity: dep.delayMinutes > 0 ? 'warning' : 'ok',
                                      headline: route.name,
                                      explanation: dep.note,
                                      isBackupOption: route.isBackup,
                                    },
                                    firstStop,
                                    lastStop,
                                  )
                                }
                                className="px-3 py-1 text-xs font-semibold rounded-md bg-accent text-white hover:bg-accent-hover cursor-pointer"
                              >
                                Book
                              </button>
                            ) : (
                              <span className="text-xs text-faint">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
