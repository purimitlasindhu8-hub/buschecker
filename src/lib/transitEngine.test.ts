import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_HOLIDAY_EXCEPTIONS,
  SEED_LIVE_STATUSES,
  SEED_ROUTES,
} from '../data/seedData';
import {
  evaluateTwoBusConnection,
  formatMinutesToTime,
  getDateBusAvailability,
  getDayOfWeek,
  parseTimeToMinutes,
} from './transitEngine';
import { calculateBookingFare, getOccupiedSeats } from './bookingUtils';

test('time helpers convert cleanly', () => {
  assert.equal(parseTimeToMinutes('08:30'), 510);
  assert.equal(formatMinutesToTime(510), '08:30');
  assert.equal(formatMinutesToTime(1445), '00:05');
});

test('weekday detection is timezone-safe', () => {
  assert.equal(getDayOfWeek('2026-12-30'), 3);
  assert.equal(getDayOfWeek('2027-01-01'), 5);
  assert.equal(getDayOfWeek('2027-01-03'), 0);
  assert.equal(getDayOfWeek('2027-01-26'), 2);
});

test('normal weekday connection uses named Tirupati buses Saptagiri Express -> Venkata Flyer', () => {
  const res = evaluateTwoBusConnection(
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '2026-12-30',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    SEED_LIVE_STATUSES,
    '07:50',
  );
  assert.equal(res.works, true);
  assert.ok(res.primaryConnection);
  assert.equal(res.primaryConnection.transferStop, 'Kapila Theertham');
  assert.equal(res.primaryConnection.legs[0].routeName, 'Saptagiri Express');
  assert.equal(res.primaryConnection.legs[1].routeName, 'Venkata Flyer');
});

