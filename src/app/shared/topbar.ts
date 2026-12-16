import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { WuLogo } from './wu-logo';
import { LanguageSwitch } from './language-switch';
import { TranslatePipe } from '../core/i18n/t.pipe';
import { AuthService } from '../core/services/auth.service';
import { TransferService } from '../core/services/transfer.service';
import { FormatService } from '../core/format.service';
import { AppNotification } from '../core/models';

@Component({
  selector: 'app-topbar',
  imports: [RouterLink, WuLogo, LanguageSwitch, TranslatePipe],
  template: `
    <header class="topbar">
      <a [routerLink]="homeLink()" class="brand" aria-label="Western Union">
        <wu-logo />
      </a>
      <div class="actions">
        <app-language-switch />
        <div class="notif-wrap" (click)="$event.stopPropagation()">
          <button
            type="button"
            class="icon-btn"
            (click)="open.set(!open())"
            [attr.aria-expanded]="open()"
            [attr.aria-label]="'notif.title' | t"
          >
            <span class="material-symbols-rounded">notifications</span>
            @if (unread() > 0) {
              <span class="unread-badge">{{ unread() }}</span>
            }
          </button>
          @if (open()) {
            <div class="notif-panel" role="dialog" [attr.aria-label]="'notif.title' | t">
              <div class="notif-head">
                <strong>{{ 'notif.title' | t }}</strong>
                @if (unread() > 0) {
                  <button type="button" class="btn-link" (click)="markAllRead()">
                    {{ 'notif.markAll' | t }}
                  </button>
                }
              </div>
              @for (n of notifications(); track n.id) {
                <button
                  type="button"
                  class="notif-item"
                  [class.unread]="!n.read"
                  (click)="openNotification(n)"
                >
                  <span class="notif-dot"></span>
                  <span class="notif-body">
                    <span class="notif-title">{{ n.titleKey | t: n.params }}</span>
                    <span class="notif-text">{{ n.bodyKey | t: n.params }}</span>
                    <span class="notif-time">{{ fmt.dateTime(n.createdAt) }}</span>
                  </span>
                </button>
              } @empty {
                <p class="notif-empty">{{ 'notif.empty' | t }}</p>
              }
            </div>
          }
        </div>
      </div>
    </header>
  `,
  styles: `
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 20px 28px 8px;
      max-width: 1280px;
      margin: 0 auto;
    }
    .brand {
      display: inline-flex;
      border-radius: 12px;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .notif-wrap {
      position: relative;
    }
    .unread-badge {
      position: absolute;
      top: 4px;
      right: 3px;
      min-width: 17px;
      height: 17px;
      border-radius: 999px;
      background: var(--wu-yellow);
      border: 2px solid #fff;
      color: #111;
      font-size: 0.62rem;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 3px;
    }
    .notif-panel {
      position: absolute;
      right: 0;
      top: 52px;
      width: min(88vw, 360px);
      max-height: 440px;
      overflow-y: auto;
      background: #fff;
      border-radius: 22px;
      box-shadow: 0 24px 60px rgba(20, 18, 32, 0.2);
      border: 1px solid var(--wu-border);
      padding: 10px;
      z-index: 50;
    }
    .notif-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px 10px;
      font-size: 0.92rem;
    }
    .notif-item {
      width: 100%;
      display: flex;
      gap: 10px;
      align-items: flex-start;
      text-align: left;
      border: none;
      background: transparent;
      padding: 11px 10px;
      border-radius: 14px;
    }
    .notif-item:hover {
      background: var(--wu-lavender);
    }
    .notif-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-top: 5px;
      background: #d8d4e2;
      flex-shrink: 0;
    }
    .notif-item.unread .notif-dot {
      background: var(--wu-yellow);
      box-shadow: 0 0 0 2px #111;
    }
    .notif-body {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .notif-title {
      font-weight: 800;
      font-size: 0.84rem;
    }
    .notif-text {
      font-size: 0.78rem;
      color: var(--wu-muted);
    }
    .notif-time {
      font-size: 0.68rem;
      color: var(--wu-muted-2);
      margin-top: 2px;
    }
    .notif-empty {
      padding: 18px 10px;
      text-align: center;
      color: var(--wu-muted);
      font-size: 0.85rem;
    }
    @media (max-width: 640px) {
      .topbar {
        padding: 16px 16px 4px;
      }
    }
  `,
})
export class Topbar {
  readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  readonly fmt = inject(FormatService);
  private readonly router = inject(Router);

  readonly open = signal(false);

  readonly homeLink = computed(() => {
    const user = this.auth.currentUser();
    return user ? this.auth.homeForRole(user.role) : '/';
  });

  readonly notifications = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return [];
    return this.transfer.notificationsFor(user.id);
  });

  readonly unread = computed(() => this.notifications().filter((n) => !n.read).length);

  @HostListener('document:click')
  close(): void {
    this.open.set(false);
  }

  markAllRead(): void {
    const user = this.auth.currentUser();
    if (user) this.transfer.markAllRead(user.id);
  }

  openNotification(n: AppNotification): void {
    this.transfer.markNotificationRead(n.id);
    this.open.set(false);
    if (n.route) this.router.navigateByUrl(n.route);
  }
}
