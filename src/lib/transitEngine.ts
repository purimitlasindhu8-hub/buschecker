import {
  BusBooking,
  BusRoute,
  ConnectionOption,
  DateBusAvailabilityItem,
  EffectiveDeparture,
  FailureCode,
  HolidayException,
  JourneyEvaluation,
  JourneyLeg,
  LiveBusPosition,
  LiveRouteStatus,
} from '../types/transit';
import { getAllCoachSeats, getOccupiedSeats } from './bookingUtils';

export const MIN_TRANSFER_MINUTES = 6;
export const MAX_TRANSFER_WAIT_MINUTES = 90;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function parseTimeToMinutes(hhmm: string): number {
  const [hh, mm] = hhmm.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return 0;
  return hh * 60 + mm;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getDayOfWeek(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 1;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  return d.getUTCDay();
}

export function getDayName(dateStr: string): string {
  return DAY_NAMES[getDayOfWeek(dateStr)];
}

export function formatOperatingDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Daily';
  const key = sorted.join(',');
  if (key === '1,2,3,4,5') return 'Mon–Fri';
  if (key === '1,2,3,4,5,6') return 'Mon–Sat';
  if (key === '0,6') return 'Weekends';
  return sorted.map((d) => SHORT_DAY_NAMES[d] ?? '').filter(Boolean).join(', ');
}

export function getAllStops(routes: BusRoute[]): string[] {
  const set = new Set<string>();
  for (const r of routes) {
    for (const s of r.stops) {
      if (s.name.trim()) set.add(s.name.trim());
    }
  }
  return Array.from(set);
}

export function getApplicableHolidays(
  dateStr: string,
  holidays: HolidayException[],
  routeId?: string,
): HolidayException[] {
  return holidays.filter(
    (h) => h.date === dateStr && (!routeId || h.routeId === routeId),
  );
}

export function getStopIndex(route: BusRoute, stopName: string): number {
  const needle = stopName.trim().toLowerCase();
  return route.stops.findIndex((s) => s.name.trim().toLowerCase() === needle);
}

export function getEffectiveDepartures(
  route: BusRoute,
  dateStr: string,
  holidays: HolidayException[],
  liveStatuses: Record<string, LiveRouteStatus>,
  applyLiveStatus = true,
): {
  runsRegularlyOnDay: boolean;
  holidayExceptions: HolidayException[];
  departures: EffectiveDeparture[];
} {
  const dow = getDayOfWeek(dateStr);
  const runsRegularlyOnDay = route.operatingDays.includes(dow);
  const routeHolidays = getApplicableHolidays(dateStr, holidays, route.id);
  const live = applyLiveStatus ? liveStatuses[route.id] : undefined;

  const isSuspendedByHoliday = routeHolidays.some((h) => h.exceptionType === 'suspended');
  const reducedHoliday = routeHolidays.find((h) => h.exceptionType === 'reduced');
  const delayHoliday = routeHolidays.find((h) => h.exceptionType === 'delayed');
  const holidayDelay =
    (delayHoliday?.delayMinutes ?? 0) + (reducedHoliday?.delayMinutes ?? 0);
  const holidayName =
    routeHolidays.find((h) => h.exceptionType === 'suspended')?.holidayName ??
    delayHoliday?.holidayName ??
    reducedHoliday?.holidayName;

  const liveDelay =
    live && live.status === 'delayed' ? Math.max(0, live.delayMinutes) : 0;
  const liveFullCancel = Boolean(live && live.status === 'cancelled' && !live.cancelledDeparture);
  const liveSingleCancel =
    live && live.status === 'cancelled' ? live.cancelledDeparture : '';

  const sortedDepartures = [...route.departures].sort(
    (a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b),
  );

  const departures: EffectiveDeparture[] = sortedDepartures.map((originTime, idx) => {
    const baseMin = parseTimeToMinutes(originTime);
    const totalDelay = holidayDelay + liveDelay;

    if (isSuspendedByHoliday) {
      const h = routeHolidays.find((x) => x.exceptionType === 'suspended')!;
      return {
        originTime,
        effectiveOriginTime: originTime,
        delayMinutes: 0,
        status: 'holiday_suspended',
        note: h.reason,
        holidayName: h.holidayName,
      };
    }

    if (reducedHoliday && idx % 2 === 1) {
      return {
        originTime,
        effectiveOriginTime: originTime,
        delayMinutes: 0,
        status: 'holiday_suspended',
        note: `Skipped under ${reducedHoliday.holidayName} reduced service.`,
        holidayName: reducedHoliday.holidayName,
      };
    }

    if (liveFullCancel || (liveSingleCancel && liveSingleCancel === originTime)) {
      return {
        originTime,
        effectiveOriginTime: originTime,
        delayMinutes: 0,
        status: 'cancelled',
        note: live?.reason || 'Cancelled by live operations.',
      };
    }

    if (!runsRegularlyOnDay) {
      return {
        originTime,
        effectiveOriginTime: originTime,
        delayMinutes: 0,
        status: 'holiday_suspended',
        note: `${route.name} does not run on ${DAY_NAMES[dow]}s.`,
      };
    }

    if (totalDelay > 0) {
      const parts: string[] = [];
      if (holidayDelay > 0 && (delayHoliday || reducedHoliday)) {
        parts.push(`${holidayName}: +${holidayDelay} min`);
      }
      if (liveDelay > 0) {
        parts.push(`Live delay: +${liveDelay} min`);
      }
      return {
        originTime,
        effectiveOriginTime: formatMinutesToTime(baseMin + totalDelay),
        delayMinutes: totalDelay,
        status: 'delayed',
        note: parts.join(' · '),
        holidayName,
      };
    }

    return {
      originTime,
      effectiveOriginTime: originTime,
      delayMinutes: 0,
      status: 'on_time',
      note: 'On time',
    };
  });

  return { runsRegularlyOnDay, holidayExceptions: routeHolidays, departures };
}

