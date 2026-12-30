import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface SplashScreenProps {
  onFinish: () => void;
}

const LOADING_MESSAGES = [
  'Connecting Saptagiri Express & Venkata Flyer live feeds…',
  'Loading Tirupati festival schedules & Garuda Relief coaches…',
  'Preparing seat booking & PNR ticket desk…',
];

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhaseIdx(1), 900);
    const t2 = window.setTimeout(() => setPhaseIdx(2), 1800);
    const tExit = window.setTimeout(() => setExiting(true), 2550);
    const tDone = window.setTimeout(() => onFinish(), 2950);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
    };
  }, [onFinish]);

  const handleSkip = () => {
    setExiting(true);
    window.setTimeout(() => onFinish(), 260);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BusChecker Tirupati intro animation"
      data-testid="splash-screen"
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden text-white ${
        exiting ? 'animate-splash-exit pointer-events-none' : ''
      }`}
      style={{
        background:
          'linear-gradient(168deg, #27131a 0%, #5c2018 42%, #8a3a19 72%, #b45309 100%)',
      }}
    >
      {/* Radiant Tirumala dawn halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[120px] left-1/2 -translate-x-1/2 w-[780px] h-[360px] rounded-full opacity-55 blur-3xl animate-sun-breathe"
        style={{
          background:
            'radial-gradient(circle, rgba(254, 240, 138, 0.72) 0%, rgba(245, 158, 11, 0.36) 44%, transparent 74%)',
        }}
      />

      {/* Top row with Tirupati corridor label + Skip intro */}
      <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 pt-6 flex items-center justify-between">
        <span className="font-mono text-xs tracking-widest uppercase text-amber-100/85">
          Tirupati · Tirumala Corridor
        </span>
        <button
          type="button"
          onClick={handleSkip}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white/95 bg-white/12 hover:bg-white/22 border border-white/25 rounded-lg transition-colors cursor-pointer"
        >
          Skip intro
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Center brand wordmark + loading rail */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 -mt-4">
        <div className="animate-splash-rise space-y-3 max-w-xl">
          <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-white">
            Bus<span className="text-amber-300">Checker</span>
          </h1>
          <p className="text-sm sm:text-base text-amber-50/90 leading-relaxed text-balance">
            Live Tirupati &amp; Tirumala bus checks, holiday rosters, relief coaches, and instant seat booking.
          </p>
        </div>

        <div className="animate-splash-rise-delay mt-8 w-full max-w-md space-y-2.5">
          <div className="h-1.5 w-full rounded-full bg-white/18 overflow-hidden">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-amber-200 via-amber-400 to-teal-300 animate-splash-progress" />
          </div>
          <p className="font-mono text-xs text-amber-100/90 tabular-nums h-4">
            {LOADING_MESSAGES[phaseIdx]}
          </p>
        </div>
      </div>

      {/* Bottom full-width animated Seshachalam hills, Gopuram spire & AC ghat coach */}
      <div className="relative z-10 w-full select-none" aria-hidden="true">
        <svg
          viewBox="0 0 1100 230"
          className="w-full h-[190px] sm:h-[230px] block"
          preserveAspectRatio="xMidYMax slice"
        >
          <defs>
            <linearGradient id="sp-beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="sp-tail" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="#fb7185" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="sp-coach-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" />
              <stop offset="100%" stopColor="#134e4a" />
            </linearGradient>
            <radialGradient id="sp-sun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Rising Tirumala dawn sun */}
          <g className="animate-sun-breathe">
            <circle cx="550" cy="148" r="88" fill="url(#sp-sun)" />
            <circle cx="550" cy="148" r="34" fill="#fef3c7" opacity="0.9" />
          </g>

          {/* Distant dawn stars */}
          <g fill="#fef3c7" opacity="0.5">
            <circle cx="120" cy="36" r="1.4" />
            <circle cx="265" cy="22" r="1.2" />
            <circle cx="430" cy="38" r="1.5" />
            <circle cx="715" cy="28" r="1.3" />
            <circle cx="885" cy="40" r="1.4" />
            <circle cx="1020" cy="24" r="1.2" />
          </g>

          {/* Gliding birds over Seshachalam hills */}
          <g className="animate-bird-glide" stroke="#fef3c7" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M 160 66 Q 165 60 170 66 Q 175 60 180 66" />
            <path d="M 192 54 Q 196 49 200 54 Q 204 49 208 54" />
          </g>
          <g
            className="animate-bird-glide"
            style={{ animationDelay: '-6s' }}
            stroke="#fde68a"
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M 500 58 Q 505 52 510 58 Q 515 52 520 58" />
          </g>

          {/* Distant Seshachalam mountain ridge */}
          <path
            d="M 0 170 Q 120 110 260 132 Q 410 72 560 118 Q 710 68 860 120 Q 985 88 1100 136 L 1100 175 L 0 175 Z"
            fill="#431a14"
            opacity="0.72"
          />

          {/* Foreground hill silhouette with sacred Tirumala Gopuram spire */}
          <path
            d="M 0 175 Q 150 134 310 156 Q 480 118 650 150 Q 820 112 970 144 Q 1040 136 1100 152 L 1100 180 L 0 180 Z"
            fill="#2b110d"
          />

          {/* Tirumala Gopuram silhouette atop the central ridge */}
          <g fill="#2b110d" transform="translate(514, 72)">
            <rect x="12" y="54" width="48" height="26" rx="1" />
            <rect x="17" y="42" width="38" height="14" rx="1" />
            <rect x="22" y="30" width="28" height="13" rx="1" />
            <rect x="26" y="19" width="20" height="12" rx="1" />
            <path d="M 27 19 Q 36 4 45 19 Z" />
            {/* Kalasams (golden temple finials) */}
            <g fill="#fbbf24">
              <circle cx="32" cy="8" r="1.4" />
              <circle cx="36" cy="5.5" r="1.8" />
              <circle cx="40" cy="8" r="1.4" />
            </g>
            {/* Subtle warm doorway glow */}
            <rect x="31" y="61" width="10" height="14" rx="1.5" fill="#fde68a" opacity="0.45" className="animate-splash-window" />
          </g>

          {/* Alipiri twin welcome arch silhouette */}
          <g fill="#2b110d" opacity="0.92">
            <rect x="200" y="128" width="10" height="44" rx="1" />
            <rect x="252" y="128" width="10" height="44" rx="1" />
            <path d="M 196 130 Q 231 112 266 130 L 266 136 Q 231 122 196 136 Z" />
          </g>

          {/* Twinkling hilltop lamps */}
          <g fill="#fde68a">
            <circle cx="445" cy="144" r="2" className="animate-splash-window" />
            <circle cx="470" cy="140" r="1.8" className="animate-splash-window" style={{ animationDelay: '0.4s' }} />
            <circle cx="628" cy="138" r="2" className="animate-splash-window" style={{ animationDelay: '0.7s' }} />
            <circle cx="658" cy="146" r="1.8" className="animate-splash-window" style={{ animationDelay: '0.2s' }} />
            <circle cx="818" cy="132" r="2" className="animate-splash-window" style={{ animationDelay: '1s' }} />
            <circle cx="848" cy="136" r="1.7" className="animate-splash-window" style={{ animationDelay: '0.5s' }} />
          </g>

          {/* Elevated ghat highway deck */}
          <rect x="0" y="172" width="1100" height="58" fill="#1c1917" />
          <rect x="0" y="172" width="1100" height="2.2" fill="#f59e0b" opacity="0.55" />
          <line
            x1="0"
            y1="202"
            x2="1100"
            y2="202"
            stroke="#fef3c7"
            strokeWidth="3"
            strokeDasharray="34 26"
            opacity="0.38"
            className="animate-splash-road"
          />

          {/* Gliding Saptagiri Express AC Coach */}
          <g className="animate-splash-coach">
            <g className="animate-bus-bob">
              {/* Warm tail-light motion streak */}
              <polygon points="0,154 -140,146 -140,170 0,164" fill="url(#sp-tail)" />
              {/* Sweeping golden headlight cone */}
              <polygon points="222,144 375,122 375,180 222,166" fill="url(#sp-beam)" />

              {/* Ground shadow */}
              <ellipse cx="112" cy="179" rx="110" ry="6" fill="#090706" opacity="0.72" />

              {/* Coach body */}
              <rect
                x="0"
                y="106"
                width="226"
                height="62"
                rx="13"
                fill="url(#sp-coach-body)"
                stroke="#fcd34d"
                strokeOpacity="0.48"
                strokeWidth="1.5"
              />
              {/* Roof AC pod */}
              <rect x="64" y="98" width="78" height="9" rx="4" fill="#f5f5f4" />
              {/* Panoramic tinted windows */}
              <rect x="14" y="116" width="32" height="21" rx="3" fill="#fef3c7" opacity="0.92" />
              <rect x="52" y="116" width="34" height="21" rx="3" fill="#fef3c7" opacity="0.92" />
              <rect x="92" y="116" width="34" height="21" rx="3" fill="#fef3c7" opacity="0.92" />
              <rect x="132" y="116" width="34" height="21" rx="3" fill="#fef3c7" opacity="0.92" />
              <rect x="172" y="116" width="43" height="21" rx="4" fill="#fde68a" />
              {/* Temple vermilion & gold livery stripes */}
              <rect x="4" y="143" width="218" height="5" rx="1" fill="#f59e0b" />
              <rect x="4" y="149" width="218" height="2.4" fill="#ea580c" />

              {/* Named coach branding */}
              <text
                x="113"
                y="162"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                letterSpacing="0.08em"
                fill="#fef3c7"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                SAPTAGIRI EXPRESS
              </text>

              {/* Headlight & taillight */}
              <circle cx="220" cy="154" r="4" fill="#fef08a" />
              <rect x="1" y="148" width="4" height="10" rx="1.5" fill="#fb7185" />

              {/* Spinning wheels */}
              <g className="animate-wheel-spin">
                <circle cx="48" cy="168" r="14" fill="#0c0a09" stroke="#57534e" strokeWidth="2" />
                <circle cx="48" cy="168" r="6" fill="#e7e5e4" />
                <line x1="48" y1="158" x2="48" y2="178" stroke="#78716c" strokeWidth="2" />
                <line x1="38" y1="168" x2="58" y2="168" stroke="#78716c" strokeWidth="2" />
              </g>
              <g className="animate-wheel-spin">
                <circle cx="176" cy="168" r="14" fill="#0c0a09" stroke="#57534e" strokeWidth="2" />
                <circle cx="176" cy="168" r="6" fill="#e7e5e4" />
                <line x1="176" y1="158" x2="176" y2="178" stroke="#78716c" strokeWidth="2" />
                <line x1="166" y1="168" x2="186" y2="168" stroke="#78716c" strokeWidth="2" />
              </g>
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
