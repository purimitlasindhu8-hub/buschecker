import { ArrowRight, CheckCircle2, Ticket, XCircle } from 'lucide-react';
import { BusBooking } from '../types/transit';
import { formatInr } from '../lib/bookingUtils';

interface BookingsViewProps {
  bookings: BusBooking[];
  isSignedIn: boolean;
  onCancelBooking: (bookingId: string) => void;
  onOpenPlanner: () => void;
}

export function BookingsView({
  bookings,
  isSignedIn,
  onCancelBooking,
  onOpenPlanner,
}: BookingsViewProps) {
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            My Bus Bookings
          </h1>
          <p className="text-sm text-muted">
            {confirmedCount} confirmed {confirmedCount === 1 ? 'e-ticket' : 'e-tickets'}.
            {isSignedIn
              ? ' Bookings sync automatically to your Firebase account.'
              : ' Stored locally on this browser — sign in to sync across devices.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPlanner}
          className="h-10 px-4 bg-accent text-white text-sm font-semibold rounded-lg hover:bg-accent-hover transition-colors cursor-pointer whitespace-nowrap"
        >
          Book another bus
        </button>
      </div>

      {bookings.length === 0 ? (
        <section className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <Ticket className="w-8 h-8 text-faint mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">No tickets booked yet</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Verify a working connection in the Planner and select seats on Saptagiri Express, Venkata Flyer, Garuda Relief, or Renigunta Cruiser.
          </p>
          <button
            type="button"
            onClick={onOpenPlanner}
            className="mt-2 h-10 px-4 bg-accent text-white text-sm font-semibold rounded-lg hover:bg-accent-hover cursor-pointer"
          >
            Go to Journey Planner
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {bookings.map((booking) => {
            const isCancelled = booking.status === 'cancelled';
            return (
              <article
                key={booking.id}
                data-testid={`booking-card-${booking.pnr}`}
                className={`bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
                  isCancelled ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-mono font-bold text-ink tabular-nums">
                      PNR {booking.pnr}
                    </span>
                    <span aria-hidden="true" className="text-faint">·</span>
                    <span className="font-mono tabular-nums text-muted">
                      {booking.travelDate}
                    </span>
                    <span aria-hidden="true" className="text-faint">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isCancelled ? 'text-danger' : 'text-nominal'
                      }`}
                    >
                      {isCancelled ? (
                        <>
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancelled
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Confirmed
                        </>
                      )}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
                      <span>{booking.origin}</span>
                      <ArrowRight className="w-4 h-4 text-faint shrink-0" aria-hidden="true" />
                      <span>{booking.destination}</span>
                    </div>
                    <p className="text-sm text-muted">
                      {booking.busNames} · Departs{' '}
                      <span className="font-mono tabular-nums text-ink font-medium">
                        {booking.departureTime}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      Passenger: <strong className="text-ink font-medium">{booking.passengerName}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Seat{booking.seats.length > 1 ? 's' : ''}:{' '}
                      <strong className="font-mono text-ink font-semibold">
                        {booking.seats.join(', ')}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-line shrink-0">
                  <div className="text-left lg:text-right">
                    <div className="text-[11px] text-muted">Total fare (incl. GST)</div>
                    <div className="font-mono text-xl font-bold text-ink tabular-nums">
                      {formatInr(booking.totalFareInr)}
                    </div>
                  </div>
                  {!isCancelled && (
                    <button
                      type="button"
                      onClick={() => onCancelBooking(booking.id)}
                      className="h-9 px-3.5 text-xs font-medium rounded-lg border border-red-200 text-danger bg-red-50/50 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Cancel ticket
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