function buildLeg(
  route: BusRoute,
  fromIdx: number,
  toIdx: number,
  dep: EffectiveDeparture,
): JourneyLeg {
  const fromOffset = route.stops[fromIdx].offsetMinutes;
  const toOffset = route.stops[toIdx].offsetMinutes;
  const durationMinutes = Math.max(1, toOffset - fromOffset);
  const schedDepMin = parseTimeToMinutes(dep.originTime) + fromOffset;
  const effDepMin = parseTimeToMinutes(dep.effectiveOriginTime) + fromOffset;
  const schedArrMin = schedDepMin + durationMinutes;
  const effArrMin = effDepMin + durationMinutes;

  return {
    routeId: route.id,
    routeCode: route.code,
    routeName: route.name,
    routeColor: route.color,
    isBackup: route.isBackup,
    fromStop: route.stops[fromIdx].name,
    toStop: route.stops[toIdx].name,
    scheduledDeparture: formatMinutesToTime(schedDepMin),
    effectiveDeparture: formatMinutesToTime(effDepMin),
    scheduledArrival: formatMinutesToTime(schedArrMin),
    effectiveArrival: formatMinutesToTime(effArrMin),
    delayMinutes: dep.delayMinutes,
    durationMinutes,
    status: dep.status,
    statusNote: dep.note,
  };
}

function isServiceable(status: EffectiveDeparture['status']): boolean {
  return status === 'on_time' || status === 'delayed';
}

