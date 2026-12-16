import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Agency, Transaction, TrackingView } from '../core/models';
import { FormatService } from '../core/format.service';
import { I18nService } from '../core/i18n/i18n.service';
import { TranslatePipe } from '../core/i18n/t.pipe';
import { AgencyService } from '../core/services/agency.service';
import { StatusPill } from './status-pill';

interface TimelineStep {
  key: string;
  titleKey: string;
  icon: string;
  state: 'done' | 'current' | 'pending';
  sub: string;
}

@Component({
  selector: 'app-tracking-panel',
  imports: [RouterLink, TranslatePipe, StatusPill],
  template: `
    <section class="timeline-card">
      <div class="tl-head">
        <h2>{{ titleText() }}</h2>
        <app-status-pill [status]="view().status" />
      </div>
      <ol class="timeline">
        @for (step of steps(); track step.key; let i = $index) {
          <li class="tl-step" [class]="'tl-step ' + step.state">
            <div class="tl-rail">
              <span class="tl-dot">
                @if (step.state === 'done') {
                  <span class="material-symbols-rounded">check</span>
                } @else {
                  <span class="material-symbols-rounded">{{ step.icon }}</span>
                }
              </span>
              @if (!$last) {
                <span class="tl-line" [class.filled]="step.state === 'done'"></span>
              }
            </div>
            <div class="tl-copy">
              <strong>{{ (i + 1) + '. ' + (step.titleKey | t) }}</strong>
              <span>{{ step.sub }}</span>
            </div>
          </li>
        }
      </ol>
      @if (view().status === 'CANCELADO' && view().refunded) {
        <p class="refund-note">
          <span class="material-symbols-rounded icon-sm">undo</span>
          {{ 'tracking.refundedNote' | t }}
        </p>
      }
    </section>

    <div class="track-grid">
      <section class="card amount-card">
        <span class="eyebrow">{{ 'tracking.amountToReceive' | t }}</span>
        @if (!view().amountMasked && view().amountDest !== undefined) {
          <div class="big-amount">
            <strong>{{ fmt.money(view().amountDest!, view().currency!) }}</strong>
            <span>{{ view().currency }}</span>
          </div>
        } @else {
          <div class="big-amount masked">
            <strong>•••••</strong>
            <span>{{ view().currency }}</span>
          </div>
          <p class="small muted mask-note">
            <span class="material-symbols-rounded icon-sm">visibility_off</span>
            {{ 'tracking.amountMasked' | t }}
          </p>
        }

        <div class="party-list">
          <div class="party-row">
            <span class="party-avatar material-symbols-rounded">person</span>
            <div class="grow">
              <span class="eyebrow">{{ 'tracking.sender' | t }}</span>
              <strong>{{ view().maskedSender }}</strong>
            </div>
            <div class="text-right">
              <span class="eyebrow">{{ 'tracking.origin' | t }}</span>
              <strong>{{ fmt.country(view().originCountry ?? 'US') }}</strong>
            </div>
          </div>
          <div class="party-row">
            <span class="party-avatar material-symbols-rounded">person</span>
            <div class="grow">
              <span class="eyebrow">{{ 'tracking.beneficiary' | t }}</span>
              <strong>{{ view().maskedBeneficiary }}</strong>
            </div>
            <div class="text-right">
              <span class="eyebrow">{{ 'tracking.destination' | t }}</span>
              <strong>{{ fmt.country(view().destCountry ?? 'MX') }}</strong>
            </div>
          </div>
        </div>

        <div class="amount-actions">
          @if (mode() === 'owner' && ownerTx()) {
            <button type="button" class="btn btn-dark" (click)="pdfRequested.emit(ownerTx()!)">
              <span class="material-symbols-rounded">picture_as_pdf</span>
              {{ 'tracking.downloadPdf' | t }}
            </button>
          }
          @if (mode() === 'owner' && ownerTx()?.status === 'DISPONIBLE_PARA_COBRO') {
            <button type="button" class="btn btn-danger-soft" (click)="cancelRequested.emit(ownerTx()!)">
              <span class="material-symbols-rounded">cancel</span>
              {{ 'tracking.cancelTransfer' | t }}
            </button>
          }
          <a routerLink="/agencias" class="btn btn-yellow">
            <span class="material-symbols-rounded">location_on</span>
            {{ 'tracking.nearbyAgencies' | t }}
          </a>
        </div>
      </section>

      <section class="card agency-card">
        @if (agency(); as ag) {
          <h3>{{ ag.name }}</h3>
          <p class="small muted">{{ ag.address }}</p>

          <a class="mini-map" [href]="mapsUrl(ag)" target="_blank" rel="noopener" [attr.aria-label]="'tracking.openMaps' | t">
            <svg viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true">
              <rect width="400" height="190" fill="#e8efe9" />
              <path d="M-20 150 C 80 110, 150 120, 220 70 S 360 50, 430 10" stroke="#c4d6e8" stroke-width="26" fill="none" />
              <path d="M40 -10 C 70 50, 150 80, 180 200" stroke="#fff" stroke-width="10" fill="none" />
              <path d="M250 -10 C 240 60, 300 120, 280 200" stroke="#fff" stroke-width="8" fill="none" />
              <path d="M-10 60 L 410 90" stroke="#fff" stroke-width="7" fill="none" />
              <path d="M-10 120 L 410 140" stroke="#f6e6b0" stroke-width="10" fill="none" />
              <rect x="70" y="30" width="60" height="38" rx="6" fill="#d5e3d2" />
              <rect x="290" y="20" width="70" height="44" rx="6" fill="#d5e3d2" />
              <rect x="190" y="110" width="46" height="34" rx="5" fill="#e3dff0" />
              <rect x="90" y="130" width="54" height="30" rx="5" fill="#e3dff0" />
            </svg>
            <span class="map-pin"><span class="material-symbols-rounded">location_on</span></span>
            <span class="map-chip">
              <span class="material-symbols-rounded icon-sm">directions_walk</span>
              {{ 'tracking.mapChip' | t }}
            </span>
          </a>

          <div class="agency-facts">
            <div class="fact">
              <span class="eyebrow">{{ 'tracking.hours' | t }}</span>
              <strong>{{ agencySvc.mainHours(ag) }} h</strong>
            </div>
            <div class="fact">
              <span class="eyebrow">{{ 'tracking.availability' | t }}</span>
              <strong>{{ (ag.cashAvailable ? 'agencies.cashAvailable' : 'agencies.noCash') | t }}</strong>
            </div>
          </div>
          <div class="row wrap agency-tags">
            <span class="badge" [class]="'badge ' + (agencySvc.isOpen(ag) ? 'badge-green' : 'badge-gray')">
              {{ (agencySvc.isOpen(ag) ? 'agencies.open' : 'agencies.closed') | t }}
            </span>
            <span class="badge badge-soft">{{ 'delivery.' + view().deliveryMethod | t }}</span>
          </div>
          <a class="btn btn-soft btn-block" [href]="mapsUrl(ag)" target="_blank" rel="noopener">
            <span class="material-symbols-rounded">near_me</span>
            {{ 'tracking.howToGet' | t }}
          </a>
        } @else {
          <h3>{{ 'tracking.deliveryInfoTitle' | t }}</h3>
          <p class="small muted">{{ 'tracking.deliveryInfoText' | t }}</p>
          <div class="agency-facts">
            <div class="fact">
              <span class="eyebrow">{{ 'tracking.deliveryMethod' | t }}</span>
              <strong>{{ 'delivery.' + view().deliveryMethod | t }}</strong>
            </div>
            <div class="fact">
              <span class="eyebrow">{{ 'tracking.createdAt' | t }}</span>
              <strong>{{ fmt.dateTime(view().createdAt) }}</strong>
            </div>
          </div>
          <a routerLink="/agencias" class="btn btn-soft btn-block">
            <span class="material-symbols-rounded">location_on</span>
            {{ 'tracking.nearbyAgencies' | t }}
          </a>
        }
      </section>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .timeline-card {
      background: var(--wu-dark);
      color: #fff;
      border-radius: 28px;
      padding: clamp(22px, 3.5vw, 34px);
    }
    .tl-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 26px;
    }
    .tl-head h2 {
      font-size: clamp(1.2rem, 2.2vw, 1.65rem);
      font-weight: 700;
      letter-spacing: -0.025em;
    }
    .timeline {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 4px;
    }
    .tl-step {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .tl-rail {
      display: flex;
      align-items: center;
      gap: 0;
      margin-bottom: 12px;
    }
    .tl-dot {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #48484f;
      color: #9c9ca6;
    }
    .tl-dot .material-symbols-rounded {
      font-size: 21px;
    }
    .tl-line {
      height: 2px;
      flex: 1;
      background: #4d4d55;
      margin: 0 2px;
    }
    .tl-line.filled {
      background: #f1f0f4;
    }
    .tl-step.done .tl-dot {
      background: #fff;
      color: #111;
    }
    .tl-step.current .tl-dot {
      background: var(--wu-yellow);
      color: #111;
      box-shadow: 0 0 0 5px rgba(255, 216, 0, 0.18);
    }
    .tl-copy {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding-right: 12px;
    }
    .tl-copy strong {
      font-size: 0.86rem;
      font-weight: 700;
    }
    .tl-step.current .tl-copy strong {
      color: var(--wu-yellow);
    }
    .tl-copy span {
      font-size: 0.76rem;
      color: #b9b9c3;
      line-height: 1.3;
    }
    .tl-step.pending .tl-copy strong,
    .tl-step.pending .tl-copy span {
      color: #8f8f9a;
    }
    .refund-note {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 20px;
      background: rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 10px 14px;
      font-size: 0.82rem;
      color: #e6e5ea;
    }
    .track-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      gap: 20px;
      align-items: start;
    }
    .amount-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .big-amount {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 6px;
    }
    .big-amount strong {
      font-size: clamp(2rem, 4vw, 2.6rem);
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .big-amount span {
      font-size: 1rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .big-amount.masked strong {
      letter-spacing: 0.05em;
      color: var(--wu-muted-2);
    }
    .mask-note {
      display: flex;
      align-items: center;
      gap: 5px;
      margin-top: -10px;
    }
    .party-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 8px 0 6px;
    }
    .party-row {
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 12px 16px;
    }
    .party-avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--wu-muted);
      font-size: 20px;
      flex-shrink: 0;
    }
    .party-row > div {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .party-row strong {
      font-size: 0.88rem;
    }
    .amount-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .amount-actions .btn {
      flex: 1;
      min-width: 170px;
      font-size: 0.84rem;
      padding-left: 16px;
      padding-right: 16px;
    }
    .agency-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .agency-card h3 {
      font-size: 1.05rem;
      font-weight: 700;
    }
    .mini-map {
      position: relative;
      display: block;
      height: 170px;
      border-radius: 18px;
      overflow: hidden;
      margin-top: 2px;
    }
    .mini-map svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .map-pin {
      position: absolute;
      left: 50%;
      top: 46%;
      transform: translate(-50%, -50%);
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--wu-red);
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 18px rgba(217, 45, 32, 0.4);
      border: 3px solid #fff;
    }
    .map-chip {
      position: absolute;
      left: 12px;
      bottom: 12px;
      background: #fff;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 0.72rem;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
    }
    .agency-facts {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .fact {
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .fact strong {
      font-size: 0.84rem;
    }
    .agency-tags {
      margin: 2px 0;
    }
    @media (max-width: 900px) {
      .track-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 680px) {
      .timeline {
        grid-template-columns: 1fr;
        gap: 0;
      }
      .tl-step {
        flex-direction: row;
        gap: 12px;
        padding-bottom: 18px;
      }
      .tl-rail {
        flex-direction: column;
        margin-bottom: 0;
      }
      .tl-line {
        width: 2px;
        height: 38px;
        flex: none;
        margin: 2px 0;
      }
      .tl-copy {
        padding-top: 4px;
      }
    }
  `,
})
export class TrackingPanel {
  readonly fmt = inject(FormatService);
  private readonly i18n = inject(I18nService);
  readonly agencySvc = inject(AgencyService);

