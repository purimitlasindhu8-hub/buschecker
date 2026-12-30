import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bus, Clock, MapPin, Pause, Play, RotateCcw } from 'lucide-react';
import {
  BusRoute,
  LiveRouteStatus,
} from '../types/transit';
import {
  computeLiveBusPositions,
  formatMinutesToTime,
} from '../lib/transitEngine';

interface LiveTrackViewProps {
  routes: BusRoute[];
  liveStatuses: Record<string, LiveRouteStatus>;
  onQuickUpdateStatus: (
    routeId: string,
    status: LiveRouteStatus['status'],
    delayMinutes: number,
    reason: string,
  ) => void;
}

interface StopCoord {
  x: number;
  y: number;
  labelLines: string[];
  labelY: number;
  labelX?: number;
  anchor?: 'start' | 'middle' | 'end';
}

const STOP_LAYOUT: Record<string, StopCoord> = {
  // Saptagiri Express (West corridor -> Kapila Theertham hub)
  'Tirupati Central Bus Stand': {
    x: 82,
    y: 198,
    labelLines: ['Tirupati Central', 'Bus Stand'],
    labelY: 27,
  },
  'Tirupati Railway Station': {
    x: 176,
    y: 198,
    labelLines: ['Tirupati Railway', 'Station'],
    labelY: -33,
  },
  'Leela Mahal Circle': {
    x: 270,
    y: 198,
    labelLines: ['Leela Mahal', 'Circle'],
    labelY: 27,
  },
  'SV University Gate': {
    x: 364,
    y: 198,
    labelLines: ['SV University', 'Gate'],
    labelY: -33,
  },
  'Alipiri Toll Gate': {
    x: 458,
    y: 198,
    labelLines: ['Alipiri Toll', 'Gate'],
    labelY: 27,
  },

  // Central Interchange Hub
  'Kapila Theertham': {
    x: 548,
    y: 222,
    labelLines: ['Kapila Theertham'],
    labelY: 31,
  },

  // Venkata Flyer (Upper ghat corridor -> Tirumala Hilltop)
  'Alipiri Footpath': {
    x: 642,
    y: 158,
    labelLines: ['Alipiri', 'Footpath'],
    labelY: -27,
  },
  '7th Mile Bend': {
    x: 734,
    y: 120,
    labelLines: ['7th Mile Bend'],
    labelY: -23,
  },
  'Ghat Road Viewpoint': {
    x: 826,
    y: 120,
    labelLines: ['Ghat Road', 'Viewpoint'],
    labelY: 28,
  },
  'GNC Toll Plaza': {
    x: 918,
    y: 158,
    labelLines: ['GNC Toll', 'Plaza'],
    labelY: -27,
  },

  // Terminal
  'Tirumala Hilltop': {
    x: 996,
    y: 222,
    labelLines: ['Tirumala', 'Hilltop'],
    labelY: 27,
  },

  // Garuda Relief (Lower backup corridor -> Tirumala Hilltop)
  'Chandragiri Road': {
    x: 656,
    y: 294,
    labelLines: ['Chandragiri', 'Road'],
    labelY: 25,
  },
  'Srivari Mettu Link': {
    x: 774,
    y: 326,
    labelLines: ['Srivari Mettu Link'],
    labelY: 26,
  },
  'Balaji Nagar Gate': {
    x: 892,
    y: 294,
    labelLines: ['Balaji Nagar', 'Gate'],
    labelY: 25,
  },

  // Renigunta Cruiser (Airport & Rail feeder -> Kapila Theertham)
  'Tirupati Airport': {
    x: 98,
    y: 66,
    labelLines: ['Tirupati Airport'],
    labelY: -16,
  },
  Gajulamandiyam: {
    x: 214,
    y: 66,
    labelLines: ['Gajulamandiyam'],
    labelY: -16,
  },
  'Renigunta Junction': {
    x: 330,
    y: 66,
    labelLines: ['Renigunta Junction'],
    labelY: -16,
  },
  'Padmavathi Nagar': {
    x: 432,
    y: 96,
    labelLines: ['Padmavathi', 'Nagar'],
    labelY: -27,
  },
  'Tiruchanur Temple': {
    x: 522,
    y: 138,
    labelLines: ['Tiruchanur', 'Temple'],
    labelX: 16,
    labelY: -4,
    anchor: 'start',
  },
};

