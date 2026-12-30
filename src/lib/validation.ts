import { BusRoute, HolidayException, LiveRouteStatus, ServiceAlert } from '../types/transit';

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^\d{2}:\d{2}$/;
export const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export const LIMITS = {
  idMax: 128,
  codeMax: 16,
  nameMax: 80,
  directionMax: 80,
  reasonMax: 240,
  messageMax: 320,
  maxStops: 20,
  maxDepartures: 40,
  maxDelay: 240,
  maxOffset: 600,
} as const;

export function slugifyId(raw: string, prefix: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const stamp = Date.now().toString(36).slice(-5);
  const candidate = `${prefix}-${cleaned || 'item'}-${stamp}`;
  return candidate.slice(0, LIMITS.idMax);
}

export function isValidTimeString(t: string): boolean {
  if (!TIME_PATTERN.test(t)) return false;
  const [hh, mm] = t.split(':').map(Number);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function validateRouteDraft(draft: Omit<BusRoute, 'id'>): string | null {
  const code = draft.code.trim();
  const name = draft.name.trim();
  if (code.length < 1 || code.length > LIMITS.codeMax) {
    return `Route code must be 1 to ${LIMITS.codeMax} characters.`;
  }
  if (name.length < 2 || name.length > LIMITS.nameMax) {
    return `Route name must be 2 to ${LIMITS.nameMax} characters.`;
  }
  if (!COLOR_PATTERN.test(draft.color)) {
    return 'Route color must be a valid 6-digit hex code.';
  }
  if (draft.operatingDays.length < 1 || draft.operatingDays.length > 7) {
    return 'Select at least one operating day.';
  }
  if (draft.stops.length < 2 || draft.stops.length > LIMITS.maxStops) {
    return `Provide between 2 and ${LIMITS.maxStops} stops.`;
  }
  for (let i = 0; i < draft.stops.length; i++) {
    const s = draft.stops[i];
    if (!s.name.trim() || s.name.trim().length > LIMITS.nameMax) {
      return `Stop #${i + 1} needs a valid name (1–${LIMITS.nameMax} characters).`;
    }
    if (!Number.isFinite(s.offsetMinutes) || s.offsetMinutes < 0 || s.offsetMinutes > LIMITS.maxOffset) {
      return `Stop "${s.name}" offset must be between 0 and ${LIMITS.maxOffset} minutes.`;
    }
    if (i > 0 && s.offsetMinutes < draft.stops[i - 1].offsetMinutes) {
      return `Stop offsets must be in ascending order (check "${s.name}").`;
    }
  }
  if (draft.departures.length < 1 || draft.departures.length > LIMITS.maxDepartures) {
    return `Provide between 1 and ${LIMITS.maxDepartures} departure times.`;
  }
  for (const dep of draft.departures) {
    if (!isValidTimeString(dep)) {
      return `Invalid departure time "${dep}". Use 24-hour HH:MM format.`;
    }
  }
  if (draft.notes.length > LIMITS.reasonMax) {
    return `Notes must be under ${LIMITS.reasonMax} characters.`;
  }
  return null;
}

export function validateHolidayDraft(draft: Omit<HolidayException, 'id'>): string | null {
  if (!DATE_PATTERN.test(draft.date)) {
    return 'Date must use YYYY-MM-DD format.';
  }
  if (draft.holidayName.trim().length < 2 || draft.holidayName.trim().length > LIMITS.nameMax) {
    return `Holiday name must be 2 to ${LIMITS.nameMax} characters.`;
  }
  if (!ID_PATTERN.test(draft.routeId)) {
    return 'Select a valid affected route.';
  }
  if (!Number.isFinite(draft.delayMinutes) || draft.delayMinutes < 0 || draft.delayMinutes > LIMITS.maxDelay) {
    return `Delay minutes must be between 0 and ${LIMITS.maxDelay}.`;
  }
  if (draft.reason.trim().length < 1 || draft.reason.trim().length > LIMITS.reasonMax) {
    return `Reason must be 1 to ${LIMITS.reasonMax} characters.`;
  }
  return null;
}

export function validateLiveStatus(status: LiveRouteStatus): string | null {
  if (!ID_PATTERN.test(status.routeId)) return 'Invalid route ID.';
  if (!Number.isFinite(status.delayMinutes) || status.delayMinutes < 0 || status.delayMinutes > LIMITS.maxDelay) {
    return `Delay must be 0 to ${LIMITS.maxDelay} minutes.`;
  }
  if (status.cancelledDeparture && !isValidTimeString(status.cancelledDeparture)) {
    return 'Cancelled departure must be blank or HH:MM.';
  }
  if (status.reason.length > LIMITS.reasonMax) {
    return `Reason must be under ${LIMITS.reasonMax} characters.`;
  }
  return null;
}

export function validateAlertDraft(draft: Omit<ServiceAlert, 'id'>): string | null {
  if (draft.title.trim().length < 2 || draft.title.trim().length > LIMITS.nameMax) {
    return `Title must be 2 to ${LIMITS.nameMax} characters.`;
  }
  if (draft.message.trim().length < 2 || draft.message.trim().length > LIMITS.messageMax) {
    return `Message must be 2 to ${LIMITS.messageMax} characters.`;
  }
  if (!DATE_PATTERN.test(draft.effectiveDate)) {
    return 'Effective date must be YYYY-MM-DD.';
  }
  return null;
}
