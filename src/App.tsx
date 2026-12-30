import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertTriangle, X } from 'lucide-react';
import {
  DEFAULT_TRAVEL_DATE,
  SEED_ALERTS,
  SEED_BOOKINGS,
  SEED_HOLIDAY_EXCEPTIONS,
  SEED_LIVE_STATUSES,
  SEED_ROUTES,
  SEED_SAVED_TRIPS,
} from './data/seedData';
import {
  AppTab,
  BusBooking,
  BusRoute,
  ConnectionOption,
  HolidayException,
  LiveRouteStatus,
  SavedTrip,
  ServiceAlert,
} from './types/transit';
import { evaluateTwoBusConnection, getDateBusAvailability } from './lib/transitEngine';
import { slugifyId } from './lib/validation';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  cancelBookingInCloud,
  deleteHolidayFromCloud,
  deleteRouteFromCloud,
  deleteTripFromCloud,
  ensureUserProfile,
  isVerifiedAdmin,
  saveAlertToCloud,
  saveBookingToCloud,
  saveHolidayToCloud,
  saveLiveStatusToCloud,
  saveRouteToCloud,
  saveTripToCloud,
  seedNetworkToCloud,
  subscribePublicTransit,
  subscribeUserWorkspace,
} from './lib/transitStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { PlannerView } from './components/PlannerView';
import { BookingsView } from './components/BookingsView';
import { BookingModal } from './components/BookingModal';
import { SplashScreen } from './components/SplashScreen';
import { TimetablesView } from './components/TimetablesView';
import { LiveTrackView } from './components/LiveTrackView';
import { AlertsView } from './components/AlertsView';
import { ManageView } from './components/ManageView';
import { AvailabilityModal } from './components/AvailabilityModal';
import { NotificationToast, ToastNotice } from './components/NotificationToast';

const STORAGE_KEY = 'buschecker_tirupati_v2';

interface PersistedState {
  routes: BusRoute[];
  holidays: HolidayException[];
  liveStatuses: Record<string, LiveRouteStatus>;
  alerts: ServiceAlert[];
  savedTrips: SavedTrip[];
  bookings: BusBooking[];
  notificationsEnabled?: boolean;
}

function loadLocalFallback(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.routes) && parsed.routes.length > 0) {
        return {
          routes: parsed.routes,
          holidays: Array.isArray(parsed.holidays)
            ? parsed.holidays
            : SEED_HOLIDAY_EXCEPTIONS,
          liveStatuses: parsed.liveStatuses ?? SEED_LIVE_STATUSES,
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts : SEED_ALERTS,
          savedTrips: Array.isArray(parsed.savedTrips)
            ? parsed.savedTrips
            : SEED_SAVED_TRIPS,
          bookings: Array.isArray(parsed.bookings)
            ? parsed.bookings
            : SEED_BOOKINGS,
          notificationsEnabled:
            typeof parsed.notificationsEnabled === 'boolean'
              ? parsed.notificationsEnabled
              : true,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    routes: SEED_ROUTES,
    holidays: SEED_HOLIDAY_EXCEPTIONS,
    liveStatuses: SEED_LIVE_STATUSES,
    alerts: SEED_ALERTS,
    savedTrips: SEED_SAVED_TRIPS,
    bookings: SEED_BOOKINGS,
    notificationsEnabled: true,
  };
}

interface ActiveBookingDraft {
  option: ConnectionOption;
  origin: string;
  destination: string;
}