export function evaluateTwoBusConnection(
  origin: string,
  destination: string,
  dateStr: string,
  routes: BusRoute[],
  holidays: HolidayException[],
  liveStatuses: Record<string, LiveRouteStatus>,
  preferredDepartureTime = '08:00',
): JourneyEvaluation {
  const dayName = getDayName(dateStr);
  const appliedHolidays = getApplicableHolidays(dateStr, holidays);
  const prefMin = parseTimeToMinutes(preferredDepartureTime || '08:00');

  if (!origin || !destination || origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
    return {
      origin,
      destination,
      date: dateStr,
      dayName,
      preferredTime: preferredDepartureTime,
      works: false,
      status: 'fails',
      summaryTitle: 'Select two different stops',
      summaryDetail: 'Choose a distinct origin and destination to verify whether the connection runs.',
      failureReasons: [
        {
          code: 'same_stop',
          title: 'Same origin and destination',
          detail: 'Start and destination stops must be different.',
        },
      ],
      appliedHolidays,
      primaryConnection: null,
      backupSuggestions: [],
      otherValidOptions: [],
    };
  }

  // Precompute effective schedules for each route on the chosen date
  const scheduleByRoute = new Map(
    routes.map((r) => [
      r.id,
      getEffectiveDepartures(r, dateStr, holidays, liveStatuses, true),
    ]),
  );

  // Build all candidate direct and two-bus itineraries
  const directCandidates: ConnectionOption[] = [];
  const twoBusCandidates: ConnectionOption[] = [];
  const failureMap = new Map<string, { code: FailureCode; title: string; detail: string; routeCode?: string }>();

  const recordFailure = (code: FailureCode, title: string, detail: string, routeCode?: string) => {
    const key = `${code}:${routeCode ?? ''}:${title}`;
    if (!failureMap.has(key)) {
      failureMap.set(key, { code, title, detail, routeCode });
    }
  };

  // 1. Direct single-bus candidates
  for (const r of routes) {
    const fromIdx = getStopIndex(r, origin);
    const toIdx = getStopIndex(r, destination);
    if (fromIdx === -1 || toIdx === -1 || toIdx <= fromIdx) continue;
    const sched = scheduleByRoute.get(r.id)!;
    const fromOffset = r.stops[fromIdx].offsetMinutes;

    const sortedByPref = [...sched.departures].sort(
      (a, b) =>
        Math.abs(parseTimeToMinutes(a.originTime) + fromOffset - prefMin) -
        Math.abs(parseTimeToMinutes(b.originTime) + fromOffset - prefMin),
    );
    const best = sortedByPref[0];
    if (!best) continue;
    const leg = buildLeg(r, fromIdx, toIdx, best);
    const ok = isServiceable(best.status);
    directCandidates.push({
      id: `direct-${r.id}-${best.originTime}`,
      type: 'direct',
      totalMinutes: leg.durationMinutes + leg.delayMinutes,
      legs: [leg],
      works: ok,
      severity: !ok ? 'error' : leg.delayMinutes > 0 ? 'warning' : 'ok',
      headline: ok
        ? `Direct ${r.name} ${leg.delayMinutes > 0 ? `(+${leg.delayMinutes}m delay)` : 'runs on time'}`
        : `${r.name} unavailable`,
      explanation: best.note,
      isBackupOption: r.isBackup,
      backupReason: r.isBackup ? 'Relief backup bus covering this corridor.' : undefined,
    });
  }

  // 2. Two-bus candidates through shared transfer stops
  for (const r1 of routes) {
    const r1From = getStopIndex(r1, origin);
    if (r1From === -1) continue;
    const s1 = scheduleByRoute.get(r1.id)!;
    const r1FromOffset = r1.stops[r1From].offsetMinutes;

    for (const r2 of routes) {
      if (r1.id === r2.id) continue;
      const r2To = getStopIndex(r2, destination);
      if (r2To === -1) continue;
      const s2 = scheduleByRoute.get(r2.id)!;

      // Find shared transfer stop downstream of r1From and upstream of r2To
      for (let t1Idx = r1From + 1; t1Idx < r1.stops.length; t1Idx++) {
        const stopName = r1.stops[t1Idx].name;
        const t2Idx = getStopIndex(r2, stopName);
        if (t2Idx === -1 || t2Idx >= r2To) continue;

        // Pick leg 1 departure closest to preferredTime (favoring >= prefMin - 15)
        const leg1Choices = [...s1.departures]
          .filter((d) => parseTimeToMinutes(d.originTime) + r1FromOffset >= prefMin - 15)
          .sort(
            (a, b) =>
              parseTimeToMinutes(a.originTime) - parseTimeToMinutes(b.originTime),
          );
        const chosenLeg1List = leg1Choices.length > 0 ? leg1Choices.slice(0, 3) : s1.departures.slice(-1);

        for (const d1 of chosenLeg1List) {
          const leg1 = buildLeg(r1, r1From, t1Idx, d1);
          const schedArr1Min = parseTimeToMinutes(leg1.scheduledArrival);
          const effArr1Min = parseTimeToMinutes(leg1.effectiveArrival);

          // Find matching scheduled leg 2 (based on scheduled arrival)
          const scheduledLeg2 = s2.departures.find((d2) => {
            const d2SchedDep = parseTimeToMinutes(d2.originTime) + r2.stops[t2Idx].offsetMinutes;
            const gap = d2SchedDep - schedArr1Min;
            return gap >= MIN_TRANSFER_MINUTES && gap <= MAX_TRANSFER_WAIT_MINUTES;
          });

          // Find best effective working leg 2 (based on actual arrival after delays)
          const effectiveLeg2 = s2.departures.find((d2) => {
            if (!isServiceable(d2.status)) return false;
            const d2EffDep = parseTimeToMinutes(d2.effectiveOriginTime) + r2.stops[t2Idx].offsetMinutes;
            const gap = d2EffDep - effArr1Min;
            return gap >= MIN_TRANSFER_MINUTES && gap <= MAX_TRANSFER_WAIT_MINUTES;
          });

          const pairLeg2 = effectiveLeg2 ?? scheduledLeg2 ?? s2.departures[0];
          if (!pairLeg2) continue;

          const leg2 = buildLeg(r2, t2Idx, r2To, pairLeg2);
          const effDep2Min = parseTimeToMinutes(leg2.effectiveDeparture);
          const transferMinutes = effDep2Min - effArr1Min;
          const totalMinutes =
            parseTimeToMinutes(leg2.effectiveArrival) -
            parseTimeToMinutes(leg1.effectiveDeparture);

          const leg1Ok = isServiceable(d1.status);
          const leg2Ok = isServiceable(pairLeg2.status);
          const transferOk = transferMinutes >= MIN_TRANSFER_MINUTES && transferMinutes <= MAX_TRANSFER_WAIT_MINUTES;
          const isBackupOption = r1.isBackup || r2.isBackup;
          const works = leg1Ok && leg2Ok && transferOk;

          let headline = `${r1.name} → ${r2.name}`;
          let explanation = `${transferMinutes} min transfer at ${stopName}.`;
          let severity: ConnectionOption['severity'] = 'ok';

          if (!leg1Ok) {
            severity = 'error';
            headline = `${r1.name} does not run`;
            explanation = leg1.statusNote;
            if (!r1.isBackup) {
              const code: FailureCode =
                d1.status === 'cancelled'
                  ? 'route_cancelled'
                  : !s1.runsRegularlyOnDay
                    ? 'no_service_day'
                    : 'holiday_suspended';
              recordFailure(code, `${r1.name} unavailable`, leg1.statusNote, r1.code);
            }
          } else if (!leg2Ok) {
            severity = 'error';
            headline = `${r2.name} does not run`;
            explanation = leg2.statusNote;
            if (!r2.isBackup) {
              const code: FailureCode =
                pairLeg2.status === 'cancelled'
                  ? 'route_cancelled'
                  : !s2.runsRegularlyOnDay
                    ? 'no_service_day'
                    : 'holiday_suspended';
              recordFailure(code, `${r2.name} unavailable`, leg2.statusNote, r2.code);
            }
          } else if (!transferOk) {
            severity = 'error';
            if (transferMinutes < MIN_TRANSFER_MINUTES) {
              headline = `Missed transfer at ${stopName}`;
              explanation = `Only ${transferMinutes} min between ${r1.name} arrival (${leg1.effectiveArrival}) and ${r2.name} departure (${leg2.effectiveDeparture}); minimum ${MIN_TRANSFER_MINUTES} min required.`;
              if (!isBackupOption) {
                recordFailure(
                  'missed_transfer_delay',
                  `Insufficient transfer window at ${stopName}`,
                  explanation,
                  r1.code,
                );
              }
            } else {
              headline = `No connecting departure within ${MAX_TRANSFER_WAIT_MINUTES} min`;
              explanation = `Next ${r2.name} leaves ${transferMinutes} min after arrival at ${stopName}.`;
            }
          } else if (leg1.delayMinutes > 0 || leg2.delayMinutes > 0 || transferMinutes < 10) {
            severity = 'warning';
            if (transferMinutes < 10) {
              explanation = `Tight ${transferMinutes} min transfer at ${stopName}${leg1.delayMinutes > 0 ? ` due to +${leg1.delayMinutes} min delay on ${r1.name}` : ''}.`;
            } else {
              explanation = `Connection holds with ${transferMinutes} min buffer at ${stopName} (adjusted for delays).`;
            }
          }

          twoBusCandidates.push({
            id: `two-${r1.id}-${d1.originTime}-${r2.id}-${pairLeg2.originTime}`,
            type: 'two_bus',
            transferStop: stopName,
            transferMinutes,
            totalMinutes: Math.max(0, totalMinutes),
            legs: [leg1, leg2],
            works,
            severity,
            headline,
            explanation,
            isBackupOption,
            backupReason: isBackupOption
              ? `Uses backup relief bus ${r1.isBackup ? r1.name : r2.name} to keep the trip running.`
              : undefined,
          });
        }

        // Also check whether the *originally scheduled* Route 1 + Route 2 connection specifically broke due to delay
        const baseDep1 = [...s1.departures]
          .filter((d) => parseTimeToMinutes(d.originTime) + r1FromOffset >= prefMin - 15)
          .sort((a, b) => parseTimeToMinutes(a.originTime) - parseTimeToMinutes(b.originTime))[0];
        if (baseDep1 && !r1.isBackup && !r2.isBackup && isServiceable(baseDep1.status)) {
          const l1 = buildLeg(r1, r1From, t1Idx, baseDep1);
          const schedMatch2 = s2.departures.find((d2) => {
            const gap =
              parseTimeToMinutes(d2.originTime) + r2.stops[t2Idx].offsetMinutes -
              parseTimeToMinutes(l1.scheduledArrival);
            return gap >= MIN_TRANSFER_MINUTES && gap <= 35;
          });
          if (schedMatch2 && isServiceable(schedMatch2.status)) {
            const l2 = buildLeg(r2, t2Idx, r2To, schedMatch2);
            const effGap =
              parseTimeToMinutes(l2.effectiveDeparture) -
              parseTimeToMinutes(l1.effectiveArrival);
            if (effGap < MIN_TRANSFER_MINUTES && l1.delayMinutes > 0) {
              recordFailure(
                'missed_transfer_delay',
                `Delay breaks the ${l2.scheduledDeparture} ${r2.name} transfer`,
                `${r1.name} arrives at ${stopName} at ${l1.effectiveArrival} (+${l1.delayMinutes} min late), leaving ${effGap} min before the ${l2.effectiveDeparture} ${r2.name} bus.`,
                r1.code,
              );
            }
          }
        }
      }
    }
  }

  // Deduplicate two-bus candidates by route pair + leg1 origin time
  const dedupe = (list: ConnectionOption[]) => {
    const seen = new Set<string>();
    return list.filter((c) => {
      const k = `${c.legs.map((l) => `${l.routeId}@${l.scheduledDeparture}`).join('->')}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const allTwoBus = dedupe(twoBusCandidates);
  const allDirect = dedupe(directCandidates);

  // Separate primary (non-backup) vs backup candidates
  const primaryPool = [...allTwoBus, ...allDirect].filter((c) => !c.isBackupOption);
  const backupPool = [...allTwoBus, ...allDirect].filter((c) => c.isBackupOption && c.works);

  // Pick the primary connection closest to preferred time (preferring two-bus if both exist so we verify the two-bus request!)
  const sortPrimary = (a: ConnectionOption, b: ConnectionOption) => {
    if (a.type !== b.type) return a.type === 'two_bus' ? -1 : 1;
    const depA = parseTimeToMinutes(a.legs[0].scheduledDeparture);
    const depB = parseTimeToMinutes(b.legs[0].scheduledDeparture);
    const scoreA = Math.abs(depA - prefMin) + (a.works ? 0 : 120);
    const scoreB = Math.abs(depB - prefMin) + (b.works ? 0 : 120);
    return scoreA - scoreB;
  };

  const sortedPrimary = [...primaryPool].sort(sortPrimary);
  const primaryWorking = sortedPrimary.find((c) => c.works) ?? null;
  const primaryBroken = sortedPrimary.find((c) => !c.works) ?? null;

  // Check whether the user's *closest* primary scheduled pair actually failed even if a later bus works
  const closestPrimary = [...primaryPool].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'two_bus' ? -1 : 1;
    return (
      Math.abs(parseTimeToMinutes(a.legs[0].scheduledDeparture) - prefMin) -
      Math.abs(parseTimeToMinutes(b.legs[0].scheduledDeparture) - prefMin)
    );
  })[0] ?? null;

  let primaryConnection: ConnectionOption | null = null;
  const backupSuggestions: ConnectionOption[] = [];
  const otherValidOptions: ConnectionOption[] = [];

  if (!closestPrimary && backupPool.length === 0) {
    recordFailure(
      'no_route_found',
      'No bus route connects these stops',
      `Add a direct or connecting route between ${origin} and ${destination} in Manage Routes.`,
    );
    return {
      origin,
      destination,
      date: dateStr,
      dayName,
      preferredTime: preferredDepartureTime,
      works: false,
      status: 'fails',
      summaryTitle: 'No connecting route available',
      summaryDetail: `No configured bus route connects ${origin} to ${destination}.`,
      failureReasons: Array.from(failureMap.values()),
      appliedHolidays,
      primaryConnection: null,
      backupSuggestions: [],
      otherValidOptions: [],
    };
  }

  // If the primary network failed (e.g. Venkata Flyer holiday suspended or live cancelled), surface the failure AND backup suggestions!
  const anyDelayBreak = Array.from(failureMap.values()).some(
    (f) => f.code === 'missed_transfer_delay',
  );

  // Track broken scheduled connection when delays cause a missed transfer
  let brokenScheduledOption: ConnectionOption | null = null;
  for (const r1 of routes) {
    if (r1.isBackup) continue;
    const r1From = getStopIndex(r1, origin);
    if (r1From === -1) continue;
    const s1 = scheduleByRoute.get(r1.id)!;
    const r1FromOffset = r1.stops[r1From].offsetMinutes;
    const baseDep1 = [...s1.departures]
      .filter((d) => parseTimeToMinutes(d.originTime) + r1FromOffset >= prefMin - 15)
      .sort((a, b) => parseTimeToMinutes(a.originTime) - parseTimeToMinutes(b.originTime))[0];
    if (!baseDep1 || !isServiceable(baseDep1.status) || baseDep1.delayMinutes <= 0) continue;

    for (const r2 of routes) {
      if (r2.isBackup || r1.id === r2.id) continue;
      const r2To = getStopIndex(r2, destination);
      if (r2To === -1) continue;
      const s2 = scheduleByRoute.get(r2.id)!;
      for (let t1Idx = r1From + 1; t1Idx < r1.stops.length; t1Idx++) {
        const stopName = r1.stops[t1Idx].name;
        const t2Idx = getStopIndex(r2, stopName);
        if (t2Idx === -1 || t2Idx >= r2To) continue;

        const l1 = buildLeg(r1, r1From, t1Idx, baseDep1);
        const schedMatch2 = s2.departures.find((d2) => {
          const gap =
            parseTimeToMinutes(d2.originTime) + r2.stops[t2Idx].offsetMinutes -
            parseTimeToMinutes(l1.scheduledArrival);
          return gap >= MIN_TRANSFER_MINUTES && gap <= 35;
        });
        if (schedMatch2 && isServiceable(schedMatch2.status)) {
          const l2 = buildLeg(r2, t2Idx, r2To, schedMatch2);
          const effGap =
            parseTimeToMinutes(l2.effectiveDeparture) -
            parseTimeToMinutes(l1.effectiveArrival);
          if (effGap < MIN_TRANSFER_MINUTES) {
            brokenScheduledOption = {
              id: `broken-${r1.id}-${baseDep1.originTime}-${r2.id}-${schedMatch2.originTime}`,
              type: 'two_bus',
              transferStop: stopName,
              transferMinutes: effGap,
              totalMinutes: Math.max(0, parseTimeToMinutes(l2.effectiveArrival) - parseTimeToMinutes(l1.effectiveDeparture)),
              legs: [l1, l2],
              works: false,
              severity: 'error',
              headline: `Missed transfer to ${r2.name} at ${stopName}`,
              explanation: `${r1.name} arrives at ${stopName} at ${l1.effectiveArrival} (+${l1.delayMinutes} min late), missing the ${l2.effectiveDeparture} ${r2.name} bus by ${Math.abs(effGap)} min (${effGap < 0 ? 'arrives after departure' : `only ${effGap} min buffer`}).`,
              isBackupOption: false,
            };
            break;
          }
        }
      }
      if (brokenScheduledOption) break;
    }
    if (brokenScheduledOption) break;
  }

  if (!primaryWorking) {
    primaryConnection = primaryBroken ?? closestPrimary;
    backupPool
      .sort((a, b) =>
        Math.abs(parseTimeToMinutes(a.legs[0].effectiveDeparture) - prefMin) -
        Math.abs(parseTimeToMinutes(b.legs[0].effectiveDeparture) - prefMin),
      )
      .slice(0, 3)
      .forEach((b) => backupSuggestions.push(b));
  } else if (anyDelayBreak && brokenScheduledOption) {
    primaryConnection = brokenScheduledOption;
    backupPool
      .sort((a, b) =>
        Math.abs(parseTimeToMinutes(a.legs[0].effectiveDeparture) - prefMin) -
        Math.abs(parseTimeToMinutes(b.legs[0].effectiveDeparture) - prefMin),
      )
      .slice(0, 2)
      .forEach((b) => backupSuggestions.push(b));
    backupSuggestions.push({
      ...primaryWorking,
      isBackupOption: true,
      backupReason: `Later working connection on ${primaryWorking.legs.map((l) => l.routeName).join(' → ')} departing after the delay window.`,
    });
  } else {
    primaryConnection = primaryWorking;
    sortedPrimary
      .filter((c) => c.works && c.id !== primaryWorking.id)
      .slice(0, 2)
      .forEach((c) => otherValidOptions.push(c));
    backupPool
      .sort((a, b) =>
        Math.abs(parseTimeToMinutes(a.legs[0].effectiveDeparture) - prefMin) -
        Math.abs(parseTimeToMinutes(b.legs[0].effectiveDeparture) - prefMin),
      )
      .slice(0, 2)
      .forEach((b) => backupSuggestions.push(b));
  }

  const works = Boolean(primaryConnection?.works);
  const hasDelayOrTight =
    works && primaryConnection?.severity === 'warning';

  const status: JourneyEvaluation['status'] = !works
    ? 'fails'
    : hasDelayOrTight
      ? 'delayed_works'
      : 'works';

  const failureReasons = works
    ? []
    : Array.from(failureMap.values()).slice(0, 4);

  let summaryTitle = 'Two-bus connection works';
  let summaryDetail = '';

  if (status === 'works' && primaryConnection) {
    if (primaryConnection.type === 'two_bus') {
      summaryTitle = 'Your two-bus connection works';
      summaryDetail = `Take ${primaryConnection.legs[0].routeName} at ${primaryConnection.legs[0].effectiveDeparture}, transfer at ${primaryConnection.transferStop} (${primaryConnection.transferMinutes} min buffer), and catch ${primaryConnection.legs[1].routeName} arriving ${primaryConnection.legs[1].effectiveArrival}.`;
    } else {
      summaryTitle = `Direct ${primaryConnection.legs[0].routeName} runs`;
      summaryDetail = `No transfer required. Depart ${origin} at ${primaryConnection.legs[0].effectiveDeparture} and arrive ${destination} at ${primaryConnection.legs[0].effectiveArrival}.`;
    }
  } else if (status === 'delayed_works' && primaryConnection) {
    summaryTitle = 'Connection works with delay advisory';
    summaryDetail = `${primaryConnection.explanation} Monitor live tracking in case delays grow further.`;
  } else {
    const firstReason = failureReasons[0];
    summaryTitle = 'Connection fails on this date';
    summaryDetail = firstReason
      ? `${firstReason.title}. ${firstReason.detail}`
      : `No valid two-bus connection operates between ${origin} and ${destination} on ${dateStr}.`;
  }

  return {
    origin,
    destination,
    date: dateStr,
    dayName,
    preferredTime: preferredDepartureTime,
    works,
    status,
    summaryTitle,
    summaryDetail,
    failureReasons,
    appliedHolidays,
    primaryConnection,
    backupSuggestions,
    otherValidOptions,
  };
}

export function computeLiveBusPositions(
  routes: BusRoute[],
  liveStatuses: Record<string, LiveRouteStatus>,
  simMinutesOfDay: number,
): LiveBusPosition[] {
  const positions: LiveBusPosition[] = [];
  const loadLabels = ['Low crowding', 'Seats available', 'Moderate load', 'Standing room'];

  for (let rIdx = 0; rIdx < routes.length; rIdx++) {
    const route = routes[rIdx];
    const totalSpan = Math.max(
      1,
      route.stops[route.stops.length - 1].offsetMinutes,
    );
    const live = liveStatuses[route.id];
    const delay = live && live.status === 'delayed' ? live.delayMinutes : 0;
    const isFullCancel = Boolean(live && live.status === 'cancelled' && !live.cancelledDeparture);

    let matched = false;
    for (let dIdx = 0; dIdx < route.departures.length; dIdx++) {
      const depStr = route.departures[dIdx];
      const isCancelled = isFullCancel || (live?.status === 'cancelled' && live.cancelledDeparture === depStr);
      const startMin = parseTimeToMinutes(depStr) + delay;
      const elapsed = simMinutesOfDay - startMin;

      if (elapsed >= 0 && elapsed <= totalSpan && !isCancelled) {
        matched = true;
        const progress = Math.min(1, Math.max(0, elapsed / totalSpan));
        let segIdx = 0;
        for (let i = 0; i < route.stops.length - 1; i++) {
          if (elapsed >= route.stops[i].offsetMinutes) segIdx = i;
        }
        const segStart = route.stops[segIdx].offsetMinutes;
        const segEnd = route.stops[Math.min(segIdx + 1, route.stops.length - 1)].offsetMinutes;
        const segLen = Math.max(1, segEnd - segStart);
        const segmentProgress = Math.min(1, Math.max(0, (elapsed - segStart) / segLen));

        positions.push({
          vehicleId: `${route.code}-${dIdx + 1}`,
          routeId: route.id,
          routeCode: route.code,
          routeName: route.name,
          routeColor: route.color,
          isBackup: route.isBackup,
          departureTime: depStr,
          fromStop: route.stops[segIdx].name,
          toStop: route.stops[Math.min(segIdx + 1, route.stops.length - 1)].name,
          progress,
          segmentProgress,
          etaNextStopMinutes: Math.max(1, Math.ceil(segEnd - elapsed)),
          status: live?.status === 'delayed' ? 'delayed' : 'on_time',
          delayMinutes: delay,
          passengersLabel: loadLabels[(rIdx + dIdx) % loadLabels.length],
        });
      }
    }

    // Ensure non-cancelled routes always show an active/approaching vehicle on the corridor during simulation
    if (!matched && !isFullCancel && route.departures.length > 0) {
      const cycle = ((simMinutesOfDay + rIdx * 11) % totalSpan + totalSpan) % totalSpan;
      const progress = cycle / totalSpan;
      let segIdx = 0;
      for (let i = 0; i < route.stops.length - 1; i++) {
        if (cycle >= route.stops[i].offsetMinutes) segIdx = i;
      }
      const segStart = route.stops[segIdx].offsetMinutes;
      const segEnd = route.stops[Math.min(segIdx + 1, route.stops.length - 1)].offsetMinutes;
      const segLen = Math.max(1, segEnd - segStart);
      positions.push({
        vehicleId: `${route.code}-A`,
        routeId: route.id,
        routeCode: route.code,
        routeName: route.name,
        routeColor: route.color,
        isBackup: route.isBackup,
        departureTime: route.departures[0],
        fromStop: route.stops[segIdx].name,
        toStop: route.stops[Math.min(segIdx + 1, route.stops.length - 1)].name,
        progress,
        segmentProgress: Math.min(1, Math.max(0, (cycle - segStart) / segLen)),
        etaNextStopMinutes: Math.max(1, Math.ceil(segEnd - cycle)),
        status: live?.status === 'delayed' ? 'delayed' : 'on_time',
        delayMinutes: delay,
        passengersLabel: loadLabels[rIdx % loadLabels.length],
      });
    }
  }

  return positions;
}

export function getDateBusAvailability(
  dateStr: string,
  routes: BusRoute[],
  holidays: HolidayException[],
  liveStatuses: Record<string, LiveRouteStatus>,
  origin = '',
  destination = '',
  preferredTime = '07:50',
  bookings: BusBooking[] = [],
): DateBusAvailabilityItem[] {
  const dayName = getDayName(dateStr);
  const prefMin = parseTimeToMinutes(preferredTime || '07:50');
  const seatsTotal = getAllCoachSeats().length;
  const originLower = origin.trim().toLowerCase();
  const destLower = destination.trim().toLowerCase();

  const items: DateBusAvailabilityItem[] = routes.map((route) => {
    const eff = getEffectiveDepartures(route, dateStr, holidays, liveStatuses, true);
    const availableDepartures = eff.departures.filter((d) => isServiceable(d.status));
    const runningCount = availableDepartures.length;
    const totalDepartures = eff.departures.length;

    const suspendedHoliday = eff.holidayExceptions.find(
      (h) => h.exceptionType === 'suspended',
    );
    const reducedHoliday = eff.holidayExceptions.find(
      (h) => h.exceptionType === 'reduced',
    );
    const live = liveStatuses[route.id];
    const isFullCancel = Boolean(
      live && live.status === 'cancelled' && !live.cancelledDeparture,
    );

    let status: DateBusAvailabilityItem['status'] = 'available';
    let statusLabel = 'Available';
    let reason = `${route.name} runs all ${totalDepartures} departures on ${dayName}.`;

    if (suspendedHoliday) {
      status = 'suspended';
      statusLabel = `Suspended (${suspendedHoliday.holidayName})`;
      reason = suspendedHoliday.reason;
    } else if (isFullCancel) {
      status = 'cancelled';
      statusLabel = 'Cancelled today';
      reason = live?.reason || `${route.name} is cancelled by live operations.`;
    } else if (!eff.runsRegularlyOnDay) {
      status = 'no_service_day';
      statusLabel = `No ${dayName} service`;
      reason = `${route.name} does not operate on ${dayName}s.`;
    } else if (reducedHoliday) {
      status = 'reduced';
      statusLabel = `Reduced (${reducedHoliday.holidayName})`;
      reason = reducedHoliday.reason;
    } else if (availableDepartures.some((d) => d.delayMinutes > 0)) {
      const maxDelay = Math.max(...availableDepartures.map((d) => d.delayMinutes));
      status = 'delayed';
      statusLabel = `Available · +${maxDelay}m delay`;
      reason =
        availableDepartures.find((d) => d.delayMinutes > 0)?.note ||
        `${route.name} operating with minor delay.`;
    }

    const nextDeparture =
      availableDepartures.find(
        (d) => parseTimeToMinutes(d.effectiveOriginTime) >= prefMin - 15,
      ) ??
      availableDepartures[0] ??
      null;

    let seatsAvailable = 0;
    let bookableOption: ConnectionOption | null = null;
    const totalSpan = route.stops[route.stops.length - 1]?.offsetMinutes ?? 30;
    const firstStop = route.stops[0]?.name ?? 'Start';
    const lastStop = route.stops[route.stops.length - 1]?.name ?? 'End';

    if (nextDeparture) {
      const optionId = `tt-${route.id}-${nextDeparture.originTime}`;
      const baseOccupied = getOccupiedSeats(`${optionId}:${dateStr}`);
      const bookedSeats = new Set<string>();
      for (const b of bookings) {
        if (
          b.status === 'confirmed' &&
          b.travelDate === dateStr &&
          b.busNames.includes(route.name)
        ) {
          for (const s of b.seats) bookedSeats.add(s);
        }
      }
      const totalTaken = new Set([...baseOccupied, ...bookedSeats]).size;
      seatsAvailable = Math.max(0, seatsTotal - totalTaken);

      const schedArr = formatMinutesToTime(
        parseTimeToMinutes(nextDeparture.originTime) + totalSpan,
      );
      const effArr = formatMinutesToTime(
        parseTimeToMinutes(nextDeparture.effectiveOriginTime) + totalSpan,
      );
      bookableOption = {
        id: optionId,
        type: 'direct',
        totalMinutes: totalSpan + nextDeparture.delayMinutes,
        legs: [
          {
            routeId: route.id,
            routeCode: route.code,
            routeName: route.name,
            routeColor: route.color,
            isBackup: route.isBackup,
            fromStop: firstStop,
            toStop: lastStop,
            scheduledDeparture: nextDeparture.originTime,
            effectiveDeparture: nextDeparture.effectiveOriginTime,
            scheduledArrival: schedArr,
            effectiveArrival: effArr,
            delayMinutes: nextDeparture.delayMinutes,
            durationMinutes: totalSpan,
            status: nextDeparture.status,
            statusNote: nextDeparture.note,
          },
        ],
        works: true,
        severity: nextDeparture.delayMinutes > 0 ? 'warning' : 'ok',
        headline: route.name,
        explanation: nextDeparture.note,
        isBackupOption: route.isBackup,
      };
    }

    const coversSelection = Boolean(
      (originLower &&
        route.stops.some((s) => s.name.trim().toLowerCase() === originLower)) ||
        (destLower &&
          route.stops.some((s) => s.name.trim().toLowerCase() === destLower)),
    );

    return {
      route,
      status,
      statusLabel,
      reason,
      runningCount,
      totalDepartures,
      availableDepartures,
      allDepartures: eff.departures,
      nextDeparture,
      seatsTotal,
      seatsAvailable,
      fareInr: route.fareInr ?? 50,
      coversSelection,
      bookableOption,
    };
  });

  // Sort: corridor-matching available buses first, then backup, then unavailable
  return items.sort((a, b) => {
    const aOpen = a.runningCount > 0 ? 1 : 0;
    const bOpen = b.runningCount > 0 ? 1 : 0;
    if (a.coversSelection !== b.coversSelection) return a.coversSelection ? -1 : 1;
    if (aOpen !== bOpen) return bOpen - aOpen;
    if (a.route.isBackup !== b.route.isBackup) return a.route.isBackup ? 1 : -1;
    return 0;
  });
}