function getStopLayout(
  stopName: string,
  routeIdx: number,
  stopIdx: number,
  totalStops: number,
): StopCoord {
  const preset = STOP_LAYOUT[stopName];
  if (preset) return preset;
  const x = 110 + (stopIdx / Math.max(1, totalStops - 1)) * 840;
  const y = 356 + (routeIdx % 2) * 26;
  return {
    x,
    y,
    labelLines: [stopName],
    labelY: -14,
  };
}

function getSegmentAngle(fromX: number, fromY: number, toX: number, toY: number): number {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (dx === 0 && dy === 0) return 0;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

export function LiveTrackView({
  routes,
  liveStatuses,
  onQuickUpdateStatus,
}: LiveTrackViewProps) {
  // Default simulation clock at 08:05 AM peak rush so Tirupati buses are visibly moving
  const [simMinutes, setSimMinutes] = useState(8 * 60 + 5);
  const [playing, setPlaying] = useState(true);
  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    routes[0]?.id ?? 'route-saptagiri',
  );

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setSimMinutes((prev) => (prev + 0.18 >= 20 * 60 ? 6 * 60 + 30 : prev + 0.18));
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing]);

  // Keep selected route valid if routes list changes
  useEffect(() => {
    if (!routes.some((r) => r.id === selectedRouteId) && routes[0]) {
      setSelectedRouteId(routes[0].id);
    }
  }, [routes, selectedRouteId]);

  const busPositions = useMemo(
    () => computeLiveBusPositions(routes, liveStatuses, simMinutes),
    [routes, liveStatuses, simMinutes],
  );

  const routeShapes = useMemo(() => {
    return routes.map((route, rIdx) => {
      const pts = route.stops.map((stop, sIdx) => ({
        ...stop,
        ...getStopLayout(stop.name, rIdx, sIdx, route.stops.length),
      }));
      const d = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
        .join(' ');
      return { route, pts, d };
    });
  }, [routes]);

  const markerData = useMemo(() => {
    return busPositions.map((pos) => {
      const shape = routeShapes.find((s) => s.route.id === pos.routeId);
      if (!shape || shape.pts.length < 2) {
        return { pos, x: 548, y: 222, angleDeg: 0, tagOffsetX: 0, tagOffsetY: -30 };
      }
      const fromPt =
        shape.pts.find((p) => p.name === pos.fromStop) ?? shape.pts[0];
      const toPt =
        shape.pts.find((p) => p.name === pos.toStop) ??
        shape.pts[shape.pts.length - 1];
      const x = fromPt.x + (toPt.x - fromPt.x) * pos.segmentProgress;
      const y = fromPt.y + (toPt.y - fromPt.y) * pos.segmentProgress;
      const angleDeg = getSegmentAngle(fromPt.x, fromPt.y, toPt.x, toPt.y);

      // Keep the upright floating name tag clearly off nearby stop labels
      const nearPt = pos.segmentProgress < 0.5 ? fromPt : toPt;
      const nearLabelAbove = nearPt.labelY < 0 && !nearPt.labelX;
      const isReniguntaDiagonal =
        pos.routeId === 'route-renigunta' && x > 400;
      const tagOffsetX = isReniguntaDiagonal ? -64 : 0;
      const tagOffsetY = isReniguntaDiagonal
        ? 4
        : pos.routeId === 'route-garuda'
          ? -31
          : nearLabelAbove
            ? 32
            : -31;

      return { pos, x, y, angleDeg, tagOffsetX, tagOffsetY };
    });
  }, [busPositions, routeShapes]);

  const totalUniqueStops = useMemo(() => {
    const names = new Set<string>();
    routes.forEach((r) => r.stops.forEach((s) => names.add(s.name)));
    return names.size;
  }, [routes]);

  const selectedRoute =
    routes.find((r) => r.id === selectedRouteId) ?? routes[0];
  const selectedBus = busPositions.find((b) => b.routeId === selectedRoute?.id);
  const selectedLive = selectedRoute ? liveStatuses[selectedRoute.id] : undefined;

  const selectedProgress = useMemo(() => {
    if (!selectedRoute || !selectedBus) return null;
    const fromIdx = selectedRoute.stops.findIndex(
      (s) => s.name === selectedBus.fromStop,
    );
    const toIdx = selectedRoute.stops.findIndex(
      (s) => s.name === selectedBus.toStop,
    );
    const safeFrom = fromIdx >= 0 ? fromIdx : 0;
    const safeTo = toIdx >= 0 ? toIdx : Math.min(safeFrom + 1, selectedRoute.stops.length - 1);
    const maxIdx = Math.max(1, selectedRoute.stops.length - 1);
    const fraction =
      (safeFrom + (safeTo - safeFrom) * selectedBus.segmentProgress) / maxIdx;
    return {
      safeFrom,
      safeTo,
      percent: Math.min(98, Math.max(2, fraction * 100)),
    };
  }, [selectedRoute, selectedBus]);

  const mapHeight = routes.length > 4 ? 410 : 376;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Live Bus Tracking
          </h1>
          <p className="text-sm text-muted">
            Watch every bus move live across {totalUniqueStops} Tirupati &amp; Tirumala stops. Click any coach to highlight its route and step-by-step progress.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-semibold tabular-nums text-ink bg-surface border border-line rounded-lg px-3 h-10 inline-flex items-center">
            {formatMinutesToTime(simMinutes)}
          </span>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause live map simulation' : 'Resume live map simulation'}
            className="h-10 px-3 bg-surface border border-line rounded-lg text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Resume
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSimMinutes(8 * 60 + 5)}
            aria-label="Reset clock to 08:05 morning rush"
            className="h-10 px-3 bg-surface border border-line rounded-lg text-xs font-medium text-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            08:05
          </button>
        </div>
      </div>

      {/* Schematic Live Network Map */}
      <section className="bg-surface border border-line rounded-xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {routes.map((r) => {
              const active = r.id === selectedRouteId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRouteId(r.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-subtle border-ink/25 text-ink'
                      : 'bg-surface border-transparent text-muted hover:text-ink hover:bg-subtle/60'
                  }`}
                >
                  <span
                    className="inline-block w-3 h-1.5 rounded-xs shrink-0"
                    style={{ backgroundColor: r.color }}
                  />
                  {r.name}
                  {r.isBackup ? ' (Backup)' : ''}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Scrub time:</span>
            <input
              type="range"
              min={6 * 60 + 30}
              max={19 * 60}
              step={1}
              value={Math.round(simMinutes)}
              onChange={(e) => setSimMinutes(Number(e.target.value))}
              aria-label="Simulate time of day"
              className="w-28 accent-accent"
            />
          </div>
        </div>

        <div className="p-2.5 sm:p-4 bg-[#f7f3ed] overflow-x-auto">
          <svg
            viewBox={`0 0 1080 ${mapHeight}`}
            className="w-full min-w-[780px] h-auto block"
            role="img"
            aria-label={`Schematic live Tirupati and Tirumala transit network map showing ${routes.length} routes, ${totalUniqueStops} stops, Kapila Theertham interchange, and animated directional bus icons`}
          >
            <defs>
              <linearGradient id="tc-headlight-beam" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#fef3c7" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="tc-headlight-amber" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#fdba74" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#ffedd5" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="tc-bus-trail" x1="100%" y1="50%" x2="0%" y2="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Subtle coordinate grid */}
            {[82, 214, 364, 548, 734, 892, 996].map((gx) => (
              <line
                key={`gx-${gx}`}
                x1={gx}
                y1={20}
                x2={gx}
                y2={mapHeight - 16}
                stroke="#e3dad0"
                strokeWidth="1"
                strokeDasharray="3 6"
              />
            ))}

            {/* Animated ripple ring at Kapila Theertham interchange hub */}
            <circle
              cx={548}
              cy={222}
              r={13}
              fill="none"
              stroke="#9a3412"
              strokeWidth={2}
              className="animate-hub-ring"
            />

            {/* Route base corridors */}
            {routeShapes.map(({ route, d }) => {
              const live = liveStatuses[route.id];
              const cancelled = live?.status === 'cancelled' && !live.cancelledDeparture;
              const isSelected = route.id === selectedRouteId;
              const strokeW = route.isBackup
                ? isSelected ? 6.5 : 4.5
                : isSelected ? 8.5 : 6;
              return (
                <g
                  key={`line-${route.id}`}
                  opacity={cancelled ? 0.36 : isSelected ? 1 : 0.45}
                  style={{ transition: 'opacity 250ms ease' }}
                >
                  {/* Soft halo under selected route */}
                  {isSelected && !cancelled && (
                    <path
                      d={d}
                      fill="none"
                      stroke={route.color}
                      strokeWidth={strokeW + 8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.14}
                    />
                  )}
                  <path
                    d={d}
                    fill="none"
                    stroke={cancelled ? '#94a3b8' : route.color}
                    strokeWidth={strokeW}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={route.isBackup ? '9 7' : cancelled ? '4 6' : undefined}
                  />
                  {!cancelled && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2 : 1.5}
                      strokeDasharray="7 12"
                      className="animate-road-dash"
                      opacity={isSelected ? 0.85 : 0.48}
                    />
                  )}
                </g>
              );
            })}

            {/* Stop markers & non-overlapping labels */}
            {routeShapes.map(({ route, pts }) => {
              const isSelectedRoute = route.id === selectedRouteId;
              return pts.map((pt, sIdx) => {
                const isHub = pt.name === 'Kapila Theertham';
                const isTerminal = pt.name === 'Tirumala Hilltop';
                const isSecondaryOverlap =
                  (isHub && route.id !== 'route-saptagiri') ||
                  (isTerminal && route.id !== 'route-venkata');
                const labelDim = !isHub && !isTerminal && !isSelectedRoute;
                return (
                  <g
                    key={`stop-${route.id}-${sIdx}`}
                    opacity={isSecondaryOverlap ? 0 : labelDim ? 0.68 : 1}
                    style={{ transition: 'opacity 250ms ease' }}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHub ? 10 : isTerminal ? 8 : isSelectedRoute ? 6.5 : 5.5}
                      fill="#ffffff"
                      stroke={isHub ? '#1c1917' : route.color}
                      strokeWidth={isHub ? 3.5 : isSelectedRoute ? 2.8 : 2.2}
                    />
                    {!isSecondaryOverlap && (
                      <>
                        <text
                          x={pt.x + (pt.labelX ?? 0)}
                          y={pt.y + pt.labelY}
                          textAnchor={pt.anchor ?? 'middle'}
                          fontSize={isHub ? '12.5' : isTerminal ? '11.5' : '10.4'}
                          fontWeight={isHub || isTerminal ? '700' : isSelectedRoute ? '600' : '500'}
                          fill="#1c1917"
                          stroke="#f7f3ed"
                          strokeWidth="4.2"
                          style={{
                            fontFamily: 'DM Sans, sans-serif',
                            paintOrder: 'stroke',
                          }}
                        >
                          {pt.labelLines.map((line, lIdx) => (
                            <tspan
                              key={`${pt.name}-l-${lIdx}`}
                              x={pt.x + (pt.labelX ?? 0)}
                              dy={lIdx === 0 ? 0 : 12.5}
                            >
                              {line}
                            </tspan>
                          ))}
                        </text>
                        {isHub && (
                          <text
                            x={pt.x}
                            y={pt.y + 46}
                            textAnchor="middle"
                            fontSize="9.8"
                            fill="#57534e"
                            stroke="#f7f3ed"
                            strokeWidth="3.5"
                            style={{
                              fontFamily: 'DM Sans, sans-serif',
                              paintOrder: 'stroke',
                            }}
                          >
                            Interchange Hub
                          </text>
                        )}
                      </>
                    )}
                  </g>
                );
              });
            })}

            {/* Animated directional mini-bus coach markers */}
            {markerData.map(({ pos, x, y, angleDeg, tagOffsetX, tagOffsetY }) => {
              const isSelected = pos.routeId === selectedRouteId;
              const isDelayed = pos.status === 'delayed';
              const bodyColor = isDelayed ? '#b45309' : pos.routeColor;
              const badgeText = `${pos.routeCode} · ${pos.etaNextStopMinutes}m`;
              const tagW = Math.max(70, Math.round(badgeText.length * 5.6 + 22));
              const tagHalfW = tagW / 2;
              const etaUnit = pos.etaNextStopMinutes === 1 ? 'minute' : 'minutes';

              return (
                <g
                  key={pos.vehicleId}
                  transform={`translate(${x}, ${y})`}
                  style={{ transition: 'transform 0.85s linear' }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Follow ${pos.routeName}, heading from ${pos.fromStop} to ${pos.toStop}, ETA ${pos.etaNextStopMinutes} ${etaUnit}`}
                  onClick={() => setSelectedRouteId(pos.routeId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedRouteId(pos.routeId);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Live radar pulse ring */}
                  <circle
                    cx={0}
                    cy={0}
                    r={isSelected ? 19 : 15}
                    fill="none"
                    stroke={bodyColor}
                    strokeWidth={isSelected ? 2.4 : 1.8}
                    className="animate-live-pulse"
                  />

                  {/* Subtle selection ring */}
                  {isSelected && (
                    <circle
                      cx={0}
                      cy={0}
                      r={22}
                      fill={bodyColor}
                      opacity={0.11}
                    />
                  )}

                  {/* Rotated directional coach icon */}
                  <g transform={`rotate(${angleDeg})`}>
                    {/* Motion streak trail behind the bus */}
                    <polygon
                      points="-16,-5 -44,-2 -44,2 -16,5"
                      fill="url(#tc-bus-trail)"
                      opacity={isSelected ? 0.9 : 0.65}
                    />

                    {/* Forward headlight beam showing exact travel direction */}
                    <polygon
                      points="17,-4.5 52,-15 52,15 17,4.5"
                      fill={isDelayed ? 'url(#tc-headlight-amber)' : 'url(#tc-headlight-beam)'}
                      className="animate-beam-shimmer"
                    />

                    <g className="animate-bus-bob">
                      {/* Bus shadow */}
                      <rect
                        x={-17}
                        y={-9}
                        width={35}
                        height={20}
                        rx={5}
                        fill="#1c1917"
                        opacity={0.16}
                      />
                      {/* Roof / coach body */}
                      <rect
                        x={-18}
                        y={-10}
                        width={36}
                        height={19}
                        rx={4.5}
                        fill={bodyColor}
                        stroke="#ffffff"
                        strokeWidth={1.8}
                      />
                      {/* Gold stripe */}
                      <rect
                        x={-15.5}
                        y={2.5}
                        width={31}
                        height={2.1}
                        rx={1}
                        fill="#fde68a"
                        opacity={0.95}
                      />
                      {/* Passenger side windows */}
                      <rect x={-13.5} y={-7.5} width={6.2} height={7} rx={1.2} fill="#e0f2fe" opacity={0.92} />
                      <rect x={-5.8} y={-7.5} width={6.2} height={7} rx={1.2} fill="#e0f2fe" opacity={0.92} />
                      <rect x={1.9} y={-7.5} width={6.2} height={7} rx={1.2} fill="#e0f2fe" opacity={0.92} />
                      {/* Front windshield */}
                      <rect x={10} y={-7.5} width={5.8} height={8.5} rx={1.3} fill="#fef9c3" opacity={0.96} />
                      {/* Roof AC pod */}
                      <rect x={-4.5} y={-11.8} width={9} height={2.5} rx={1.1} fill="#ffffff" opacity={0.92} />
                      {/* Headlights */}
                      <circle cx={17.5} cy={-5.2} r={1.5} fill="#fef08a" />
                      <circle cx={17.5} cy={3.5} r={1.5} fill="#fef08a" />
                      {/* Tail-lights */}
                      <circle cx={-17.5} cy={-5.2} r={1.3} fill="#fda4af" />
                      <circle cx={-17.5} cy={3.5} r={1.3} fill="#fda4af" />
                      {/* Two small spinning wheels */}
                      <g transform="translate(-9.5, 9)">
                        <g className="animate-wheel-spin">
                          <circle cx={0} cy={0} r={3.1} fill="#1c1917" stroke="#f5f5f4" strokeWidth={0.8} />
                          <line x1={-2} y1={0} x2={2} y2={0} stroke="#d6d3d1" strokeWidth={0.7} />
                        </g>
                      </g>
                      <g transform="translate(9.5, 9)">
                        <g className="animate-wheel-spin">
                          <circle cx={0} cy={0} r={3.1} fill="#1c1917" stroke="#f5f5f4" strokeWidth={0.8} />
                          <line x1={-2} y1={0} x2={2} y2={0} stroke="#d6d3d1" strokeWidth={0.7} />
                        </g>
                      </g>
                    </g>
                  </g>

                  {/* Upright tightly fitted name & ETA tag */}
                  <g transform={`translate(${tagOffsetX}, ${tagOffsetY})`}>
                    <rect
                      x={-tagHalfW}
                      y={-10.5}
                      width={tagW}
                      height={20}
                      rx={5}
                      fill={isSelected ? bodyColor : '#ffffff'}
                      stroke={bodyColor}
                      strokeWidth={isSelected ? 1.4 : 1.2}
                    />
                    <circle
                      cx={-tagHalfW + 9}
                      cy={-0.5}
                      r={2.9}
                      fill={isSelected ? '#fde68a' : bodyColor}
                    />
                    <text
                      x={4}
                      y={3}
                      textAnchor="middle"
                      fontSize="9.8"
                      fontWeight="700"
                      fill={isSelected ? '#ffffff' : '#1c1917'}
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    >
                      {badgeText}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Plain-English map legend */}
        <div className="px-5 py-2.5 border-t border-line bg-surface flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-nominal inline-block" />
              Headlight shows direction
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-warning inline-block" />
              Delayed (amber pulse)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
              Cancelled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full border-2 border-ink bg-surface inline-block" />
              Interchange hub
            </span>
          </div>
          <span className="text-faint">Click any bus icon to follow its stops</span>
        </div>

        {/* Selected Bus Live Journey Strip */}
        {selectedRoute && (
          <div className="px-5 py-3 border-t border-line bg-[#fbf9f6] space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0 mt-1 sm:mt-0"
                  style={{
                    backgroundColor:
                      selectedBus?.status === 'delayed'
                        ? '#b45309'
                        : selectedLive?.status === 'cancelled'
                          ? '#94a3b8'
                          : selectedRoute.color,
                  }}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-ink">
                    {selectedRoute.name}{' '}
                    <span className="font-normal text-muted">
                      ({selectedRoute.stops.length} stops)
                    </span>
                  </div>
                  {selectedBus ? (
                    <p className="text-xs text-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                      <span>Heading from</span>
                      <strong className="font-medium text-ink">{selectedBus.fromStop}</strong>
                      <ArrowRight className="w-3 h-3 inline shrink-0" aria-hidden="true" />
                      <strong className="font-medium text-ink">{selectedBus.toStop}</strong>
                      <span>· Arrives in</span>
                      <strong className="font-mono tabular-nums text-ink">
                        {selectedBus.etaNextStopMinutes} min
                      </strong>
                      {selectedBus.status === 'delayed' && (
                        <span className="text-warning font-medium">
                          (+{selectedBus.delayMinutes}m delay)
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-xs text-danger mt-0.5">
                      This route is currently cancelled. Select another active bus on the map or restore it below.
                    </p>
                  )}
                </div>
              </div>

              {selectedBus && (
                <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-muted shrink-0">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{selectedBus.passengersLabel}</span>
                </div>
              )}
            </div>

            {/* Horizontal animated stop-by-stop progress timeline */}
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[600px] pt-6 px-4">
                <div className="relative">
                  {/* Track background */}
                  <div className="h-1.5 w-full rounded-full bg-line" />

                  {/* Completed track fill */}
                  {selectedProgress && (
                    <div
                      className="h-1.5 rounded-full absolute top-0 left-0 transition-all duration-700 ease-linear"
                      style={{
                        width: `${selectedProgress.percent}%`,
                        backgroundColor:
                          selectedBus?.status === 'delayed'
                            ? '#b45309'
                            : selectedRoute.color,
                      }}
                    />
                  )}

                  {/* Moving mini-bus indicator on the progress bar */}
                  {selectedProgress && selectedBus && (
                    <div
                      className="absolute -top-6 -translate-x-1/2 transition-all duration-700 ease-linear flex flex-col items-center pointer-events-none"
                      style={{ left: `${selectedProgress.percent}%` }}
                    >
                      <span
                        className="w-6 h-6 rounded-full text-white flex items-center justify-center shadow-sm border-2 border-white"
                        style={{
                          backgroundColor:
                            selectedBus.status === 'delayed'
                              ? '#b45309'
                              : selectedRoute.color,
                        }}
                      >
                        <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  )}

                  {/* Stops along the track */}
                  <div
                    className="grid gap-1 mt-2"
                    style={{
                      gridTemplateColumns: `repeat(${selectedRoute.stops.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {selectedRoute.stops.map((stop, idx) => {
                      const passed = selectedProgress ? idx <= selectedProgress.safeFrom : false;
                      const isNext = selectedProgress ? idx === selectedProgress.safeTo : false;
                      const color =
                        selectedBus?.status === 'delayed'
                          ? '#b45309'
                          : selectedRoute.color;
                      const alignClass =
                        idx === 0
                          ? 'items-start text-left'
                          : idx === selectedRoute.stops.length - 1
                            ? 'items-end text-right'
                            : 'items-center text-center';
                      return (
                        <div key={stop.name} className={`flex flex-col ${alignClass} relative`}>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border-2 -mt-[17px] mb-1.5 transition-colors ${
                              passed
                                ? 'border-white shadow-xs'
                                : isNext
                                  ? 'bg-surface border-ink'
                                  : 'bg-surface border-line'
                            }`}
                            style={passed ? { backgroundColor: color } : undefined}
                          />
                          <span
                            className={`text-[11px] leading-tight ${
                              isNext
                                ? 'font-semibold text-ink'
                                : passed
                                  ? 'font-medium text-ink/85'
                                  : 'text-muted'
                            }`}
                          >
                            {stop.name}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-faint mt-0.5">
                            +{stop.offsetMinutes}m
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Active vehicles & quick live controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Active vehicles</h2>
            <span className="text-xs text-muted font-mono tabular-nums">
              {busPositions.length} tracking
            </span>
          </div>

          {busPositions.length === 0 ? (
            <p className="text-sm text-muted py-6 text-center">
              All active routes are currently cancelled. Restore a route on the right to resume tracking.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {busPositions.map((bus) => {
                const routeObj = routes.find((r) => r.id === bus.routeId);
                const isSelected = bus.routeId === selectedRouteId;
                return (
                  <li key={bus.vehicleId}>
                    <button
                      type="button"
                      onClick={() => setSelectedRouteId(bus.routeId)}
                      className={`w-full text-left py-3 px-2.5 -mx-2.5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected ? 'bg-subtle/80' : 'hover:bg-subtle/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="min-w-[82px] px-2.5 h-8 rounded-md text-white text-xs font-semibold flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor:
                              bus.status === 'delayed' ? '#b45309' : bus.routeColor,
                          }}
                        >
                          {bus.routeCode}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-ink truncate">
                            {bus.fromStop} → {bus.toStop}
                          </div>
                          <div className="text-xs text-muted flex flex-wrap items-center gap-x-1.5">
                            <span>{bus.routeName}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3" aria-hidden="true" />
                              {routeObj?.stops.length ?? 0} stops
                            </span>
                            <span>·</span>
                            <span>{bus.passengersLabel}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-sm font-semibold text-ink">
                          ETA {bus.etaNextStopMinutes} min
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            bus.status === 'delayed' ? 'text-warning' : 'text-nominal'
                          }`}
                        >
                          {bus.status === 'delayed'
                            ? `+${bus.delayMinutes}m delay`
                            : 'On time'}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Live disruption controls
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Update live route status to test delay alerts and backup bus recommendations.
            </p>
          </div>

          <div className="divide-y divide-line">
            {routes.map((route) => {
              const live = liveStatuses[route.id];
              const current = live?.status ?? 'on_time';
              return (
                <div key={route.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Bus className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-ink truncate">
                        {route.name}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        current === 'cancelled'
                          ? 'text-danger'
                          : current === 'delayed'
                            ? 'text-warning'
                            : 'text-nominal'
                      }`}
                    >
                      {current === 'cancelled'
                        ? 'Cancelled'
                        : current === 'delayed'
                          ? `+${live?.delayMinutes ?? 0} min`
                          : 'On time'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onQuickUpdateStatus(
                          route.id,
                          'on_time',
                          0,
                          `${route.name} operating normally.`,
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                        current === 'on_time'
                          ? 'bg-emerald-50 border-nominal text-nominal'
                          : 'bg-surface border-line text-muted hover:text-ink'
                      }`}
                    >
                      On time
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickUpdateStatus(
                          route.id,
                          'delayed',
                          15,
                          `Live congestion adding 15 min delay on ${route.name}.`,
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                        current === 'delayed' && live?.delayMinutes === 15
                          ? 'bg-amber-50 border-warning text-warning'
                          : 'bg-surface border-line text-muted hover:text-ink'
                      }`}
                    >
                      Delay +15m
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onQuickUpdateStatus(
                          route.id,
                          'cancelled',
                          0,
                          `${route.name} temporarily cancelled due to vehicle maintenance.`,
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                        current === 'cancelled'
                          ? 'bg-red-50 border-danger text-danger'
                          : 'bg-surface border-line text-muted hover:text-ink'
                      }`}
                    >
                      Cancel bus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
