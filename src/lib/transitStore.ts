import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BusBooking,
  BusRoute,
  HolidayException,
  LiveRouteStatus,
  SavedTrip,
  ServiceAlert,
} from '../types/transit';
import {
  ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';

export function isVerifiedAdmin(email?: string | null, emailVerified?: boolean | null): boolean {
  return Boolean(emailVerified && email === ADMIN_EMAIL);
}

export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<void> {
  const path = `users/${user.uid}/profile/info`;
  try {
    const ref = doc(db, 'users', user.uid, 'profile', 'info');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: user.uid,
        email: (user.email ?? '').slice(0, 160),
        displayName: (user.displayName ?? 'Commuter').slice(0, 80),
        notificationsEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribePublicTransit(
  onData: (payload: {
    routes?: BusRoute[];
    holidays?: HolidayException[];
    liveStatuses?: Record<string, LiveRouteStatus>;
    alerts?: ServiceAlert[];
  }) => void,
  onError?: (err: unknown) => void,
): () => void {
  const unsubs: (() => void)[] = [];

  try {
    const routesQ = query(
      collection(db, 'routes'),
      where('isPublic', '==', true),
      limit(50),
    );
    unsubs.push(
      onSnapshot(
        routesQ,
        (snap) => {
          if (!snap.empty) {
            onData({
              routes: snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<BusRoute, 'id'>),
              })),
            });
          }
        },
        (error) => {
          onError?.(error);
          try {
            handleFirestoreError(error, OperationType.LIST, 'routes');
          } catch {
            // Public fallback keeps UI functional if rules/quota block read
          }
        },
      ),
    );

    const holQ = query(
      collection(db, 'holidayExceptions'),
      where('isPublic', '==', true),
      limit(50),
    );
    unsubs.push(
      onSnapshot(
        holQ,
        (snap) => {
          if (!snap.empty) {
            onData({
              holidays: snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<HolidayException, 'id'>),
              })),
            });
          }
        },
        (error) => {
          onError?.(error);
        },
      ),
    );

    const liveQ = query(
      collection(db, 'liveStatuses'),
      where('isPublic', '==', true),
      limit(50),
    );
    unsubs.push(
      onSnapshot(
        liveQ,
        (snap) => {
          if (!snap.empty) {
            const map: Record<string, LiveRouteStatus> = {};
            snap.docs.forEach((d) => {
              map[d.id] = d.data() as LiveRouteStatus;
            });
            onData({ liveStatuses: map });
          }
        },
        (error) => {
          onError?.(error);
        },
      ),
    );

    const alertsQ = query(
      collection(db, 'serviceAlerts'),
      where('isPublic', '==', true),
      limit(50),
    );
    unsubs.push(
      onSnapshot(
        alertsQ,
        (snap) => {
          if (!snap.empty) {
            onData({
              alerts: snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ServiceAlert, 'id'>),
              })),
            });
          }
        },
        (error) => {
          onError?.(error);
        },
      ),
    );
  } catch (error) {
    onError?.(error);
  }

  return () => unsubs.forEach((fn) => fn());
}

export function subscribeUserWorkspace(
  uid: string,
  onData: (payload: {
    routes?: BusRoute[];
    holidays?: HolidayException[];
    liveStatuses?: Record<string, LiveRouteStatus>;
    alerts?: ServiceAlert[];
    savedTrips?: SavedTrip[];
    bookings?: BusBooking[];
  }) => void,
  onError?: (err: unknown) => void,
): () => void {
  const unsubs: (() => void)[] = [];

  const routesPath = `users/${uid}/routes`;
  unsubs.push(
    onSnapshot(
      query(collection(db, routesPath), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        onData({
          routes: snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BusRoute, 'id'>),
          })),
        });
      },
      (error) => {
        onError?.(error);
        try {
          handleFirestoreError(error, OperationType.LIST, routesPath);
        } catch {
          // Handled via onError banner
        }
      },
    ),
  );

  const holPath = `users/${uid}/holidays`;
  unsubs.push(
    onSnapshot(
      query(collection(db, holPath), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        onData({
          holidays: snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<HolidayException, 'id'>),
          })),
        });
      },
      (error) => onError?.(error),
    ),
  );

  const livePath = `users/${uid}/liveStatuses`;
  unsubs.push(
    onSnapshot(
      query(collection(db, livePath), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        const map: Record<string, LiveRouteStatus> = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data() as LiveRouteStatus;
        });
        onData({ liveStatuses: map });
      },
      (error) => onError?.(error),
    ),
  );

  const alertPath = `users/${uid}/alerts`;
  unsubs.push(
    onSnapshot(
      query(collection(db, alertPath), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        onData({
          alerts: snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ServiceAlert, 'id'>),
          })),
        });
      },
      (error) => onError?.(error),
    ),
  );

  const tripsPath = `users/${uid}/savedTrips`;
  unsubs.push(
    onSnapshot(
      query(collection(db, tripsPath), where('userId', '==', uid), limit(50)),
      (snap) => {
        onData({
          savedTrips: snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SavedTrip, 'id'>),
          })),
        });
      },
      (error) => onError?.(error),
    ),
  );

  const bookingsPath = `users/${uid}/bookings`;
  unsubs.push(
    onSnapshot(
      query(collection(db, bookingsPath), where('userId', '==', uid), limit(50)),
      (snap) => {
        onData({
          bookings: snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BusBooking, 'id'>),
          })),
        });
      },
      (error) => onError?.(error),
    ),
  );

  return () => unsubs.forEach((fn) => fn());
}

