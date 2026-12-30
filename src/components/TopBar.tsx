import { Bell, BellOff } from 'lucide-react';
import { AppTab } from '../types/transit';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  userEmail: string | null;
  userDisplayName: string | null;
  onAuthAction: () => void;
  authBusy: boolean;
  notificationsEnabled: boolean;
  onToggleNotifications: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'planner', label: 'Planner' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'timetables', label: 'Timetables' },
  { id: 'live', label: 'Live Track' },
  { id: 'manage', label: 'Manage' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  userEmail,
  userDisplayName,
  onAuthAction,
  authBusy,
  notificationsEnabled,
  onToggleNotifications,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-line">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#planner"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('planner');
          }}
          className="font-display text-xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
        >
          Bus<span className="text-accent">Checker</span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-accent text-ink font-semibold'
                    : 'border-transparent text-muted hover:text-ink hover:border-line'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleNotifications}
            aria-label={notificationsEnabled ? 'Disable notifications' : 'Enable notifications'}
            aria-pressed={notificationsEnabled}
            title={notificationsEnabled ? 'Notifications enabled (click to mute)' : 'Click to enable notifications'}
            className={`relative h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 ${
              notificationsEnabled
                ? 'border-emerald-200 bg-emerald-50/70 text-nominal hover:bg-emerald-50'
                : 'border-line bg-surface text-muted hover:text-ink hover:bg-subtle'
            }`}
          >
            {notificationsEnabled ? (
              <>
                <Bell className="w-4 h-4" aria-hidden="true" />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-nominal" aria-hidden="true" />
              </>
            ) : (
              <BellOff className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onAuthAction}
            disabled={authBusy}
            className="px-4 py-2 text-sm font-medium bg-ink text-white rounded-lg hover:bg-ink/90 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={userEmail ? `Signed in as ${userEmail}` : 'Sign in with Google to sync routes and trips'}
          >
            {authBusy ? 'Connecting...' : userEmail ? 'Sign out' : 'Sign in'}
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-line bg-surface px-2 overflow-x-auto flex items-center gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-accent text-ink font-semibold'
                  : 'border-transparent text-muted'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
