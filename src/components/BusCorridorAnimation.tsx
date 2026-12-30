interface BusCorridorAnimationProps {
  routeCodeLeft: string;
  routeCodeRight: string;
  status: 'works' | 'delayed_works' | 'fails';
}

export function BusCorridorAnimation({
  routeCodeLeft,
  routeCodeRight,
  status,
}: BusCorridorAnimationProps) {
  const rightColor =
    status === 'fails'
      ? '#be123c'
      : status === 'delayed_works'
        ? '#b45309'
        : '#0f766e';

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-line bg-surface"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 960 112"
        className="w-full h-[96px] sm:h-[112px] block"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="bc-dawn-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fde6cf" />
            <stop offset="55%" stopColor="#fef3e2" />
            <stop offset="100%" stopColor="#f8f4ee" />
          </linearGradient>
          <radialGradient id="bc-sun-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bc-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bc-hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e6d3be" />
            <stop offset="100%" stopColor="#efe4d7" />
          </linearGradient>
          <linearGradient id="bc-hill-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d7bfa6" />
            <stop offset="100%" stopColor="#e6d8c8" />
          </linearGradient>
        </defs>

        {/* Warm Tirumala morning sky */}
        <rect x="0" y="0" width="960" height="112" fill="url(#bc-dawn-sky)" />

        {/* Breathing dawn sun */}
        <g className="animate-sun-breathe">
          <circle cx="710" cy="48" r="46" fill="url(#bc-sun-glow)" />
          <circle cx="710" cy="48" r="16" fill="#fffbeb" opacity="0.92" />
        </g>

        {/* Soft drifting clouds */}
        <g className="animate-cloud-drift" opacity="0.72">
          <ellipse cx="145" cy="24" rx="36" ry="9" fill="#ffffff" />
          <ellipse cx="166" cy="19" rx="22" ry="9" fill="#ffffff" />
          <ellipse cx="520" cy="26" rx="42" ry="10" fill="#ffffff" />
          <ellipse cx="545" cy="21" rx="26" ry="9" fill="#ffffff" />
        </g>

        {/* Soaring birds across the hills */}
        <g
          className="animate-bird-glide"
          stroke="#9a3412"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
          opacity="0.45"
        >
          <path d="M 190 36 Q 194 31 198 36 Q 202 31 206 36" />
          <path d="M 214 28 Q 217 24 220 28 Q 223 24 226 28" />
        </g>
        <g
          className="animate-bird-glide"
          style={{ animationDelay: '-7s' }}
          stroke="#b45309"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
          opacity="0.4"
        >
          <path d="M 480 32 Q 484 27 488 32 Q 492 27 496 32" />
        </g>

        {/* Distant Seshachalam mountain range */}
        <path
          d="M 0 84 Q 110 48 240 62 Q 390 28 530 56 Q 680 26 830 52 Q 910 38 960 58 L 960 90 L 0 90 Z"
          fill="url(#bc-hill-far)"
        />

        {/* Foreground ridge with Gopuram temple spire */}
        <path
          d="M 0 86 Q 150 58 310 72 Q 480 48 635 66 Q 790 42 960 68 L 960 90 L 0 90 Z"
          fill="url(#bc-hill-near)"
        />

        {/* Sacred Gopuram silhouette at Tirumala ridge */}
        <g fill="#c9ab8f" transform="translate(682, 22)">
          <rect x="8" y="28" width="32" height="20" rx="1" />
          <rect x="12" y="20" width="24" height="9" rx="1" />
          <rect x="15" y="13" width="18" height="8" rx="1" />
          <path d="M 16 13 Q 24 3 32 13 Z" />
          <circle cx="24" cy="4" r="1.4" fill="#d97706" className="animate-hill-shimmer" />
        </g>

        {/* Subtle Alipiri welcome arch silhouette */}
        <g fill="#c9ab8f" opacity="0.85">
          <rect x="292" y="56" width="5" height="28" rx="1" />
          <rect x="322" y="56" width="5" height="28" rx="1" />
          <path d="M 289 57 Q 309.5 46 330 57 L 330 61 Q 309.5 52 289 61 Z" />
        </g>

        {/* Road & animated dashed lane marking */}
        <rect x="0" y="84" width="960" height="28" fill="#292524" />
        <rect x="0" y="84" width="960" height="1.5" fill="#d97706" opacity="0.5" />
        <line
          x1="0"
          y1="98"
          x2="960"
          y2="98"
          stroke="#fef3c7"
          strokeWidth="2"
          strokeDasharray="18 18"
          className="animate-road-dash"
          opacity="0.48"
        />

        {/* Stop markers: Tirupati Central, Kapila Theertham hub (animated ring), Tirumala */}
        <g>
          <rect x="112" y="64" width="3" height="20" fill="#9a3412" />
          <circle cx="113.5" cy="62" r="4.8" fill="#9a3412" stroke="#ffffff" strokeWidth="1.5" />

          <circle
            cx="480"
            cy="58"
            r="6.5"
            fill="none"
            stroke="#b45309"
            strokeWidth="1.8"
            className="animate-hub-ring"
          />
          <rect x="478" y="60" width="4" height="24" fill="#1c1917" />
          <circle cx="480" cy="58" r="6" fill="#d97706" stroke="#ffffff" strokeWidth="2" />

          <rect x="838" y="64" width="3" height="20" fill="#0f766e" />
          <circle cx="839.5" cy="62" r="4.8" fill="#0f766e" stroke="#ffffff" strokeWidth="1.5" />
        </g>

        {/* Return lane coach (Venkata Flyer / dynamic status color) */}
        <g className="animate-bus-drive-slow" opacity="0.94">
          <g className="animate-bus-bob">
            <polygon points="88,72 122,65 122,82 88,78" fill="url(#bc-beam)" />
            <rect x="8" y="56" width="80" height="24" rx="5.5" fill={rightColor} />
            <rect x="14" y="60.5" width="13" height="8.5" rx="1.5" fill="#fef3c7" />
            <rect x="30" y="60.5" width="14" height="8.5" rx="1.5" fill="#fef3c7" />
            <rect x="47" y="60.5" width="14" height="8.5" rx="1.5" fill="#fef3c7" />
            <rect x="64" y="60.5" width="17" height="8.5" rx="1.5" fill="#fde68a" />
            <rect x="10" y="72" width="76" height="2.2" fill="#f59e0b" />
            <g transform="translate(48, 0) scale(-1, 1) translate(-48, 0)">
              <rect x="24" y="72.5" width="48" height="5.4" rx="1.2" fill="rgba(0,0,0,0.32)" />
              <text
                x="48"
                y="76.9"
                textAnchor="middle"
                fontSize="4.6"
                fontWeight="700"
                fill="#ffffff"
                style={{ fontFamily: 'Outfit, sans-serif', letterSpacing: '0.03em' }}
              >
                {routeCodeRight}
              </text>
            </g>
            <g className="animate-wheel-spin">
              <circle cx="24" cy="80" r="5.6" fill="#0c0a09" />
              <circle cx="24" cy="80" r="2.2" fill="#e7e5e4" />
            </g>
            <g className="animate-wheel-spin">
              <circle cx="71" cy="80" r="5.6" fill="#0c0a09" />
              <circle cx="71" cy="80" r="2.2" fill="#e7e5e4" />
            </g>
          </g>
        </g>

        {/* Primary forward lane coach (Saptagiri Express temple vermilion) */}
        <g className="animate-bus-drive">
          <g className="animate-bus-bob">
            <polygon points="94,73 136,64 136,83 94,79" fill="url(#bc-beam)" />
            <rect x="4" y="52" width="90" height="28" rx="6" fill="#9a3412" />
            <rect x="26" y="48.5" width="32" height="4" rx="2" fill="#f5f5f4" />
            <rect x="10" y="57.5" width="15" height="9.5" rx="1.5" fill="#fef3c7" />
            <rect x="28" y="57.5" width="16" height="9.5" rx="1.5" fill="#fef3c7" />
            <rect x="47" y="57.5" width="16" height="9.5" rx="1.5" fill="#fef3c7" />
            <rect x="66" y="57.5" width="21" height="9.5" rx="1.5" fill="#fde68a" />
            <rect x="6" y="70" width="86" height="2.6" fill="#f59e0b" />
            <rect x="10" y="73.2" width="56" height="5.2" rx="1.2" fill="#7c2d12" />
            <text
              x="38"
              y="77.2"
              textAnchor="middle"
              fontSize="4.6"
              fontWeight="700"
              fill="#fef3c7"
              style={{ fontFamily: 'Outfit, sans-serif', letterSpacing: '0.03em' }}
            >
              {routeCodeLeft}
            </text>
            <circle cx="90" cy="74.5" r="2.1" fill="#fef08a" />
            <g className="animate-wheel-spin">
              <circle cx="24" cy="80.5" r="6.2" fill="#0c0a09" />
              <circle cx="24" cy="80.5" r="2.4" fill="#e7e5e4" />
              <line x1="24" y1="77" x2="24" y2="84" stroke="#78716c" strokeWidth="1" />
            </g>
            <g className="animate-wheel-spin">
              <circle cx="75" cy="80.5" r="6.2" fill="#0c0a09" />
              <circle cx="75" cy="80.5" r="2.4" fill="#e7e5e4" />
              <line x1="75" y1="77" x2="75" y2="84" stroke="#78716c" strokeWidth="1" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
