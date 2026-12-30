import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Ticket, X } from 'lucide-react';
import {
  BusBooking,
  BusRoute,
  ConnectionOption,
} from '../types/transit';
import {
  calculateBookingFare,
  formatInr,
  generatePnr,
  getOccupiedSeats,
  SEAT_COLS,
  SEAT_ROWS,
} from '../lib/bookingUtils';
import { slugifyId } from '../lib/validation';

interface BookingModalProps {
  option: ConnectionOption;
  routes: BusRoute[];
  origin: string;
  destination: string;
  travelDate: string;
  defaultPassengerName: string;
  onClose: () => void;
  onConfirmBooking: (booking: BusBooking) => void;
  onViewBookings: () => void;
}

export function BookingModal({
  option,
  routes,
  origin,
  destination,
  travelDate,
  defaultPassengerName,
  onClose,
  onConfirmBooking,
  onViewBookings,
}: BookingModalProps) {
  const firstLeg = option.legs[0];
  const busNames = option.legs.map((l) => l.routeName).join(' → ');
  const occupiedSeats = useMemo(
    () => getOccupiedSeats(`${option.id}:${travelDate}`),
    [option.id, travelDate],
  );

  const [selectedSeats, setSelectedSeats] = useState<string[]>(() => {
    const firstAvailable = ['1A', '1B', '2A', '2B', '3A'].find(
      (s) => !occupiedSeats.has(s),
    );
    return firstAvailable ? [firstAvailable] : [];
  });
  const [passengerName, setPassengerName] = useState(defaultPassengerName || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<BusBooking | null>(null);

  const fare = useMemo(
    () => calculateBookingFare(option, routes, Math.max(1, selectedSeats.length)),
    [option, routes, selectedSeats.length],
  );

  const toggleSeat = (seat: string) => {
    if (occupiedSeats.has(seat)) return;
    setFormError(null);
    setSelectedSeats((prev) => {
      if (prev.includes(seat)) return prev.filter((s) => s !== seat);
      if (prev.length >= 6) {
        setFormError('You can book up to 6 seats per ticket.');
        return prev;
      }
      return [...prev, seat].sort();
    });
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = passengerName.trim();
    if (cleanedName.length < 2) {
      setFormError('Enter the passenger full name (at least 2 characters).');
      return;
    }
    if (selectedSeats.length === 0) {
      setFormError('Select at least one available seat.');
      return;
    }
    const pnr = generatePnr();
    const booking: BusBooking = {
      id: slugifyId(pnr, 'booking'),
      pnr,
      passengerName: cleanedName.slice(0, 80),
      origin,
      destination,
      travelDate,
      departureTime: firstLeg.effectiveDeparture,
      busNames,
      seats: [...selectedSeats].sort(),
      totalFareInr: fare.totalFareInr,
      status: 'confirmed',
    };
    onConfirmBooking(booking);
    setConfirmed(booking);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="bg-surface border border-line rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden animate-modal-pop my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Ticket className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="booking-modal-title"
                className="font-display text-lg font-bold text-ink truncate"
              >
                {confirmed ? 'Ticket Confirmed' : 'Book Bus Ticket'}
              </h2>
              <p className="text-xs text-muted truncate">
                {busNames} · {travelDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-subtle cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {confirmed ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <CheckCircle2 className="w-6 h-6 text-nominal shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-nominal">
                  Your seat{confirmed.seats.length > 1 ? 's are' : ' is'} booked
                </div>
                <p className="text-xs text-ink/85">
                  Show PNR <strong className="font-mono">{confirmed.pnr}</strong> to the conductor when boarding {confirmed.busNames}.
                </p>
              </div>
            </div>

            <div className="border border-line rounded-xl p-5 bg-subtle/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                <div>
                  <div className="text-xs text-muted">PNR Number</div>
                  <div className="font-mono text-lg font-bold text-ink tabular-nums">
                    {confirmed.pnr}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted">Total paid</div>
                  <div className="font-mono text-lg font-bold text-accent tabular-nums">
                    {formatInr(confirmed.totalFareInr)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-muted">Passenger</div>
                  <div className="font-semibold text-ink">{confirmed.passengerName}</div>
                </div>
                <div>
                  <div className="text-xs text-muted">Seats</div>
                  <div className="font-mono font-semibold text-ink">
                    {confirmed.seats.join(', ')}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-xs text-muted">Journey</div>
                  <div className="font-semibold text-ink flex flex-wrap items-center gap-1.5">
                    <span>{confirmed.origin}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                    <span>{confirmed.destination}</span>
                  </div>
                  <div className="text-xs text-muted font-mono tabular-nums mt-0.5">
                    {confirmed.travelDate} · Departs {confirmed.departureTime} · {confirmed.busNames}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 text-sm font-medium rounded-lg border border-line text-ink hover:bg-subtle cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewBookings();
                }}
                className="h-10 px-4 text-sm font-semibold rounded-lg bg-accent text-white hover:bg-accent-hover cursor-pointer"
              >
                View My Bookings
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="p-6 space-y-5">
            {/* Journey summary strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-subtle/60 border border-line rounded-xl text-xs">
              <div className="flex flex-wrap items-center gap-1.5 font-semibold text-ink">
                <span>{origin}</span>
                <ArrowRight className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                <span>{destination}</span>
              </div>
              <div className="font-mono tabular-nums text-muted">
                Dep {firstLeg.effectiveDeparture} · {option.totalMinutes} min
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-danger bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Seat Map */}
              <div className="md:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Select AC coach seats (max 6)
                  </span>
                  <div className="flex items-center gap-3 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs border border-line bg-surface" />
                      Open
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-accent" />
                      Selected
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-200" />
                      Booked
                    </span>
                  </div>
                </div>

                <div className="border border-line rounded-xl p-4 bg-[#f8fafc] space-y-2.5">
                  <div className="flex justify-end pb-2 border-b border-dashed border-line">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-faint">
                      Driver cabin →
                    </span>
                  </div>

                  <div className="space-y-2">
                    {SEAT_ROWS.map((row) => (
                      <div key={row} className="grid grid-cols-5 gap-2 items-center">
                        {SEAT_COLS.slice(0, 2).map((col) => {
                          const seat = `${row}${col}`;
                          const isOcc = occupiedSeats.has(seat);
                          const isSel = selectedSeats.includes(seat);
                          return (
                            <button
                              key={seat}
                              type="button"
                              disabled={isOcc}
                              onClick={() => toggleSeat(seat)}
                              aria-label={`Seat ${seat} ${isOcc ? 'already booked' : isSel ? 'selected' : 'available'}`}
                              aria-pressed={isSel}
                              className={`h-9 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                                isOcc
                                  ? 'bg-slate-200 border-slate-200 text-slate-400 cursor-not-allowed'
                                  : isSel
                                    ? 'bg-accent border-accent text-white cursor-pointer'
                                    : 'bg-surface border-line text-ink hover:border-accent cursor-pointer'
                              }`}
                            >
                              {seat}
                            </button>
                          );
                        })}

                        <div className="text-center text-[10px] font-mono text-faint">
                          {row}
                        </div>

                        {SEAT_COLS.slice(2).map((col) => {
                          const seat = `${row}${col}`;
                          const isOcc = occupiedSeats.has(seat);
                          const isSel = selectedSeats.includes(seat);
                          return (
                            <button
                              key={seat}
                              type="button"
                              disabled={isOcc}
                              onClick={() => toggleSeat(seat)}
                              aria-label={`Seat ${seat} ${isOcc ? 'already booked' : isSel ? 'selected' : 'available'}`}
                              aria-pressed={isSel}
                              className={`h-9 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                                isOcc
                                  ? 'bg-slate-200 border-slate-200 text-slate-400 cursor-not-allowed'
                                  : isSel
                                    ? 'bg-accent border-accent text-white cursor-pointer'
                                    : 'bg-surface border-line text-ink hover:border-accent cursor-pointer'
                              }`}
                            >
                              {seat}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Passenger & Fare breakdown */}
              <div className="md:col-span-5 space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="booking-passenger-name"
                    className="block text-xs font-semibold text-ink"
                  >
                    Passenger full name
                  </label>
                  <input
                    id="booking-passenger-name"
                    type="text"
                    value={passengerName}
                    onChange={(e) => {
                      setPassengerName(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="e.g. Priya Menon"
                    maxLength={80}
                    className="w-full h-11 px-3 bg-surface border border-line rounded-lg text-sm text-ink focus:border-accent"
                  />
                </div>

                <div className="border border-line rounded-xl p-4 bg-subtle/40 space-y-2.5 text-xs">
                  <div className="flex justify-between text-muted">
                    <span>Selected seats</span>
                    <span className="font-mono font-semibold text-ink">
                      {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>
                      Base fare ({Math.max(1, selectedSeats.length)} ×{' '}
                      {option.legs.length} {option.legs.length === 1 ? 'bus' : 'buses'})
                    </span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatInr(fare.baseFare)}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>GST (5%)</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatInr(fare.gst)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-line text-sm font-bold text-ink">
                    <span>Total payable</span>
                    <span className="font-mono tabular-nums text-accent">
                      {formatInr(selectedSeats.length > 0 ? fare.totalFareInr : 0)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 px-4 bg-accent text-white text-sm font-semibold rounded-lg hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  Confirm Booking · {formatInr(selectedSeats.length > 0 ? fare.totalFareInr : 0)}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