export async function saveRouteToCloud(
  uid: string,
  route: BusRoute,
  asPublicAdmin: boolean,
): Promise<void> {
  const path = asPublicAdmin ? `routes/${route.id}` : `users/${uid}/routes/${route.id}`;
  try {
    const ref = asPublicAdmin
      ? doc(db, 'routes', route.id)
      : doc(db, 'users', uid, 'routes', route.id);
    const snap = await getDoc(ref);
    const base = {
      ownerId: snap.exists() ? (snap.data().ownerId as string) : uid,
      isPublic: asPublicAdmin,
      code: route.code.trim().slice(0, 16),
      name: route.name.trim().slice(0, 80),
      color: route.color,
      isBackup: route.isBackup,
      direction: route.direction.trim().slice(0, 80),
      operatingDays: route.operatingDays.slice(0, 7).map((d) => Math.trunc(d)),
      stops: route.stops.slice(0, 20).map((s) => ({
        name: s.name.trim().slice(0, 80),
        offsetMinutes: Number(s.offsetMinutes),
      })),
      departures: route.departures.slice(0, 40),
      notes: route.notes.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await setDoc(ref, { ...base, createdAt: snap.data().createdAt }, { merge: true });
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRouteFromCloud(
  uid: string,
  routeId: string,
  asPublicAdmin: boolean,
): Promise<void> {
  const path = asPublicAdmin ? `routes/${routeId}` : `users/${uid}/routes/${routeId}`;
  try {
    const ref = asPublicAdmin
      ? doc(db, 'routes', routeId)
      : doc(db, 'users', uid, 'routes', routeId);
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveHolidayToCloud(
  uid: string,
  holiday: HolidayException,
  asPublicAdmin: boolean,
): Promise<void> {
  const path = asPublicAdmin
    ? `holidayExceptions/${holiday.id}`
    : `users/${uid}/holidays/${holiday.id}`;
  try {
    const ref = asPublicAdmin
      ? doc(db, 'holidayExceptions', holiday.id)
      : doc(db, 'users', uid, 'holidays', holiday.id);
    const snap = await getDoc(ref);
    const base = {
      ownerId: snap.exists() ? (snap.data().ownerId as string) : uid,
      isPublic: asPublicAdmin,
      date: holiday.date,
      holidayName: holiday.holidayName.trim().slice(0, 80),
      routeId: holiday.routeId,
      exceptionType: holiday.exceptionType,
      delayMinutes: Math.max(0, Math.min(240, Number(holiday.delayMinutes))),
      reason: holiday.reason.trim().slice(0, 240),
      backupRouteId: holiday.backupRouteId.slice(0, 128),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await setDoc(ref, { ...base, createdAt: snap.data().createdAt }, { merge: true });
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteHolidayFromCloud(
  uid: string,
  holidayId: string,
  asPublicAdmin: boolean,
): Promise<void> {
  const path = asPublicAdmin
    ? `holidayExceptions/${holidayId}`
    : `users/${uid}/holidays/${holidayId}`;
  try {
    const ref = asPublicAdmin
      ? doc(db, 'holidayExceptions', holidayId)
      : doc(db, 'users', uid, 'holidays', holidayId);
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveLiveStatusToCloud(
  uid: string,
  status: LiveRouteStatus,
  asPublicAdmin: boolean,
): Promise<void> {
  const path = asPublicAdmin
    ? `liveStatuses/${status.routeId}`
    : `users/${uid}/liveStatuses/${status.routeId}`;
  try {
    const ref = asPublicAdmin
      ? doc(db, 'liveStatuses', status.routeId)
      : doc(db, 'users', uid, 'liveStatuses', status.routeId);
    const snap = await getDoc(ref);
    const base = {
      ownerId: snap.exists() ? (snap.data().ownerId as string) : uid,
      isPublic: asPublicAdmin,
      routeId: status.routeId,
      status: status.status,
      delayMinutes: Math.max(0, Math.min(240, Number(status.delayMinutes))),
      cancelledDeparture: status.cancelledDeparture,
      reason: status.reason.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await setDoc(ref, { ...base, createdAt: snap.data().createdAt }, { merge: true });
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAlertToCloud(
  uid: string,
  alert: ServiceAlert,
  asPublicAdmin: boolean,
): Promise<void> {
  const path = asPublicAdmin ? `serviceAlerts/${alert.id}` : `users/${uid}/alerts/${alert.id}`;
  try {
    const ref = asPublicAdmin
      ? doc(db, 'serviceAlerts', alert.id)
      : doc(db, 'users', uid, 'alerts', alert.id);
    const snap = await getDoc(ref);
    const base = {
      ownerId: snap.exists() ? (snap.data().ownerId as string) : uid,
      isPublic: asPublicAdmin,
      routeId: alert.routeId,
      severity: alert.severity,
      title: alert.title.trim().slice(0, 80),
      message: alert.message.trim().slice(0, 320),
      effectiveDate: alert.effectiveDate,
      active: alert.active,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await setDoc(ref, { ...base, createdAt: snap.data().createdAt }, { merge: true });
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveTripToCloud(uid: string, trip: SavedTrip): Promise<void> {
  const path = `users/${uid}/savedTrips/${trip.id}`;
  try {
    const ref = doc(db, 'users', uid, 'savedTrips', trip.id);
    const snap = await getDoc(ref);
    const base = {
      userId: uid,
      label: trip.label.trim().slice(0, 80),
      origin: trip.origin.trim().slice(0, 80),
      destination: trip.destination.trim().slice(0, 80),
      preferredTime: trip.preferredTime,
      notifyOnDelay: trip.notifyOnDelay,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await setDoc(ref, { ...base, createdAt: snap.data().createdAt }, { merge: true });
    } else {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTripFromCloud(uid: string, tripId: string): Promise<void> {
  const path = `users/${uid}/savedTrips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedTrips', tripId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBookingToCloud(uid: string, booking: BusBooking): Promise<void> {
  const path = `users/${uid}/bookings/${booking.id}`;
  try {
    const ref = doc(db, 'users', uid, 'bookings', booking.id);
    await setDoc(ref, {
      userId: uid,
      pnr: booking.pnr.slice(0, 24),
      passengerName: booking.passengerName.trim().slice(0, 80),
      origin: booking.origin.trim().slice(0, 80),
      destination: booking.destination.trim().slice(0, 80),
      travelDate: booking.travelDate,
      departureTime: booking.departureTime,
      busNames: booking.busNames.slice(0, 160),
      seats: booking.seats.slice(0, 6),
      totalFareInr: Number(booking.totalFareInr),
      status: booking.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelBookingInCloud(uid: string, booking: BusBooking): Promise<void> {
  const path = `users/${uid}/bookings/${booking.id}`;
  try {
    const ref = doc(db, 'users', uid, 'bookings', booking.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await setDoc(
      ref,
      {
        ...snap.data(),
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedNetworkToCloud(
  uid: string,
  routes: BusRoute[],
  holidays: HolidayException[],
  liveStatuses: Record<string, LiveRouteStatus>,
  alerts: ServiceAlert[],
  asPublicAdmin: boolean,
): Promise<void> {
  const batch = writeBatch(db);
  for (const r of routes.slice(0, 10)) {
    const ref = asPublicAdmin
      ? doc(db, 'routes', r.id)
      : doc(db, 'users', uid, 'routes', r.id);
    batch.set(ref, {
      ownerId: uid,
      isPublic: asPublicAdmin,
      code: r.code,
      name: r.name,
      color: r.color,
      isBackup: r.isBackup,
      direction: r.direction,
      operatingDays: r.operatingDays,
      stops: r.stops,
      departures: r.departures,
      notes: r.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const h of holidays.slice(0, 10)) {
    const ref = asPublicAdmin
      ? doc(db, 'holidayExceptions', h.id)
      : doc(db, 'users', uid, 'holidays', h.id);
    batch.set(ref, {
      ownerId: uid,
      isPublic: asPublicAdmin,
      date: h.date,
      holidayName: h.holidayName,
      routeId: h.routeId,
      exceptionType: h.exceptionType,
      delayMinutes: h.delayMinutes,
      reason: h.reason,
      backupRouteId: h.backupRouteId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const st of Object.values(liveStatuses).slice(0, 10)) {
    const ref = asPublicAdmin
      ? doc(db, 'liveStatuses', st.routeId)
      : doc(db, 'users', uid, 'liveStatuses', st.routeId);
    batch.set(ref, {
      ownerId: uid,
      isPublic: asPublicAdmin,
      routeId: st.routeId,
      status: st.status,
      delayMinutes: st.delayMinutes,
      cancelledDeparture: st.cancelledDeparture,
      reason: st.reason,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const a of alerts.slice(0, 10)) {
    const ref = asPublicAdmin
      ? doc(db, 'serviceAlerts', a.id)
      : doc(db, 'users', uid, 'alerts', a.id);
    batch.set(ref, {
      ownerId: uid,
      isPublic: asPublicAdmin,
      routeId: a.routeId,
      severity: a.severity,
      title: a.title,
      message: a.message,
      effectiveDate: a.effectiveDate,
      active: a.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, asPublicAdmin ? 'routes' : `users/${uid}/routes`);
  }
}
