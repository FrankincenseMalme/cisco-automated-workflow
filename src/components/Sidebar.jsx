import {
  Database,
  FileCode2,
  Layers,
  LayoutDashboard,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'vault', label: 'Brand Vault', icon: Database },
  { id: 'studio', label: 'Brand-Lock Studio', icon: Layers },
  { id: 'factcheck', label: 'Fact-Checker Gate', icon: ShieldCheck },
  { id: 'ai_tools', label: 'AI & Settings', icon: SlidersHorizontal },
  { id: 'blueprint', label: 'Schema & Workflow', icon: FileCode2 },
];

export function Sidebar({
  activeSection,
  onSelect,
  brandName,
  logoDataUrl,
  productCount,
  activeCampaignCount,
  mobileOpen,
  onCloseMobile,
  user,
  cloudSeeded,
  authBusy,
  onSignIn,
  onSignOut,
}) {
  const content = (
    <div className="flex h-full flex-col bg-white border-r border-[#E4E7EC]">
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#E4E7EC]">
        <button
          type="button"
          onClick={() => {
            onSelect('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] rounded-md"
        >
          {logoDataUrl ? (
            <img
              src={logoDataUrl}
              alt={brandName}
              referrerPolicy="no-referrer"
              className="h-7 w-7 object-contain rounded"
            />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0F4C81] text-white shrink-0">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4">
                <rect x="4" y="4" width="16" height="16" rx="2" />
                <path d="M9 12h6M12 9v6" />
              </svg>
            </span>
          )}
          <span className="font-display text-[15px] font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            {brandName}
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-[#64748B] hover:text-[#0F172A]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] ${
                isActive
                  ? 'bg-[#EEF4FA] text-[#0F4C81]'
                  : 'text-[#475569] hover:bg-[#F6F7F9] hover:text-[#0F172A]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'vault' && (
                <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                  {productCount}
                </span>
              )}
              {item.id === 'overview' && activeCampaignCount > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                  {activeCampaignCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-[#E4E7EC] text-[12px] text-[#64748B] space-y-2.5">
        {user ? (
          <div className="space-y-1.5">
            <div className="font-medium text-[#0F172A] truncate">{user.displayName || user.email}</div>
            <div className="text-[11.5px] truncate">{user.email}</div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[11.5px] text-[#475569]">
                {cloudSeeded ? 'Firestore synced' : 'Local preview'}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-[11.5px] font-medium text-[#64748B] hover:text-[#DC2626]"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-60 text-[12.5px] font-medium text-[#0F172A] transition-colors whitespace-nowrap"
            >
              {authBusy ? 'Signing in...' : 'Sign in with Google'}
            </button>
            <div className="text-[11.5px] tabular-nums">
              {productCount} softwares · Local browser save
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            onSelect('blueprint');
            onCloseMobile();
          }}
          className="inline-flex items-center text-[12px] font-medium text-[#0F4C81] hover:underline whitespace-nowrap"
        >
          Export Schema & Workflow →
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[244px]">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
