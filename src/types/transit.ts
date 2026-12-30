export interface RouteStop {
  name: string;
  offsetMinutes: number;
}

export interface BusRoute {
  id: string;
  code: string;
  name: string;
  color: string;
  isBackup: boolean;
  direction: string;
  operatingDays: number[]; // 0=Sun..6=Sat
  stops: RouteStop[];
  departures: string[]; // HH:MM origin departures
  notes: string;
  fareInr?: number;
  isPublic?: boolean;
  ownerId?: string;
}

export type HolidayExceptionType = 'suspended' | 'delayed' | 'reduced' | 'special_only';

export interface HolidayException {
  id: string;
  date: string; // YYYY-MM-DD
  holidayName: string;
  routeId: string;
  exceptionType: HolidayExceptionType;
  delayMinutes: number;
  reason: string;
  backupRouteId: string;
  isPublic?: boolean;
  ownerId?: string;
}

export type LiveStatusKind = 'on_time' | 'delayed' | 'cancelled';

export interface LiveRouteStatus {
  routeId: string;
  status: LiveStatusKind;
  delayMinutes: number;
  cancelledDeparture: string; // HH:MM or '' for full route cancellation
  reason: string;
  updatedAtMs?: number;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface ServiceAlert {
  id: string;
  routeId: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  effectiveDate: string; // YYYY-MM-DD
  active: boolean;
}

export interface SavedTrip {
  id: string;
  label: string;
  origin: string;
  destination: string;
  preferredTime: string;
  notifyOnDelay: boolean;
}

export interface EffectiveDeparture {
  originTime: string; // scheduled HH:MM
  effectiveOriginTime: string; // adjusted HH:MM
  delayMinutes: number;
  status: 'on_time' | 'delayed' | 'cancelled' | 'holiday_suspended';
  note: string;
  holidayName?: string;
}

export interface JourneyLeg {
  routeId: string;
  routeCode: string;
  routeName: string;
  routeColor: string;
  isBackup: boolean;
  fromStop: string;
  toStop: string;
  scheduledDeparture: string;
  effectiveDeparture: string;
  scheduledArrival: string;
  effectiveArrival: string;
  delayMinutes: number;
  durationMinutes: number;
  status: 'on_time' | 'delayed' | 'cancelled' | 'holiday_suspended';
  statusNote: string;
}

export interface ConnectionOption {
  id: string;
  type: 'direct' | 'two_bus';
  transferStop?: string;
  transferMinutes?: number;
  totalMinutes: number;
  legs: JourneyLeg[];
  works: boolean;
  severity: 'ok' | 'warning' | 'error';
  headline: string;
  explanation: string;
  isBackupOption: boolean;
  backupReason?: string;
}

export type FailureCode =
  | 'holiday_suspended'
  | 'route_cancelled'
  | 'missed_transfer_delay'
  | 'tight_transfer'
  | 'no_service_day'
  | 'no_route_found'
  | 'same_stop';

export interface JourneyEvaluation {
  origin: string;
  destination: string;
  date: string;
  dayName: string;
  preferredTime: string;
  works: boolean;
  status: 'works' | 'delayed_works' | 'fails';
  summaryTitle: string;
  summaryDetail: string;
  failureReasons: { code: FailureCode; title: string; detail: string; routeCode?: string }[];
  appliedHolidays: HolidayException[];
  primaryConnection: ConnectionOption | null;
  backupSuggestions: ConnectionOption[];
  otherValidOptions: ConnectionOption[];
}

export interface LiveBusPosition {
  vehicleId: string;
  routeId: string;
  routeCode: string;
  routeName: string;
  routeColor: string;
  isBackup: boolean;
  departureTime: string;
  fromStop: string;
  toStop: string;
  progress: number; // 0..1 across entire route
  segmentProgress: number; // 0..1 within current segment
  etaNextStopMinutes: number;
  status: LiveStatusKind;
  delayMinutes: number;
  passengersLabel: string;
}

export interface BusBooking {
  id: string;
  pnr: string;
  passengerName: string;
  origin: string;
  destination: string;
  travelDate: string;
  departureTime: string;
  busNames: string;
  seats: string[];
  totalFareInr: number;
  status: 'confirmed' | 'cancelled';
}

export interface DateBusAvailabilityItem {
  route: BusRoute;
  status: 'available' | 'delayed' | 'reduced' | 'suspended' | 'cancelled' | 'no_service_day';
  statusLabel: string;
  reason: string;
  runningCount: number;
  totalDepartures: number;
  availableDepartures: EffectiveDeparture[];
  allDepartures: EffectiveDeparture[];
  nextDeparture: EffectiveDeparture | null;
  seatsTotal: number;
  seatsAvailable: number;
  fareInr: number;
  coversSelection: boolean;
  bookableOption: ConnectionOption | null;
}

export type AppTab = 'planner' | 'bookings' | 'timetables' | 'live' | 'alerts' | 'manage';
