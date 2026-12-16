import { Injectable, effect, signal } from '@angular/core';
import { AppDatabase, DB_VERSION, createSeedData } from '../seed';
import { AuditEntry, User } from '../models';

const DB_KEY = 'wu_digital_db';

@Injectable({ providedIn: 'root' })
export class DatabaseService {
  readonly db = signal<AppDatabase>(this.load());
  private readonly ready = signal(false);

  constructor() {
    effect(() => {
      const data = this.db();
      if (!this.ready()) {
        this.ready.set(true);
        return;
      }
      this.persist(data);
    });
  }

  private load(): AppDatabase {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppDatabase;
        if (parsed && parsed.version === DB_VERSION) {
          return parsed;
        }
      }
    } catch {
      /* datos corruptos: se regeneran */
    }
    const seed = createSeedData();
    this.persist(seed);
    return seed;
  }

  private persist(data: AppDatabase): void {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(data));
    } catch {
      /* cuota excedida o modo privado */
    }
  }

  update(mutator: (draft: AppDatabase) => void): void {
    const next = structuredClone(this.db());
    mutator(next);
    this.db.set(next);
    this.persist(next);
  }

  resetDemo(): void {
    const seed = createSeedData();
    this.db.set(seed);
    this.persist(seed);
  }

  appendAudit(
    action: string,
    entity: string,
    detail: string,
    actor?: { id: string; name: string; ip?: string },
  ): AuditEntry {
    const entry: AuditEntry = {
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      userId: actor?.id ?? 'u-public',
      userName: actor?.name ?? 'Usuario público',
      ip: actor?.ip ?? '186.84.22.41',
      action,
      entity,
      detail,
    };
    this.update((d) => {
      d.audit.unshift(entry);
      if (d.audit.length > 400) d.audit.length = 400;
    });
    return entry;
  }

  appendNotification(
    userId: string,
    titleKey: string,
    bodyKey: string,
    params?: Record<string, string | number>,
    route?: string,
    txId?: string,
    users?: User[],
  ): void {
    void users;
    void txId;
    this.update((d) => {
      d.notifications.unshift({
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId,
        titleKey,
        bodyKey,
        params,
        createdAt: new Date().toISOString(),
        read: false,
        route,
      });
    });
  }
}