  readonly view = input.required<TrackingView>();
  readonly agency = input<Agency | null>(null);
  readonly ownerTx = input<Transaction | null>(null);
  readonly mode = input<'owner' | 'public'>('public');

  readonly cancelRequested = output<Transaction>();
  readonly pdfRequested = output<Transaction>();

  readonly titleText = computed(() => {
    const v = this.view();
    this.i18n.lang();
    switch (v.status) {
      case 'DISPONIBLE_PARA_COBRO':
        return v.deliveryMethod === 'cash'
          ? this.i18n.t('tracking.title.availableCash')
          : this.i18n.t('tracking.title.availableDigital');
      case 'COBRADO':
        return v.deliveryMethod === 'cash'
          ? this.i18n.t('tracking.title.paidCash')
          : this.i18n.t('tracking.title.paidDigital');
      case 'EN_REVISION_KYC':
        return this.i18n.t('tracking.title.kyc');
      case 'EN_REVISION_CUMPLIMIENTO':
        return this.i18n.t('tracking.title.compliance');
      case 'CANCELADO':
        return this.i18n.t('tracking.title.cancelled');
      default:
        return this.i18n.t('tracking.title.initiated');
    }
  });

  readonly steps = computed<TimelineStep[]>(() => {
    this.i18n.lang();
    const v = this.view();
    const tl = v.timeline;
    const t = (k: string) => this.i18n.t(k);
    const stamp = (iso?: string, fallbackKey = 'tracking.pending') =>
      iso ? `${this.fmt.date(iso, 'dayMonth')}, ${this.fmt.time(iso)}` : t(fallbackKey);

    const step1: TimelineStep = {
      key: 'iniciado',
      titleKey: 'tracking.step.initiated',
      icon: 'schedule',
      state: v.status === 'INICIADO' ? 'current' : 'done',
      sub: stamp(tl.iniciado),
    };
    const isReview = v.status === 'EN_REVISION_KYC' || v.status === 'EN_REVISION_CUMPLIMIENTO';

    if (v.status === 'CANCELADO') {
      const step2: TimelineStep = {
        key: 'transito',
        titleKey: 'tracking.step.transit',
        icon: 'local_shipping',
        state: 'done',
        sub: stamp(tl.enTransito, 'tracking.stepNotReached'),
      };
      const stepCancel: TimelineStep = {
        key: 'cancelado',
        titleKey: 'tracking.step.cancelled',
        icon: 'cancel',
        state: 'current',
        sub: stamp(tl.cancelado),
      };
      return [step1, step2, stepCancel];
    }

    const step2: TimelineStep = {
      key: 'transito',
      titleKey: 'tracking.step.transit',
      icon: 'local_shipping',
      state: isReview ? 'current' : v.status === 'INICIADO' ? 'pending' : 'done',
      sub: isReview
        ? t(v.status === 'EN_REVISION_KYC' ? 'tracking.reviewKycSub' : 'tracking.reviewComplianceSub')
        : stamp(tl.enTransito, 'tracking.pending'),
    };

    const step3Done = v.status === 'DISPONIBLE_PARA_COBRO' || v.status === 'COBRADO';
    const step3: TimelineStep = {
      key: 'listo',
      titleKey: 'tracking.step.ready',
      icon: 'storefront',
      state: v.status === 'DISPONIBLE_PARA_COBRO' ? 'current' : step3Done ? 'done' : 'pending',
      sub: step3Done
        ? stamp(tl.disponible, 'tracking.readyNow')
        : t(v.status === 'INICIADO' || isReview ? 'tracking.pending' : 'tracking.stepNotReached'),
    };

    const step4: TimelineStep = {
      key: 'cobrado',
      titleKey: v.deliveryMethod === 'cash' ? 'tracking.step.paid' : 'tracking.step.credited',
      icon: 'task_alt',
      state: v.status === 'COBRADO' ? 'done' : 'pending',
      sub:
        v.status === 'COBRADO'
          ? stamp(tl.cobrado)
          : t(v.deliveryMethod === 'cash' ? 'tracking.pendingWindow' : 'tracking.pendingAccount'),
    };

    if (v.status === 'INICIADO') return [step1, step2];

    return [step1, step2, step3, step4];
  });

  mapsUrl(agency: Agency): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${agency.name}, ${agency.address}`)}`;
  }
}
