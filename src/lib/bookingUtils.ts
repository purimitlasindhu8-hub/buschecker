import { BusRoute, ConnectionOption } from '../types/transit';

export const SEAT_ROWS = [1, 2, 3, 4, 5, 6] as const;
export const SEAT_COLS = ['A', 'B', 'C', 'D'] as const;

export function getAllCoachSeats(): string[] {
  const list: string[] = [];
  for (const r of SEAT_ROWS) {
    for (const c of SEAT_COLS) {
      list.push(`${r}${c}`);
    }
  }
  return list;
}

export function getOccupiedSeats(seedKey: string): Set<string> {
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  const all = getAllCoachSeats();
  const occupied = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const idx = (hash + i * 7 + i * i) % all.length;
    occupied.add(all[idx]);
  }
  return occupied;
}

export function calculateBookingFare(
  option: ConnectionOption,
  routes: BusRoute[],
  seatCount: number,
): { baseFare: number; gst: number; totalFareInr: number } {
  const count = Math.max(1, Math.min(6, Math.trunc(seatCount)));
  let perSeat = 0;
  for (const leg of option.legs) {
    const matched = routes.find((r) => r.id === leg.routeId);
    perSeat += matched?.fareInr ?? 50;
  }
  const baseFare = perSeat * count;
  const gst = Math.round(baseFare * 0.05);
  return {
    baseFare,
    gst,
    totalFareInr: baseFare + gst,
  };
}

export function generatePnr(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `BC-TPT-${digits}`;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
