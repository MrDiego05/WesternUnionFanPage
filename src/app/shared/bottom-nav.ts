import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '../core/i18n/t.pipe';
import { AuthService } from '../core/services/auth.service';

interface NavItem {
  key: string;
  labelKey: string;
  icon: string;
  route: string;
  exact: boolean;
}

@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav class="bottom-nav" [attr.aria-label]="'nav.main' | t">
      @for (item of items(); track item.key) {
        <a
          class="nav-item"
          [routerLink]="item.route"
          routerLinkActive="active"
          #rla="routerLinkActive"
          [routerLinkActiveOptions]="{ exact: item.exact }"
          [attr.aria-current]="rla.isActive ? 'page' : null"
        >
          <span class="nav-icon" [class.profile]="item.key === 'profile'">
            @if (item.key === 'profile') {
              @if (kind() === 'client' && user()?.avatar) {
                <img [src]="user()!.avatar" [alt]="user()!.name" />
              } @else {
                <span
                  class="profile-fallback"
                  [class.client]="kind() === 'client'"
                  [style.background]="kind() === 'client' ? '#e9e3f6' : '#1c1c21'"
                >
                  <span class="material-symbols-rounded">{{ kind() === 'client' ? 'person' : 'person' }}</span>
                </span>
              }
            } @else {
              <span class="material-symbols-rounded">{{ item.icon }}</span>
            }
          </span>
          <span class="nav-label">{{ item.labelKey | t }}</span>
        </a>
      }
    </nav>
  `,
  styles: `
    .bottom-nav {
      position: fixed;
      left: 50%;
      transform: translateX(-50%);
      bottom: calc(18px + env(safe-area-inset-bottom));
      z-index: 100;
      display: flex;
      align-items: center;
      gap: 2px;
      background: rgba(235, 232, 240, 0.94);
      backdrop-filter: blur(14px);
      border: 1px solid rgba(255, 255, 255, 0.7);
      border-radius: 999px;
      padding: 6px 10px;
      box-shadow: 0 16px 40px rgba(25, 22, 40, 0.16);
      max-width: calc(100vw - 20px);
    }
    .nav-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      min-width: 72px;
      padding: 5px 8px 6px;
      border-radius: 999px;
      color: var(--wu-ink);
      font-weight: 700;
    }
    .nav-icon {
      width: 52px;
      height: 44px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background-color 0.18s ease;
    }
    .nav-icon .material-symbols-rounded {
      font-size: 23px;
    }
    .nav-item:hover .nav-icon {
      background: rgba(255, 255, 255, 0.55);
    }
    .nav-item.active .nav-icon {
      background: var(--wu-yellow);
    }
    .nav-item.active .nav-icon.profile {
      background: transparent;
    }
    .nav-icon.profile img {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      object-fit: cover;
    }
    .nav-item.active .nav-icon.profile img,
    .nav-item.active .profile-fallback {
      box-shadow: 0 0 0 4px var(--wu-yellow);
      border-radius: 50%;
    }
    .profile-fallback {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #fff;
    }
    .profile-fallback.client {
      color: var(--wu-ink);
    }
    .nav-label {
      font-size: 0.68rem;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }
    @media (max-width: 420px) {
      .nav-item {
        min-width: 60px;
        padding-left: 4px;
        padding-right: 4px;
      }
      .nav-label {
        font-size: 0.62rem;
      }
      .nav-icon {
        width: 46px;
        height: 40px;
      }
    }
  `,
})
export class BottomNav {
  private readonly auth = inject(AuthService);
  readonly kind = input<'client' | 'cashier'>('client');
  readonly user = this.auth.currentUser;

  readonly items = computed<NavItem[]>(() => {
    if (this.kind() === 'cashier') {
      return [
        { key: 'home', labelKey: 'nav.cashierHome', icon: 'storefront', route: '/cajero', exact: true },
        { key: 'payout', labelKey: 'nav.payout', icon: 'download', route: '/cajero/cobro', exact: false },
        { key: 'send', labelKey: 'nav.agentSend', icon: 'currency_exchange', route: '/cajero/envio', exact: false },
        { key: 'close', labelKey: 'nav.closeShift', icon: 'lock', route: '/cajero/arqueo', exact: false },
        { key: 'profile', labelKey: 'nav.profile', icon: 'person', route: '/cajero/perfil', exact: false },
      ];
    }
    return [
      { key: 'home', labelKey: 'nav.home', icon: 'home', route: '/app/inicio', exact: true },
      { key: 'transfer', labelKey: 'nav.transfer', icon: 'swap_horiz', route: '/app/transferir', exact: false },
      { key: 'retiros', labelKey: 'nav.retiros', icon: 'payments', route: '/app/retiros', exact: false },
      { key: 'movements', labelKey: 'nav.movements', icon: 'history', route: '/app/movimientos', exact: false },
      { key: 'profile', labelKey: 'nav.profile', icon: 'person', route: '/app/perfil', exact: false },
    ];
  });
}
