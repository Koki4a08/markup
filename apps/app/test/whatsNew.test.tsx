import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  changelogUrl,
  compareVersions,
  fetchChanges,
  resetWhatsNew,
  showWhatsNew,
  takePendingVersion,
  type Change,
} from '../src/desktop/whatsNew';
import { setSharedUpdater } from '../src/desktop/updater';
import { UpdateNotice } from '../src/desktop/UpdateNotice';

const changes: Change[] = [
  { kind: 'new', text: 'Delete a page from the Pages panel.' },
  { kind: 'improved', text: 'Resize several layers together.' },
  { kind: 'fixed', text: 'Snapshots fill their artboard.' },
  { kind: 'fixed', text: 'A fourth change the card leaves out.' },
];

const feed = (body: unknown, ok = true) =>
  vi.fn(async () => ({ ok, json: async () => body }) as Response) as unknown as typeof fetch;

beforeEach(() => {
  localStorage.clear();
  resetWhatsNew();
});
afterEach(() => {
  act(() => {
    resetWhatsNew();
    setSharedUpdater(null);
  });
  vi.restoreAllMocks();
});

describe('compareVersions', () => {
  it('compares numerically, part by part', () => {
    expect(compareVersions('0.10.0', '0.9.2')).toBe(1);
    expect(compareVersions('0.3.0', '0.3.0')).toBe(0);
    expect(compareVersions('0.3.0', '0.4.0')).toBe(-1);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
  });
});

describe('takePendingVersion', () => {
  it('shows nothing on a fresh install', () => {
    expect(takePendingVersion('0.4.0')).toBeNull();
    expect(takePendingVersion('0.4.0')).toBeNull();
  });

  it('owes a card after an upgrade, until it is dismissed', () => {
    takePendingVersion('0.4.0');
    expect(takePendingVersion('0.5.0')).toEqual({ version: '0.5.0', since: '0.4.0' });
    // Still owed on the next launch if the user never closed it.
    expect(takePendingVersion('0.5.0')).toEqual({ version: '0.5.0', since: '0.4.0' });
    localStorage.removeItem('markup:whats-new');
    expect(takePendingVersion('0.5.0')).toBeNull();
  });

  it('covers every skipped release when the user jumps several versions', () => {
    takePendingVersion('0.4.0');
    expect(takePendingVersion('0.7.1')).toEqual({ version: '0.7.1', since: '0.4.0' });
  });

  it('keeps the starting point of a card that was never closed across further updates', () => {
    takePendingVersion('0.4.0');
    takePendingVersion('0.5.0');
    expect(takePendingVersion('0.6.0')).toEqual({ version: '0.6.0', since: '0.4.0' });
  });

  it('starts over after the card is closed', async () => {
    takePendingVersion('0.4.0');
    takePendingVersion('0.5.0');
    const { dismissWhatsNew } = await import('../src/desktop/whatsNew');
    dismissWhatsNew();
    expect(takePendingVersion('0.6.0')).toEqual({ version: '0.6.0', since: '0.5.0' });
  });

  it('treats a user of a version without this card (0.3.0 and older) as upgrading', () => {
    localStorage.setItem('markup:tabs', '[]');
    expect(takePendingVersion('0.4.0')).toEqual({ version: '0.4.0', since: '0.3.0' });
  });

  it('falls back to the last run for a card owed by a build that stored no starting point', () => {
    localStorage.setItem('markup:last-version', '0.6.0');
    localStorage.setItem('markup:whats-new', '0.6.0');
    expect(takePendingVersion('0.7.1')).toEqual({ version: '0.7.1', since: '0.6.0' });
  });

  it('shows nothing after a downgrade', () => {
    takePendingVersion('0.5.0');
    expect(takePendingVersion('0.4.0')).toBeNull();
  });
});

