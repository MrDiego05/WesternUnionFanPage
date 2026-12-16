import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { FormatService } from '../../core/format.service';
import { StatusBadge } from '../../shared/status-badge';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, TranslatePipe, StatusBadge],
  template: `
    <div class="page">
      <section class="promo-banner">
        <div class="promo-copy">
          <h1>
            {{ 'home.heroLine1' | t }}
            <span class="hl">{{ 'home.heroHighlight' | t }}</span>
          </h1>
          <p>{{ 'home.heroText' | t }}</p>
          <a routerLink="/app/transferir" class="btn btn-yellow btn-lg">{{ 'home.cta' | t }}</a>
        </div>
        <div class="promo-art" aria-hidden="true">
          <span class="orb orb-1"></span>
          <span class="orb orb-2"></span>
          <span class="material-symbols-rounded promo-icon">currency_exchange</span>
        </div>
      </section>

      <section class="services">
        <div class="row-between">
          <h2 class="title-xl">{{ 'home.frequent' | t }}</h2>
          <a routerLink="/app/movimientos" class="btn-link">{{ 'home.viewAll' | t }}</a>
        </div>
        <div class="service-grid">
          <a routerLink="/app/transferir" class="service-card">
            <span class="material-symbols-rounded">currency_exchange</span>
            <span>{{ 'home.serviceSend' | t }}</span>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </a>
          <a routerLink="/app/retiros" class="service-card">
            <span class="material-symbols-rounded">payments</span>
            <span>{{ 'home.serviceWithdraw' | t }}</span>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </a>
          <a routerLink="/agencias" class="service-card">
            <span class="material-symbols-rounded">location_on</span>
            <span>{{ 'home.serviceAgents' | t }}</span>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </a>
        </div>
      </section>

      <section class="home-extra">
        <div class="card">
          <div class="row-between" style="margin-bottom: 12px">
            <h2 class="section-title">{{ 'home.recent' | t }}</h2>
            <a routerLink="/app/movimientos" class="btn-link">{{ 'home.seeMovements' | t }}</a>
          </div>
          @for (tx of recent(); track tx.id) {
            <div class="recent-row">
              <span class="recent-icon">
                <span class="material-symbols-rounded">{{ tx.direction === 'in' ? 'south_west' : 'north_east' }}</span>
              </span>
              <div class="grow">
                <strong>{{ tx.beneficiaryName }}</strong>
                <div class="small muted">
                  {{ fmt.country(tx.beneficiaryCountry) }} · MTCN {{ fmt.formatMtcn(tx.mtcn) }}
                </div>
              </div>
              <div class="text-right">
                <div class="amount">
                  {{ tx.direction === 'in' ? '+' : '-' }}{{ fmt.money(tx.amountOrigin, tx.senderCurrency, true) }}
                </div>
                <app-status-badge [status]="tx.status" />
              </div>
            </div>
          } @empty {
            <p class="muted small">{{ 'movements.empty' | t }}</p>
          }
        </div>

        <div class="card kyc-card">
          <span class="kyc-icon">
            <span class="material-symbols-rounded">verified_user</span>
          </span>
          <h2 class="section-title">{{ 'home.kycTitle' | t }}</h2>
          <p class="muted small">{{ 'home.kycText' | t: { level: user()?.kycLevel ?? 0 } }}</p>
          <div class="kyc-progress">
            <span [class.on]="(user()?.kycLevel ?? 0) >= 1"></span>
            <span [class.on]="(user()?.kycLevel ?? 0) >= 2"></span>
          </div>
          <div class="row wrap">
            <a routerLink="/app/perfil" class="btn btn-soft btn-sm">{{ 'home.viewProfile' | t }}</a>
            <a routerLink="/app/transferir" class="btn btn-yellow btn-sm">{{ 'home.startTransfer' | t }}</a>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: `
    .promo-banner {
      background:
        radial-gradient(circle at 88% 20%, rgba(255, 216, 0, 0.16), transparent 32%),
        linear-gradient(100deg, #0c0c0f 0%, #1d1d20 48%, #525256 100%);
      color: #fff;
      border-radius: 30px;
      padding: clamp(26px, 4vw, 44px);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      min-height: 270px;
      overflow: hidden;
      position: relative;
    }
    .promo-copy {
      max-width: 560px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      position: relative;
      z-index: 1;
    }
    .promo-copy h1 {
      font-size: clamp(1.6rem, 3.4vw, 2.35rem);
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.18;
    }
    .hl {
      display: block;
      color: var(--wu-yellow);
      font-weight: 800;
    }
    .promo-copy p {
      color: #cfcfd6;
      font-size: 0.95rem;
      line-height: 1.5;
      max-width: 42ch;
    }
    .promo-copy .btn {
      align-self: flex-start;
      margin-top: 6px;
    }
    .promo-art {
      position: relative;
      width: 180px;
      height: 170px;
      flex-shrink: 0;
      display: none;
      align-items: center;
      justify-content: center;
    }
    .orb {
      position: absolute;
      border-radius: 50%;
    }
    .orb-1 {
      width: 160px;
      height: 160px;
      border: 2px dashed rgba(255, 255, 255, 0.2);
      animation: spin 26s linear infinite;
    }
    .orb-2 {
      width: 110px;
      height: 110px;
      background: rgba(255, 216, 0, 0.14);
    }
    .promo-icon {
      font-size: 60px;
      color: var(--wu-yellow);
      position: relative;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    .services {
      margin-top: 26px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .service-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
    .service-card {
      background: var(--wu-yellow);
      border-radius: 22px;
      padding: 20px 22px;
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 700;
      font-size: 1rem;
      color: var(--wu-black);
      transition:
        transform 0.16s ease,
        box-shadow 0.16s ease;
    }
    .service-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 26px rgba(255, 216, 0, 0.35);
    }
    .service-card > span:nth-child(2) {
      flex: 1;
    }
    .service-card .arrow {
      font-size: 20px;
      opacity: 0.55;
    }
    .home-extra {
      margin-top: 24px;
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .recent-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
      border-top: 1px solid var(--wu-border);
    }
    .recent-icon {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .recent-icon .material-symbols-rounded {
      font-size: 20px;
    }
    .amount {
      font-weight: 800;
      font-size: 0.92rem;
      white-space: nowrap;
    }
    .kyc-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .kyc-icon {
      width: 48px;
      height: 48px;
      border-radius: 16px;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #6c4f00;
    }
    .kyc-progress {
      display: flex;
      gap: 6px;
    }
    .kyc-progress span {
      height: 6px;
      flex: 1;
      border-radius: 6px;
      background: var(--wu-lavender);
    }
    .kyc-progress span.on {
      background: var(--wu-yellow);
    }
    @media (min-width: 900px) {
      .promo-art {
        display: flex;
      }
    }
    @media (max-width: 860px) {
      .service-grid {
        grid-template-columns: 1fr;
      }
      .home-extra {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class HomePage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  readonly fmt = inject(FormatService);

  readonly user = this.auth.currentUser;
  readonly recent = computed(() => {
    const u = this.user();
    return u ? this.transfer.transactionsForUser(u.id).slice(0, 3) : [];
  });
}
