import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { getThemePreference, resolveTheme, setThemePreference } from '../src/ui/theme';
import { SettingsPage } from '../src/ui/SettingsPage';

afterEach(() => {
  setThemePreference('dark');
  vi.unstubAllGlobals();
});

describe('theme', () => {
  it('applies and remembers the chosen theme', () => {
    setThemePreference('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('markup:theme')).toBe('light');
    setThemePreference('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('System follows the operating system', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('light'), addEventListener() {}, removeEventListener() {} }));
    expect(resolveTheme('system')).toBe('light');
  });

  it('the Settings page switches the theme', () => {
    render(<SettingsPage onBack={() => undefined} />);
    fireEvent.click(screen.getByRole('radio', { name: /Light/ }));
    expect(getThemePreference()).toBe('light');
    expect(screen.getByRole('radio', { name: /Light/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('main', { name: 'Settings' })).toBeTruthy();
  });

  it('saves file layout and resets saved panel widths from Workspace', () => {
    localStorage.setItem('markup:panel-widths', JSON.stringify({ left: 350, right: 380 }));
    render(<SettingsPage onBack={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Workspace' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'File view' }), { target: { value: 'list' } });
    expect(localStorage.getItem('markup:dashboard-layout')).toBe('list');
    fireEvent.click(screen.getByRole('button', { name: 'Reset widths' }));
    expect(localStorage.getItem('markup:panel-widths')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Panel widths restored.');
  });
});