function AppContent() {
  const initial = useMemo(() => loadLocalFallback(), []);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('autostart') !== '1';
    } catch {
      return true;
    }
  });
  const [activeTab, setActiveTab] = useState<AppTab>('planner');
  const [routes, setRoutes] = useState<BusRoute[]>(initial.routes);
  const [holidays, setHolidays] = useState<HolidayException[]>(initial.holidays);
  const [liveStatuses, setLiveStatuses] = useState<Record<string, LiveRouteStatus>>(
    initial.liveStatuses,
  );
  const [alerts, setAlerts] = useState<ServiceAlert[]>(initial.alerts);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>(initial.savedTrips);
  const [bookings, setBookings] = useState<BusBooking[]>(initial.bookings);
  const [bookingDraft, setBookingDraft] = useState<ActiveBookingDraft | null>(null);

  // Journey Planner inputs
  const [origin, setOrigin] = useState('Tirupati Central Bus Stand');
  const [destination, setDestination] = useState('Tirumala Hilltop');
  const [travelDate, setTravelDate] = useState(DEFAULT_TRAVEL_DATE);
  const [preferredTime, setPreferredTime] = useState('07:50');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    initial.notificationsEnabled ?? true,
  );
  const [dismissedBanner, setDismissedBanner] = useState(false);
  const [showAvailabilityPopup, setShowAvailabilityPopup] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const toastTimersRef = useRef<number[]>([]);

  // Auth & Firebase sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudStatusMessage, setCloudStatusMessage] = useState<string | null>(null);

  const userIsAdmin = useMemo(
    () => isVerifiedAdmin(user?.email, user?.emailVerified),
    [user?.email, user?.emailVerified],
  );

  // Test Firestore connectivity once on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        ensureUserProfile({
          uid: nextUser.uid,
          email: nextUser.email,
          displayName: nextUser.displayName,
        }).catch(() => {
          // Handled silently if user lacks verified email claim
        });
      }
    });
    return unsub;
  }, []);

  // Subscribe to public catalog (only override defaults if cloud catalog matches Tirupati routes)
  useEffect(() => {
    const unsub = subscribePublicTransit((data) => {
      const hasTirupatiRoutes = data.routes?.some((r) =>
        r.stops.some((s) => s.name.toLowerCase().includes('tirupati') || s.name.toLowerCase().includes('tirumala')),
      );
      if (hasTirupatiRoutes && data.routes?.length) {
        setRoutes(data.routes);
        if (data.holidays?.length) setHolidays(data.holidays);
        if (data.liveStatuses && Object.keys(data.liveStatuses).length > 0) {
          setLiveStatuses(data.liveStatuses);
        }
        if (data.alerts?.length) setAlerts(data.alerts);
      }
    });
    return unsub;
  }, []);

  // Subscribe to signed-in user's private workspace
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeUserWorkspace(
      user.uid,
      (data) => {
        if (data.routes && data.routes.length > 0) setRoutes(data.routes);
        if (data.holidays && data.holidays.length > 0) setHolidays(data.holidays);
        if (data.liveStatuses && Object.keys(data.liveStatuses).length > 0) {
          setLiveStatuses(data.liveStatuses);
        }
        if (data.alerts && data.alerts.length > 0) setAlerts(data.alerts);
        if (data.savedTrips && data.savedTrips.length > 0) {
          setSavedTrips(data.savedTrips);
        }
        if (data.bookings && data.bookings.length > 0) {
          setBookings(data.bookings);
        }
      },
      () => {
        // Keep local data responsive if rules/quota block listener
      },
    );
    return unsub;
  }, [authReady, user]);

  // Persist local cache whenever data changes
  useEffect(() => {
    try {
      const payload: PersistedState = {
        routes,
        holidays,
        liveStatuses,
        alerts,
        savedTrips,
        bookings,
        notificationsEnabled,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [routes, holidays, liveStatuses, alerts, savedTrips, bookings, notificationsEnabled]);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const pushNotification = useCallback(
    (
      title: string,
      message: string,
      severity: ToastNotice['severity'] = 'info',
      force = false,
    ) => {
      if (!notificationsEnabled && !force) return;
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [{ id, title, message, severity }, ...prev].slice(0, 3));
      const timerId = window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
        toastTimersRef.current = toastTimersRef.current.filter((t) => t !== timerId);
      }, 5500);
      toastTimersRef.current.push(timerId);

      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body: message });
        } catch {
          // Safe fallback inside restricted iframes
        }
      }
    },
    [notificationsEnabled],
  );

  const handleToggleNotifications = useCallback(() => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    setDismissedBanner(false);

    if (next) {
      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'default'
      ) {
        try {
          void Notification.requestPermission().catch(() => {});
        } catch {
          // Ignore blocked permission prompts in embedded frames
        }
      }
      pushNotification(
        'Notifications enabled',
        'Live delays, connection checks, and booking updates will pop up on screen.',
        'success',
        true,
      );
    } else {
      setToasts([]);
    }
  }, [notificationsEnabled, pushNotification]);

  const evaluation = useMemo(
    () =>
      evaluateTwoBusConnection(
        origin,
        destination,
        travelDate,
        routes,
        holidays,
        liveStatuses,
        preferredTime,
      ),
    [origin, destination, travelDate, routes, holidays, liveStatuses, preferredTime],
  );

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

  // Active live disruption alert banner for commuters
  const topBannerAlert = useMemo(() => {
    if (!notificationsEnabled || dismissedBanner) return null;
    const active = alerts.filter((a) => a.active);
    return (
      active.find((a) => a.severity === 'critical' && a.effectiveDate === travelDate) ??
      active.find((a) => a.severity === 'warning' && a.effectiveDate === travelDate) ??
      active.find((a) => a.severity === 'critical') ??
      active.find((a) => a.severity === 'warning') ??
      null
    );
  }, [alerts, notificationsEnabled, dismissedBanner, travelDate]);

  const handleAuthAction = async () => {
    setAuthBusy(true);
    setCloudStatusMessage(null);
    try {
      if (user) {
        await signOutUser();
        setCloudStatusMessage('Signed out. Changes are saved locally on this browser.');
      } else {
        await signInWithGoogle();
        setCloudStatusMessage('Signed in with Google. Your edits now sync to Firebase Firestore.');
      }
    } catch (err) {
      setCloudStatusMessage(
        err instanceof Error ? err.message : 'Unable to complete sign-in.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveRoute = (route: BusRoute) => {
    setRoutes((prev) => {
      const exists = prev.some((r) => r.id === route.id);
      return exists
        ? prev.map((r) => (r.id === route.id ? route : r))
        : [...prev, route];
    });
    setLiveStatuses((prev) =>
      prev[route.id]
        ? prev
        : {
            ...prev,
            [route.id]: {
              routeId: route.id,
              status: 'on_time',
              delayMinutes: 0,
              cancelledDeparture: '',
              reason: `${route.name} operating normally.`,
            },
          },
    );
    if (user) {
      saveRouteToCloud(user.uid, route, userIsAdmin)
        .then(() => setCloudStatusMessage(`Saved ${route.name} to Firebase Firestore.`))
        .catch(() => setCloudStatusMessage('Saved locally; verify sign-in to sync to Firebase.'));
    }
  };

  const handleDeleteRoute = (routeId: string) => {
    if (routes.length <= 1) return;
    setRoutes((prev) => prev.filter((r) => r.id !== routeId));
    if (user) {
      deleteRouteFromCloud(user.uid, routeId, userIsAdmin).catch(() => {});
    }
  };

  const handleSaveHoliday = (holiday: HolidayException) => {
    setHolidays((prev) => {
      const exists = prev.some((h) => h.id === holiday.id);
      return exists
        ? prev.map((h) => (h.id === holiday.id ? holiday : h))
        : [...prev, holiday];
    });
    if (user) {
      saveHolidayToCloud(user.uid, holiday, userIsAdmin)
        .then(() => setCloudStatusMessage(`Saved "${holiday.holidayName}" exception to Firebase.`))
        .catch(() => setCloudStatusMessage('Saved locally; verify sign-in to sync to Firebase.'));
    }
  };

  const handleDeleteHoliday = (holidayId: string) => {
    setHolidays((prev) => prev.filter((h) => h.id !== holidayId));
    if (user) {
      deleteHolidayFromCloud(user.uid, holidayId, userIsAdmin).catch(() => {});
    }
  };

  const handleSaveLiveStatus = (status: LiveRouteStatus) => {
    setLiveStatuses((prev) => ({ ...prev, [status.routeId]: status }));
    if (user) {
      saveLiveStatusToCloud(user.uid, status, userIsAdmin).catch(() => {});
    }
  };

  const handleQuickUpdateStatus = (
    routeId: string,
    status: LiveRouteStatus['status'],
    delayMinutes: number,
    reason: string,
  ) => {
    const next: LiveRouteStatus = {
      routeId,
      status,
      delayMinutes,
      cancelledDeparture: '',
      reason,
      updatedAtMs: Date.now(),
    };
    handleSaveLiveStatus(next);
    setDismissedBanner(false);

    if (status === 'delayed' || status === 'cancelled') {
      const route = routes.find((r) => r.id === routeId);
      const alert: ServiceAlert = {
        id: slugifyId(`${route?.code ?? routeId}-${status}`, 'alert'),
        routeId,
        severity: status === 'cancelled' ? 'critical' : 'warning',
        title:
          status === 'cancelled'
            ? `${route?.name ?? routeId} cancelled`
            : `${route?.name ?? routeId} delayed +${delayMinutes} min`,
        message: reason,
        effectiveDate: travelDate,
        active: true,
      };
      setAlerts((prev) => [alert, ...prev]);
      if (user) {
        saveAlertToCloud(user.uid, alert, userIsAdmin).catch(() => {});
      }
      pushNotification(
        alert.title,
        alert.message,
        status === 'cancelled' ? 'error' : 'warning',
      );
    }
  };

  const handleAddAlert = (draft: Omit<ServiceAlert, 'id'>) => {
    const alert: ServiceAlert = {
      id: slugifyId(draft.title, 'alert'),
      ...draft,
    };
    setAlerts((prev) => [alert, ...prev]);
    setDismissedBanner(false);
    if (user) {
      saveAlertToCloud(user.uid, alert, userIsAdmin).catch(() => {});
    }
    pushNotification(
      alert.title,
      alert.message,
      alert.severity === 'critical'
        ? 'error'
        : alert.severity === 'warning'
          ? 'warning'
          : 'info',
    );
  };

  const handleToggleAlertActive = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, active: !a.active } : a)),
    );
    const target = alerts.find((a) => a.id === alertId);
    if (target && user) {
      saveAlertToCloud(
        user.uid,
        { ...target, active: !target.active },
        userIsAdmin,
      ).catch(() => {});
    }
  };

  const handleSaveTrip = (draft: Omit<SavedTrip, 'id'>) => {
    const trip: SavedTrip = {
      id: slugifyId(draft.label, 'trip'),
      ...draft,
    };
    setSavedTrips((prev) => [trip, ...prev]);
    if (user) {
      saveTripToCloud(user.uid, trip).catch(() => {});
    }
  };

  const handleDeleteTrip = (tripId: string) => {
    setSavedTrips((prev) => prev.filter((t) => t.id !== tripId));
    if (user) {
      deleteTripFromCloud(user.uid, tripId).catch(() => {});
    }
  };

  const handleSyncSeedToCloud = async () => {
    if (!user) return;
    try {
      await seedNetworkToCloud(
        user.uid,
        routes,
        holidays,
        liveStatuses,
        alerts,
        userIsAdmin,
      );
      setCloudStatusMessage(
        userIsAdmin
          ? 'Synced routes, holiday exceptions, live statuses, and alerts to the public Firebase database.'
          : 'Synced routes, holiday exceptions, live statuses, and alerts to your Firebase workspace.',
      );
    } catch {
      setCloudStatusMessage('Could not sync right now. Check Firebase permissions or sign-in state.');
    }
  };

  const handleConfirmBooking = (booking: BusBooking) => {
    setBookings((prev) => [booking, ...prev]);
    if (user) {
      saveBookingToCloud(user.uid, booking).catch(() => {});
    }
    pushNotification(
      'Ticket confirmed',
      `PNR ${booking.pnr} booked for ${booking.travelDate} (${booking.seats.join(', ')}).`,
      'success',
    );
  };

  const handleCancelBooking = (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)),
    );
    if (target && user) {
      cancelBookingInCloud(user.uid, target).catch(() => {});
    }
    if (target) {
      pushNotification(
        'Ticket cancelled',
        `PNR ${target.pnr} has been cancelled.`,
        'info',
      );
    }
  };

  const handleResetDefaults = () => {
    setRoutes(SEED_ROUTES);
    setHolidays(SEED_HOLIDAY_EXCEPTIONS);
    setLiveStatuses(SEED_LIVE_STATUSES);
    setAlerts(SEED_ALERTS);
    setSavedTrips(SEED_SAVED_TRIPS);
    setBookings(SEED_BOOKINGS);
    setOrigin('Tirupati Central Bus Stand');
    setDestination('Tirumala Hilltop');
    setTravelDate(DEFAULT_TRAVEL_DATE);
    setPreferredTime('07:50');
    setCloudStatusMessage(
      'Restored default Tirupati buses (Saptagiri Express, Venkata Flyer, Garuda Relief, and Renigunta Cruiser).',
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        userEmail={user?.email ?? null}
        userDisplayName={user?.displayName ?? null}
        onAuthAction={handleAuthAction}
        authBusy={authBusy}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
      />

      {/* Live delay / cancellation notification banner */}
      {topBannerAlert && (
        <div
          role="status"
          className={`border-b ${
            topBannerAlert.severity === 'critical'
              ? 'bg-red-50 border-red-200 text-ink'
              : 'bg-amber-50 border-amber-200 text-ink'
          }`}
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  topBannerAlert.severity === 'critical'
                    ? 'text-danger'
                    : 'text-warning'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">
                <strong className="font-semibold">{topBannerAlert.title}</strong>
                <span className="hidden sm:inline text-muted">
                  {' '}
                  — {topBannerAlert.message}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('alerts')}
                className="font-semibold text-accent hover:underline whitespace-nowrap cursor-pointer"
              >
                View alerts
              </button>
              <button
                type="button"
                onClick={() => setDismissedBanner(true)}
                aria-label="Dismiss service alert banner"
                className="p-1 text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {activeTab === 'planner' && (
          <PlannerView
            routes={routes}
            holidays={holidays}
            liveStatuses={liveStatuses}
            savedTrips={savedTrips}
            bookings={bookings}
            origin={origin}
            destination={destination}
            travelDate={travelDate}
            preferredTime={preferredTime}
            evaluation={evaluation}
            onChangeOrigin={setOrigin}
            onChangeDestination={setDestination}
            onChangeDate={setTravelDate}
            onChangeTime={setPreferredTime}
            onSwapStops={() => {
              const prevOrigin = origin;
              setOrigin(destination);
              setDestination(prevOrigin);
            }}
            onCheck={() => {
              setShowAvailabilityPopup(true);
              const runningCount = dateAvailability.filter(
                (item) => item.runningCount > 0,
              ).length;
              pushNotification(
                evaluation.summaryTitle,
                `${runningCount} of ${dateAvailability.length} buses running on ${evaluation.dayName}, ${travelDate}.`,
                evaluation.status === 'works'
                  ? 'success'
                  : evaluation.status === 'delayed_works'
                    ? 'warning'
                    : 'error',
              );
            }}
            onSaveTrip={handleSaveTrip}
            onDeleteTrip={handleDeleteTrip}
            onLoadTrip={(trip) => {
              setOrigin(trip.origin);
              setDestination(trip.destination);
              setPreferredTime(trip.preferredTime);
            }}
            onOpenTimetables={() => setActiveTab('timetables')}
            onOpenLiveTrack={() => setActiveTab('live')}
            onOpenAlerts={() => setActiveTab('alerts')}
            onOpenBooking={(option) =>
              setBookingDraft({ option, origin, destination })
            }
            onOpenRouteBooking={(option, busOrigin, busDest) =>
              setBookingDraft({ option, origin: busOrigin, destination: busDest })
            }
          />
        )}

        {activeTab === 'bookings' && (
          <BookingsView
            bookings={bookings}
            isSignedIn={Boolean(user)}
            onCancelBooking={handleCancelBooking}
            onOpenPlanner={() => setActiveTab('planner')}
          />
        )}

        {activeTab === 'timetables' && (
          <TimetablesView
            routes={routes}
            holidays={holidays}
            liveStatuses={liveStatuses}
            travelDate={travelDate}
            onChangeDate={setTravelDate}
            onBookDeparture={(option, depOrigin, depDest) =>
              setBookingDraft({ option, origin: depOrigin, destination: depDest })
            }
          />
        )}

        {activeTab === 'live' && (
          <LiveTrackView
            routes={routes}
            liveStatuses={liveStatuses}
            onQuickUpdateStatus={handleQuickUpdateStatus}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertsView
            routes={routes}
            alerts={alerts}
            notificationsEnabled={notificationsEnabled}
            onToggleNotifications={handleToggleNotifications}
            onAddAlert={handleAddAlert}
            onToggleAlertActive={handleToggleAlertActive}
          />
        )}

        {activeTab === 'manage' && (
          <ManageView
            routes={routes}
            holidays={holidays}
            liveStatuses={liveStatuses}
            isSignedIn={Boolean(user)}
            isAdmin={userIsAdmin}
            cloudStatusMessage={cloudStatusMessage}
            onSaveRoute={handleSaveRoute}
            onDeleteRoute={handleDeleteRoute}
            onSaveHoliday={handleSaveHoliday}
            onDeleteHoliday={handleDeleteHoliday}
            onSaveLiveStatus={handleSaveLiveStatus}
            onSyncSeedToCloud={handleSyncSeedToCloud}
            onResetDefaults={handleResetDefaults}
          />
        )}
      </main>

      {showAvailabilityPopup && (
        <AvailabilityModal
          evaluation={evaluation}
          routes={routes}
          availability={dateAvailability}
          notificationsEnabled={notificationsEnabled}
          onToggleNotifications={handleToggleNotifications}
          onClose={() => setShowAvailabilityPopup(false)}
          onBookConnection={(option) => {
            setShowAvailabilityPopup(false);
            setBookingDraft({ option, origin, destination });
          }}
          onBookRoute={(option, busOrigin, busDest) => {
            setShowAvailabilityPopup(false);
            setBookingDraft({ option, origin: busOrigin, destination: busDest });
          }}
        />
      )}

      {bookingDraft && (
        <BookingModal
          option={bookingDraft.option}
          routes={routes}
          origin={bookingDraft.origin}
          destination={bookingDraft.destination}
          travelDate={travelDate}
          defaultPassengerName={user?.displayName ?? ''}
          onClose={() => setBookingDraft(null)}
          onConfirmBooking={handleConfirmBooking}
          onViewBookings={() => setActiveTab('bookings')}
        />
      )}

      <NotificationToast
        notices={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }
      />

      <footer className="border-t border-line bg-surface mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted">
          <span>
            BusChecker Tirupati · Saptagiri Express, Venkata Flyer, Garuda Relief &amp; Renigunta Cruiser
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Delay alerts
            </button>
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Replay intro
            </button>
            <span>Cloud sync via Firebase</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
