/**
 * Where the desktop app keeps its account session: a supabase-js storage whose values are
 * AES-256-GCM encrypted. The ciphertext sits in an fsync'd file per name (desktop) with a copy in
 * localStorage (see durableBacking); the key sits in the OS
 * credential store (see src-tauri/src/vault.rs), so a copied profile folder or a stray backup holds
 * nothing usable. Each value is bound to its storage name, so ciphertexts cannot be swapped around.
 *
 * The credential store is only touched when there is something to protect: never at startup for
 * someone who has not signed in (on Linux that could raise an unlock prompt for nothing). If it is
 * unavailable, the session lives in memory and every later write tries the store again; reads retry
 * a few times first, because the store can fail for a moment right after boot or resume.
 */

/** The 32-byte key, as unpadded base64url, in the OS credential store. */
export interface KeyStore {
  get(): Promise<string | null>;
  set(key: string): Promise<void>;
}

/** The storage shape supabase-js accepts (`auth.storage`). */
export interface AsyncStorage {
  getItem(name: string): Promise<string | null>;
  setItem(name: string, value: string): Promise<void>;
  removeItem(name: string): Promise<void>;
}

/** Where ciphertexts live: localStorage (sync) or the desktop's fsync'd files (async). */
export interface Backing {
  getItem(name: string): string | null | Promise<string | null>;
  setItem(name: string, value: string): void | Promise<void>;
  removeItem(name: string): void | Promise<void>;
}

/**
 * Files first, localStorage as the fallback and for sessions saved before files existed.
 * WebView2 flushes localStorage lazily, so a refresh just before quitting could be lost there; the
 * next launch then sent a rotated refresh token and Supabase revoked the whole session.
 */
export function durableBacking(files: Backing, local: Backing, warn: (message: string) => void = console.warn): Backing {
  return {
    async getItem(name) {
      try {
        const value = await files.getItem(name);
        if (value) return value;
      } catch (err) {
        warn(`Could not read the saved session file: ${err instanceof Error ? err.message : String(err)}`);
      }
      return local.getItem(name);
    },
    async setItem(name, value) {
      // localStorage too, so a broken file store never loses more than the newest write.
      local.setItem(name, value);
      await files.setItem(name, value);
    },
    async removeItem(name) {
      local.removeItem(name);
      await files.removeItem(name);
    },
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Windows Credential Manager and the Secret Service sometimes fail right after boot or resume. */
async function withRetry<T>(run: () => Promise<T>, delays: readonly number[]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (attempt >= delays.length) throw err;
      await sleep(delays[attempt]!);
    }
  }
}

export const VAULT_PREFIX = 'markup:vault:';
const FORMAT = 'v1';

export function toBase64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const encoder = new TextEncoder();

async function importKey(raw: string): Promise<CryptoKey> {
  const bytes = fromBase64url(raw);
  if (bytes.length !== 32) throw new Error('bad key length');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export interface VaultOptions {
  warn?: (message: string) => void;
  /** Waits between keychain retries; tests pass []. */
  retryDelays?: readonly number[];
}

export function createVault(keys: KeyStore, backing: Backing, options: VaultOptions | ((message: string) => void) = {}): AsyncStorage {
  const { warn = console.warn, retryDelays = [150, 500, 1500] } = typeof options === 'function' ? { warn: options } : options;
  /** The newest plaintext per name this run: reads never go back to an older copy on disk. */
  const memory = new Map<string, string>();
  /** Writes per name run one after another, so an older value can never land after a newer one. */
  const queues = new Map<string, Promise<void>>();
  /** Bumped on every set/remove, so a slow read never caches a value that was replaced meanwhile. */
  const versions = new Map<string, number>();
  const bump = (name: string) => versions.set(name, (versions.get(name) ?? 0) + 1);
  let key: CryptoKey | null = null;
  let creating: Promise<CryptoKey> | null = null;
  let warned = false;

  const warnOnce = (err: unknown) => {
    if (warned) return;
    warned = true;
    warn(`Account session kept in memory until the credential store answers: ${err instanceof Error ? err.message : String(err)}`);
  };

  /** The existing key, without creating one. Throws when the store fails (after retries). */
  async function existingKey(): Promise<CryptoKey | null> {
    if (key) return key;
    const raw = await withRetry(() => keys.get(), retryDelays);
    if (!raw) return null;
    key = await importKey(raw);
    return key;
  }

  /** The key to encrypt with, created on first use. One creation at a time, so two writes never race to different keys. */
  function keyForWriting(): Promise<CryptoKey> {
    if (key) return Promise.resolve(key);
    creating ??= (async () => {
      const found = await existingKey();
      if (found) return found;
      const raw = toBase64url(crypto.getRandomValues(new Uint8Array(32)));
      await withRetry(() => keys.set(raw), retryDelays);
      key = await importKey(raw);
      return key;
    })().finally(() => {
      creating = null;
    });
    return creating;
  }

  const slot = (name: string) => VAULT_PREFIX + name;

  function enqueue(name: string, run: () => Promise<void>): Promise<void> {
    const next = (queues.get(name) ?? Promise.resolve()).then(run, run);
    queues.set(name, next.catch(() => undefined));
    return next;
  }

  async function persist(name: string, value: string) {
    let cryptoKey: CryptoKey;
    try {
      cryptoKey = await keyForWriting();
    } catch (err) {
      // Not fatal and not for the whole run: the next write (the hourly token refresh) tries again.
      warnOnce(err);
      return;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(name) }, cryptoKey, encoder.encode(value));
    // A newer write for this name replaced the value while encrypting: let that one land instead.
    if (memory.get(name) !== value) return;
    await backing.setItem(slot(name), `${FORMAT}.${toBase64url(iv)}.${toBase64url(new Uint8Array(data))}`);
  }

  return {
    async getItem(name) {
      const cached = memory.get(name);
      if (cached !== undefined) return cached;
      const version = versions.get(name) ?? 0;
      const stored = await backing.getItem(slot(name));
      if (!stored) return null;
      let cryptoKey: CryptoKey | null;
      try {
        cryptoKey = await existingKey();
      } catch (err) {
        // Locked or missing credential store: keep the ciphertext for a later read, report no session now.
        warnOnce(err);
        return null;
      }
      if (!cryptoKey) {
        await backing.removeItem(slot(name));
        return null;
      }
      try {
        const [format, iv, data] = stored.split('.');
        if (format !== FORMAT || !iv || !data) throw new Error('unknown format');
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: fromBase64url(iv), additionalData: encoder.encode(name) },
          cryptoKey,
          fromBase64url(data),
        );
        const value = new TextDecoder().decode(plain);
        if ((versions.get(name) ?? 0) !== version) return memory.get(name) ?? null;
        memory.set(name, value);
        return value;
      } catch {
        // Tampered with, or written under another key: unusable, so it goes.
        await backing.removeItem(slot(name));
        return null;
      }
    },

    setItem(name, value) {
      memory.set(name, value);
      bump(name);
      return enqueue(name, () => persist(name, value));
    },

    removeItem(name) {
      memory.delete(name);
      bump(name);
      return enqueue(name, async () => {
        await backing.removeItem(slot(name));
      });
    },
  };
}