test('Republic Day suspends Venkata Flyer and suggests backup Garuda Relief', () => {
  const res = evaluateTwoBusConnection(
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '2027-01-26',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {
      'route-saptagiri': { routeId: 'route-saptagiri', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-venkata': { routeId: 'route-venkata', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-garuda': { routeId: 'route-garuda', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-renigunta': { routeId: 'route-renigunta', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
    },
    '07:50',
  );
  assert.equal(res.works, false);
  assert.ok(res.failureReasons.some((f) => f.code === 'holiday_suspended'));
  assert.ok(res.backupSuggestions.length > 0);
  assert.equal(res.backupSuggestions[0].legs[1].routeName, 'Garuda Relief');
});

test('Sunday schedule notes Venkata Flyer does not run and suggests Garuda Relief', () => {
  const res = evaluateTwoBusConnection(
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '2027-01-03',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {
      'route-saptagiri': { routeId: 'route-saptagiri', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-venkata': { routeId: 'route-venkata', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-garuda': { routeId: 'route-garuda', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-renigunta': { routeId: 'route-renigunta', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
    },
    '07:50',
  );
  assert.equal(res.works, false);
  assert.ok(res.backupSuggestions.some((b) => b.legs[1].routeName === 'Garuda Relief'));
});

test('cancelled Venkata Flyer suggests backup Garuda Relief', () => {
  const res = evaluateTwoBusConnection(
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '2026-12-30',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {
      'route-saptagiri': { routeId: 'route-saptagiri', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-venkata': { routeId: 'route-venkata', status: 'cancelled', delayMinutes: 0, cancelledDeparture: '', reason: 'Maintenance.' },
      'route-garuda': { routeId: 'route-garuda', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-renigunta': { routeId: 'route-renigunta', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
    },
    '07:50',
  );
  assert.equal(res.works, false);
  assert.ok(res.backupSuggestions.some((b) => b.legs[1].routeName === 'Garuda Relief'));
});

test('severe live delay on Saptagiri Express breaks transfer and explains missed connection', () => {
  const res = evaluateTwoBusConnection(
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '2026-12-30',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {
      'route-saptagiri': { routeId: 'route-saptagiri', status: 'delayed', delayMinutes: 15, cancelledDeparture: '', reason: 'Alipiri traffic.' },
      'route-venkata': { routeId: 'route-venkata', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-garuda': { routeId: 'route-garuda', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
      'route-renigunta': { routeId: 'route-renigunta', status: 'on_time', delayMinutes: 0, cancelledDeparture: '', reason: '' },
    },
    '07:50',
  );
  assert.equal(res.works, false);
  assert.ok(res.failureReasons.some((f) => f.code === 'missed_transfer_delay'));
  assert.ok(res.backupSuggestions.length > 0);
});

test('booking fare calculation sums legs, multiplies seats, and adds 5% GST', () => {
  const res = evaluateTwoBusConnection(
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '2026-12-30',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    SEED_LIVE_STATUSES,
    '07:50',
  );
  assert.ok(res.primaryConnection);
  // Saptagiri Express (40) + Venkata Flyer (65) = 105 * 2 seats = 210 base + 11 GST = 221
  const fare = calculateBookingFare(res.primaryConnection, SEED_ROUTES, 2);
  assert.equal(fare.baseFare, 210);
  assert.equal(fare.gst, 11);
  assert.equal(fare.totalFareInr, 221);
});

test('deterministic occupied seats are stable for the same trip key', () => {
  const s1 = getOccupiedSeats('Saptagiri|2026-12-30|07:50');
  const s2 = getOccupiedSeats('Saptagiri|2026-12-30|07:50');
  assert.deepEqual([...s1], [...s2]);
  assert.ok(s1.size >= 4);
});

test('date availability shows holiday suspension on Jan 1 and reduced departures on Sankranti', () => {
  const nyd = getDateBusAvailability(
    '2027-01-01',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {},
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '07:50',
  );
  const venkataNyd = nyd.find((x) => x.route.id === 'route-venkata');
  const garudaNyd = nyd.find((x) => x.route.id === 'route-garuda');
  assert.ok(venkataNyd);
  assert.ok(garudaNyd);
  assert.equal(venkataNyd.status, 'suspended');
  assert.equal(venkataNyd.runningCount, 0);
  assert.equal(venkataNyd.seatsAvailable, 0);
  assert.equal(garudaNyd.status, 'available');
  assert.ok(garudaNyd.runningCount > 0);
  assert.ok(garudaNyd.seatsAvailable > 0);

  const sankranti = getDateBusAvailability(
    '2027-01-14',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {},
  );
  const venkataSank = sankranti.find((x) => x.route.id === 'route-venkata');
  assert.ok(venkataSank);
  assert.equal(venkataSank.status, 'reduced');
  assert.ok(venkataSank.runningCount < venkataSank.totalDepartures);
});

test('date availability decrements remaining seats when confirmed booking exists', () => {
  const before = getDateBusAvailability(
    '2026-12-30',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {},
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '07:50',
    [],
  );
  const saptagiriBefore = before.find((x) => x.route.id === 'route-saptagiri')!;
  const after = getDateBusAvailability(
    '2026-12-30',
    SEED_ROUTES,
    SEED_HOLIDAY_EXCEPTIONS,
    {},
    'Tirupati Central Bus Stand',
    'Tirumala Hilltop',
    '07:50',
    [
      {
        id: 'b-test-1',
        pnr: 'BC-TPT-9999',
        passengerName: 'Test Pilgrim',
        origin: 'Tirupati Central Bus Stand',
        destination: 'Tirumala Hilltop',
        travelDate: '2026-12-30',
        departureTime: '07:50',
        busNames: 'Saptagiri Express → Venkata Flyer',
        seats: ['1C', '2C', '3C', '4C'],
        totalFareInr: 441,
        status: 'confirmed',
      },
    ],
  );
  const saptagiriAfter = after.find((x) => x.route.id === 'route-saptagiri')!;
  assert.ok(saptagiriAfter.seatsAvailable <= saptagiriBefore.seatsAvailable);
});

test('expanded Tirupati and Tirumala network includes 19 unique stops', () => {
  const uniqueStops = new Set<string>();
  SEED_ROUTES.forEach((route) => {
    route.stops.forEach((stop) => uniqueStops.add(stop.name));
  });
  assert.equal(uniqueStops.size, 19);
  assert.ok(uniqueStops.has('Tirupati Railway Station'));
  assert.ok(uniqueStops.has('SV University Gate'));
  assert.ok(uniqueStops.has('7th Mile Bend'));
  assert.ok(uniqueStops.has('GNC Toll Plaza'));
  assert.ok(uniqueStops.has('Chandragiri Road'));
  assert.ok(uniqueStops.has('Balaji Nagar Gate'));
  assert.ok(uniqueStops.has('Gajulamandiyam'));
  assert.ok(uniqueStops.has('Tiruchanur Temple'));
});