describe('fetchChanges', () => {
  it('returns the changes of the matching release', async () => {
    const fetcher = feed({ releases: [{ version: '0.5.0', changes }, { version: '0.4.0', changes: [] }] });
    expect(await fetchChanges('0.5.0', null, fetcher)).toEqual(changes);
    expect(await fetchChanges('0.5.0', '0.4.0', fetcher)).toEqual(changes);
  });

  it('spans every release after the starting point, top change of each first', async () => {
    const c = (text: string): Change => ({ kind: 'new', text });
    const fetcher = feed({
      releases: [
        { version: '0.8.0', changes: [c('not installed yet')] },
        { version: '0.7.1', changes: [c('a1'), c('a2')] },
        { version: '0.7.0', changes: [c('b1'), c('b2'), c('b3')] },
        { version: '0.5.0', changes: [c('d1')] },
        { version: '0.4.0', changes: [c('already had')] },
      ],
    });
    const got = await fetchChanges('0.7.1', '0.4.0', fetcher);
    expect(got?.map((x) => x.text)).toEqual(['a1', 'b1', 'd1', 'a2', 'b2', 'b3']);
  });

  it('returns null when the site has no entry, answers badly, or is offline', async () => {
    expect(await fetchChanges('0.6.0', null, feed({ releases: [{ version: '0.5.0', changes }] }))).toBeNull();
    expect(await fetchChanges('0.6.0', '0.5.0', feed({ releases: [{ version: '0.5.0', changes }] }))).toBeNull();
    expect(await fetchChanges('0.5.0', null, feed({}, false))).toBeNull();
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await fetchChanges('0.5.0', null, offline)).toBeNull();
  });
});

describe("what's new card", () => {
  it('lists the top three changes and opens the changelog at the version', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    localStorage.setItem('markup:whats-new', '0.5.0');
    render(<UpdateNotice />);
    await act(() => showWhatsNew('0.5.0', null, feed({ releases: [{ version: '0.5.0', changes }] })));

    expect(screen.getByText('Markup 0.5.0 is installed')).toBeTruthy();
    expect(screen.getByText('Delete a page from the Pages panel.')).toBeTruthy();
    expect(screen.queryByText('A fourth change the card leaves out.')).toBeNull();

    fireEvent.click(screen.getByText('See the changelog'));
    expect(open).toHaveBeenCalledWith(changelogUrl('0.5.0'), '_blank');
    expect(changelogUrl('0.5.0')).toBe('https://markup.here/changelog/#v0.5.0');
    expect(screen.queryByRole('status', { name: "What's new" })).toBeNull();
    expect(localStorage.getItem('markup:whats-new')).toBeNull();
  });

  it('still offers the changelog when the site cannot be reached, and closes for good', async () => {
    localStorage.setItem('markup:whats-new', '0.5.0');
    render(<UpdateNotice />);
    await act(() => showWhatsNew('0.5.0', null, feed({}, false)));

    expect(screen.getByText('See what changed in this version.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('status', { name: "What's new" })).toBeNull();
    expect(localStorage.getItem('markup:whats-new')).toBeNull();
  });

  it('shows the top change of each skipped release after a jump of several versions', async () => {
    const c = (text: string): Change => ({ kind: 'fixed', text });
    render(<UpdateNotice />);
    const fetcher = feed({
      releases: [
        { version: '0.7.1', changes: [c('Patch fix one.'), c('Patch fix two.')] },
        { version: '0.7.0', changes: [{ kind: 'new', text: 'Share a view-only link.' }] },
        { version: '0.6.0', changes: [{ kind: 'new', text: 'Sign in and sync.' }] },
        { version: '0.4.0', changes: [c('Already had this.')] },
      ],
    });
    await act(() => showWhatsNew('0.7.1', '0.4.0', fetcher));

    expect(screen.getByText('Markup 0.7.1 is installed')).toBeTruthy();
    expect(screen.getByText('Here is what changed since your last update.')).toBeTruthy();
    expect(screen.getByText('Patch fix one.')).toBeTruthy();
    expect(screen.getByText('Share a view-only link.')).toBeTruthy();
    expect(screen.getByText('Sign in and sync.')).toBeTruthy();
    expect(screen.queryByText('Patch fix two.')).toBeNull();
    expect(screen.queryByText('Already had this.')).toBeNull();
  });
});
