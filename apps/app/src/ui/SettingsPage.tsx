import { useEffect, useState, type ReactNode } from 'react';
import { AccountCard, Avatar, StorageMeter, UsageSetting } from '../cloud/AccountCard';
import { sharedAccount, useAccount } from '../cloud/account';
import { todayDeviceUsage } from '../cloud/usage';
import { isMacPlatform } from '../commands/keyboard';
import { icons } from '../panels/icons';
import { resetPanelWidths } from './PanelResizer';
import { useLayoutPreference, useMotionPreference } from './preferences';
import { setThemePreference, useThemePreference, type ThemePreference } from './theme';

const THEMES: { value: ThemePreference; label: string; icon: ReactNode }[] = [
  { value: 'system', label: 'System', icon: icons.monitor },
  { value: 'light', label: 'Light', icon: icons.sun },
  { value: 'dark', label: 'Dark', icon: icons.moon },
];

const SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: icons.sun },
  { id: 'workspace', label: 'Workspace', icon: icons.home },
  { id: 'account', label: 'Account', icon: icons.cloudSynced },
] as const;

export function SettingsButton({ onClick, active = false }: { onClick(): void; active?: boolean }) {
  return (
    <button type="button" className={`settings-button ${active ? 'is-open' : ''}`} aria-label="Settings"
      aria-current={active ? 'page' : undefined} aria-keyshortcuts={isMacPlatform() ? 'Meta+,' : 'Control+,'} onClick={onClick}>
      {icons.settings}
      <span>Settings</span>
      <kbd className="kbd" aria-hidden>{isMacPlatform() ? '⌘ ,' : 'Ctrl ,'}</kbd>
    </button>
  );
}

export function SettingsPage({ onBack }: { onBack(): void }) {
  const [section, setSection] = useState<(typeof SECTIONS)[number]['id']>('appearance');
  const current = SECTIONS.find((item) => item.id === section)!;
  return (
    <main className="settings-page" aria-label="Settings">
      <aside className="panel settings-sidebar">
        <button type="button" className="row settings-back" onClick={onBack}>
          <span className="row-icon">{icons.arrowLeft}</span><span className="row-name">Back</span>
        </button>
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((item) => (
            <button type="button" key={item.id} className={`row ${item.id === section ? 'is-active' : ''}`}
              aria-current={item.id === section ? 'page' : undefined} onClick={() => setSection(item.id)}>
              <span className="row-icon">{item.icon}</span><span className="row-name">{item.label}</span>
            </button>
          ))}
        </nav>
        <SettingsButton onClick={onBack} active />
      </aside>

      <div className="settings-page-main">
        <div className="settings-content" key={section}>
          <h1>{current.label}</h1>
          {section === 'appearance' ? <Appearance /> : section === 'workspace' ? <WorkspaceSettings /> : <AccountSettings />}
        </div>
      </div>
    </main>
  );
}

function Appearance() {
  const theme = useThemePreference();
  const [motion, setMotion] = useMotionPreference();
  return (
    <>
      <section className="settings-section" aria-labelledby="settings-appearance">
        <h2 id="settings-appearance" className="settings-title">Theme</h2>
        <p className="settings-note">Choose how the Markup interface looks.</p>
        <div className="theme-options" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={theme === t.value}
              className={`theme-option ${theme === t.value ? 'is-active' : ''}`}
              onClick={() => setThemePreference(t.value)}
            >
              <span className={`theme-preview is-${t.value}`} aria-hidden>
                <span className="theme-preview-bar" />
                <span className="theme-preview-panel" />
                <span className="theme-preview-canvas">
                  <span className="theme-preview-board" />
                </span>
              </span>
              <span className="theme-option-label">
                {t.icon}
                {t.label}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="settings-section settings-control">
        <div>
          <h2 className="settings-title" id="settings-motion">Reduce motion</h2>
          <p className="settings-note">Reduce transitions and animated zoom in the editor.</p>
        </div>
        <input className="settings-motion-toggle" type="checkbox" role="switch" aria-labelledby="settings-motion" checked={motion === 'reduce'}
          onChange={(event) => setMotion(event.target.checked ? 'reduce' : 'system')} />
      </section>
    </>
  );
}

function WorkspaceSettings() {
  const [layout, setLayout] = useLayoutPreference();
  const [reset, setReset] = useState(false);
  return (
    <>
      <section className="settings-section settings-control">
        <div>
          <h2 className="settings-title" id="settings-layout">File view</h2>
          <p className="settings-note">Choose how files appear in folders, search and Archive.</p>
        </div>
        <select className="field-input" aria-labelledby="settings-layout" value={layout}
          onChange={(event) => setLayout(event.target.value === 'list' ? 'list' : 'grid')}>
          <option value="grid">Grid</option>
          <option value="list">List</option>
        </select>
      </section>
      <section className="settings-section settings-control">
        <div>
          <h2 className="settings-title">Panel widths</h2>
          <p className="settings-note" role={reset ? 'status' : undefined}>{reset ? 'Panel widths restored.' : 'Restore the default widths of Layers and the inspector.'}</p>
        </div>
        <button className="text-button settings-reset" onClick={() => { resetPanelWidths(); setReset(true); }}>Reset widths</button>
      </section>
    </>
  );
}

function AccountSettings() {
  const account = useAccount();
  if (account.status === 'signedIn') {
    const { user, signingOut, error } = account;
    return (
      <>
        <section className="settings-section profile-section">
          <h2 className="settings-title">Profile</h2>
          <div className="profile-identity">
            <Avatar user={user} />
            <dl className="profile-details">
              <div><dt>Name</dt><dd>{user.name || '—'}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
            </dl>
          </div>
          <div className="profile-actions">
            <button type="button" className="text-button" onClick={() => window.open('https://markup.here/dashboard/settings/', '_blank')}>
              Manage profile {icons.external}
            </button>
            <button type="button" className="text-button" disabled={signingOut} onClick={() => void sharedAccount()?.signOut()}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
          {error && <p role="alert" className="account-error">{error}</p>}
        </section>
        <section className="settings-section profile-section">
          <h2 className="settings-title">Storage and activity</h2>
          <StorageMeter />
          <DeviceUsage />
        </section>
        <section className="settings-section profile-section">
          <h2 className="settings-title">Preferences</h2>
          <UsageSetting />
        </section>
      </>
    );
  }
  return (
    <section className="settings-section settings-account">
      <h2 className="settings-title">Markup account</h2>
      {account.status === 'off' ? <p className="settings-note">Account and cloud settings are available in the desktop app.</p>
        : account.status === 'loading' ? <p className="settings-note" role="status">Loading account…</p> : <AccountCard />}
    </section>
  );
}

function DeviceUsage() {
  const [usage, setUsage] = useState(todayDeviceUsage);
  useEffect(() => {
    const timer = window.setInterval(() => setUsage(todayDeviceUsage()), 5000);
    return () => window.clearInterval(timer);
  }, []);
  if (!usage) return null;

  const total = (counts?: Record<string, number>) =>
    Object.values(counts ?? {}).reduce((sum, value) => sum + value, 0);
  const stats = [
    { label: 'Your edits', value: usage.edits?.you ?? 0 },
    { label: 'Agent calls', value: total(usage.agent_calls) },
    { label: 'Exports', value: total(usage.exports) },
  ];
  return (
    <div className="settings-usage">
      <h3 className="settings-title">Today on this device</h3>
      <dl className="settings-stats">
        {stats.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
