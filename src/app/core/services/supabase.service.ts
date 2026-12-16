import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

const memory = new Map<string, string>();

/** Adaptador de almacenamiento tolerante a entornos sin localStorage (SSR, tests, modo privado). */
const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
    } catch {
      /* noop */
    }
    return memory.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
        return;
      }
    } catch {
      /* noop */
    }
    memory.set(key, value);
  },
  removeItem(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
        return;
      }
    } catch {
      /* noop */
    }
    memory.delete(key);
  },
};

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient;
  readonly authUser = signal<SupabaseUser | null>(null);
  readonly configured: boolean;

  constructor() {
    this.configured = !!(environment.supabaseUrl && environment.supabaseKey);
    this.client = createClient(environment.supabaseUrl, environment.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'wu_digital_supabase_auth',
        storage: safeStorage,
      },
    });
    this.client.auth
      .getSession()
      .then(({ data }) => this.authUser.set(data.session?.user ?? null))
      .catch(() => this.authUser.set(null));
    this.client.auth.onAuthStateChange((_event, session) => {
      this.authUser.set(session?.user ?? null);
    });
  }
}
