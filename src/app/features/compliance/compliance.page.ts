import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { convertToUsd } from '../../core/currency';
import { Transaction } from '../../core/models';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';
import { StatusBadge } from '../../shared/status-badge';

type Decision = 'release' | 'reject';

@Component({
  selector: 'app-compliance-page',
  imports: [FormsModule, RouterLink, TranslatePipe, WuLogo, LanguageSwitch, StatusBadge],
  template: `
    <div class="comp-page">
      <header class="comp-header">
        <a routerLink="/" class="brand" aria-label="Western Union"><wu-logo /></a>
        <div class="head-right">
          <div class="officer-chip">
            <span class="officer-avatar">{{ fmt.initials(officer()?.name ?? 'AML') }}</span>
            <span class="officer-info">
              <strong>{{ officer()?.name }}</strong>
              <small>{{ 'compliance.officerRole' | t }} · {{ officer()?.employeeCode }}</small>
            </span>
          </div>
          <app-language-switch />
          <button type="button" class="icon-btn soft" (click)="askLogout.set(true)" [attr.aria-label]="'profile.logout' | t">
            <span class="material-symbols-rounded">logout</span>
          </button>
        </div>
      </header>

      <main class="page">
        <div class="page-head">
          <div>
            <span class="eyebrow">{{ 'compliance.eyebrow' | t }}</span>
            <h1 class="page-title">{{ 'compliance.title' | t }}</h1>
            <p class="page-subtitle">{{ 'compliance.subtitle' | t }}</p>
          </div>
          <div class="utc-chip small">
            <span class="material-symbols-rounded icon-sm">schedule</span>
            <span>{{ 'compliance.utcNow' | t }}: <strong>{{ utcNow() }}</strong></span>
          </div>
        </div>

        <section class="metrics" [attr.aria-label]="'compliance.metricsLabel' | t">
          <div class="metric-card">
            <span class="metric-label">{{ 'compliance.metricQueue' | t }}</span>
            <strong>{{ queue().length }}</strong>
            <span class="small muted">{{ 'compliance.metricQueueSub' | t }}</span>
            <span class="metric-icon material-symbols-rounded">folder_open</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">{{ 'compliance.metricAml' | t }}</span>
            <strong>{{ amlCount() }}</strong>
            <span class="small muted">{{ 'compliance.metricAmlSub' | t }}</span>
            <span class="metric-icon amber material-symbols-rounded">gavel</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">{{ 'compliance.metricKyc' | t }}</span>
            <strong>{{ kycCount() }}</strong>
            <span class="small muted">{{ 'compliance.metricKycSub' | t }}</span>
            <span class="metric-icon material-symbols-rounded">fact_check</span>
          </div>
          <div class="metric-card dark">
            <span class="metric-label">{{ 'compliance.metricVolume' | t }}</span>
            <strong class="yellow">{{ fmt.money(volumeUsd(), 'USD', true) }}</strong>
            <span class="small metric-sub">{{ 'compliance.metricVolumeSub' | t }}</span>
            <span class="metric-icon yellow material-symbols-rounded">account_balance_wallet</span>
          </div>
        </section>

        <div class="comp-layout">
          <section class="queue-col" [attr.aria-label]="'compliance.queueTitle' | t">
            <div class="row-between col-head">
              <h2 class="section-title">{{ 'compliance.queueTitle' | t }}</h2>
              <span class="badge" [class]="'badge ' + (queue().length ? 'badge-red' : 'badge-green')">{{ queue().length }}</span>
            </div>

            @for (tx of queue(); track tx.id) {
              <button type="button" class="case-item" [class.selected]="selected()?.id === tx.id" (click)="select(tx.id)">
                <div class="row-between case-top">
                  <span class="mtcn mono">{{ fmt.formatMtcn(tx.mtcn) }}</span>
                  <app-status-badge [status]="tx.status" />
                </div>
                <div class="case-parties">
                  <strong>{{ tx.senderName }}</strong>
                  <span class="material-symbols-rounded icon-sm muted-ic">arrow_forward</span>
                  <strong>{{ tx.beneficiaryName }}</strong>
                </div>
                <div class="row-between case-bottom">
                  <span class="case-amount">{{ fmt.money(tx.totalPaid, tx.senderCurrency, true) }}</span>
                  <span class="small muted">{{ fmt.dateTime(tx.createdAt) }}</span>
                </div>
                <div class="row wrap case-flags">
                  @for (flag of tx.amlFlags ?? []; track flag) {
                    <span class="badge badge-red">{{ flagLabel(flag) }}</span>
                  }
                  <span class="badge badge-soft">{{ 'delivery.' + tx.deliveryMethod | t }}</span>
                </div>
              </button>
            } @empty {
              <div class="card empty-queue">
                <span class="material-symbols-rounded">task_alt</span>
                <h3 class="section-title">{{ 'compliance.emptyQueueTitle' | t }}</h3>
                <p class="small muted">{{ 'compliance.emptyQueueText' | t }}</p>
              </div>
            }
          </section>

          <section class="detail-col">
            @if (selected(); as tx) {
              <article class="card case-detail">
                <div class="detail-head">
                  <div>
                    <span class="eyebrow">{{ 'compliance.caseFile' | t }}</span>
                    <h2 class="detail-mtcn">{{ fmt.formatMtcn(tx.mtcn) }}</h2>
                  </div>
                  <div class="text-right">
                    <app-status-badge [status]="tx.status" />
                    <div class="small muted" style="margin-top: 4px">{{ 'movements.channel.' + (tx.channel ?? 'web') | t }}</div>
                  </div>
                </div>

                <div class="row wrap flags-row">
                  @for (flag of tx.amlFlags ?? []; track flag) {
                    <span class="badge badge-red"><span class="material-symbols-rounded" style="font-size: 14px">flag</span>{{ flagLabel(flag) }}</span>
                  }
                  <span class="badge badge-soft">{{ 'compliance.kycLevel' | t: { level: tx.senderKycLevel ?? 0 } }}</span>
                  <span class="badge badge-soft">{{ 'compliance.risk' | t }}: {{ riskLabel(tx.senderRisk) }}</span>
                </div>

                <div class="parties">
                  <div class="party panel-lavender">
                    <span class="eyebrow">{{ 'compliance.sender' | t }}</span>
                    <strong>{{ tx.senderName }}</strong>
                    <span class="small muted">{{ fmt.country(tx.senderCountry) }} · {{ tx.senderCurrency }}</span>
                    @if (tx.senderDocument) {
                      <span class="small muted"><span class="material-symbols-rounded icon-sm">badge</span> {{ tx.senderDocument }}</span>
                    }
                    @if (tx.senderPhone) {
                      <span class="small muted"><span class="material-symbols-rounded icon-sm">call</span> {{ tx.senderPhone }}</span>
                    }
                  </div>
                  <div class="party panel-lavender">
                    <span class="eyebrow">{{ 'compliance.beneficiary' | t }}</span>
                    <strong>{{ tx.beneficiaryName }}</strong>
                    <span class="small muted">{{ tx.beneficiaryCity ? tx.beneficiaryCity + ', ' : '' }}{{ fmt.country(tx.beneficiaryCountry) }} · {{ tx.beneficiaryCurrency }}</span>
                    <span class="small muted"><span class="material-symbols-rounded icon-sm">payments</span> {{ 'delivery.' + tx.deliveryMethod | t }}</span>
                  </div>
                </div>

                <div class="breakdown">
                  <div class="b-row"><span>{{ 'compliance.amountSent' | t }}</span><strong>{{ fmt.money(tx.amountOrigin, tx.senderCurrency, true) }}</strong></div>
                  <div class="b-row"><span>{{ 'compliance.fee' | t }}</span><strong>{{ tx.fee === 0 ? ('transfer.promoFree' | t) : fmt.money(tx.fee, tx.senderCurrency, true) }}</strong></div>
                  <div class="b-row"><span>{{ 'compliance.rate' | t }}</span><strong>{{ fmt.rateLabel(tx.fxRate, tx.senderCurrency, tx.beneficiaryCurrency) }}</strong></div>
                  <div class="b-row"><span>{{ 'compliance.totalPaid' | t }}</span><strong>{{ fmt.money(tx.totalPaid, tx.senderCurrency, true) }}</strong></div>
                  <div class="b-row highlight"><span>{{ 'compliance.amountDest' | t }}</span><strong>{{ fmt.money(tx.amountDest, tx.beneficiaryCurrency, true) }}</strong></div>
                </div>

                @if (tx.complianceReason) {
                  <div class="reason-box" role="note">
                    <span class="material-symbols-rounded">policy</span>
                    <div>
                      <strong class="small">{{ 'compliance.alertReason' | t }}</strong>
                      <p class="small">{{ tx.complianceReason }}</p>
                    </div>
                  </div>
                }

                <div class="docs-block">
                  <div class="row-between">
                    <h3 class="section-title" style="font-size: 1rem">{{ 'compliance.kycDocs' | t }}</h3>
                    @if (tx.kycDocs) {
                      <span class="small muted">{{ 'compliance.docsHint' | t }}</span>
                    }
                  </div>
                  @if (tx.kycDocs; as docs) {
                    <div class="docs-grid">
                      @if (docs.idFront) {
                        <button type="button" class="doc-thumb" (click)="lightbox.set(docs.idFront)">
                          <img [src]="docs.idFront" [alt]="'kyc.front' | t" />
                          <span>{{ 'kyc.front' | t }}</span>
                        </button>
                      }
                      @if (docs.idBack) {
                        <button type="button" class="doc-thumb" (click)="lightbox.set(docs.idBack)">
                          <img [src]="docs.idBack" [alt]="'kyc.back' | t" />
                          <span>{{ 'kyc.back' | t }}</span>
                        </button>
                      }
                      @if (docs.selfie) {
                        <button type="button" class="doc-thumb" (click)="lightbox.set(docs.selfie)">
                          <img [src]="docs.selfie" [alt]="'kyc.selfie' | t" />
                          <span>{{ 'kyc.selfie' | t }}</span>
                        </button>
                      }
                    </div>
                  } @else {
                    <p class="small muted">{{ 'compliance.noDocs' | t }}</p>
                  }
                </div>

                <div class="decision">
                  <label class="field-label" for="comp-reason">{{ 'compliance.decisionNotes' | t }}</label>
                  <div class="input-wrap">
                    <textarea
                      id="comp-reason"
                      name="reason"
                      [ngModel]="reason()"
                      (ngModelChange)="onReasonChange($event)"
                      rows="3"
                      [placeholder]="'compliance.decisionPlaceholder' | t"
                      maxlength="400"
                    ></textarea>
                  </div>
                  @if (decisionError()) {
                    <p class="field-error" role="alert">
                      <span class="material-symbols-rounded icon-sm">{{ decisionError() }}</span>
                    </p>
                  }
                  <div class="decision-actions">
                    <button type="button" class="btn btn-yellow btn-lg" (click)="askDecision('release')">
                      <span class="material-symbols-rounded">lock_open</span>
                      {{ 'compliance.release' | t }}
                    </button>
                    <button type="button" class="btn btn-dark btn-lg" (click)="askDecision('reject')">
                      <span class="material-symbols-rounded">undo</span>
                      {{ 'compliance.reject' | t }}
                    </button>
                  </div>
                  <p class="small muted">{{ 'compliance.decisionHint' | t }}</p>
                </div>
              </article>
            } @else {
              <div class="card empty-detail">
                <span class="material-symbols-rounded">verified_user</span>
                <h3 class="title-xl">{{ 'compliance.noCaseTitle' | t }}</h3>
                <p class="muted small">{{ 'compliance.noCaseText' | t }}</p>
              </div>
            }
          </section>
        </div>

        <section class="card audit-card">
          <div class="row-between audit-head">
            <div>
              <h2 class="section-title"><span class="material-symbols-rounded">history</span> {{ 'compliance.auditTitle' | t }}</h2>
              <p class="small muted">{{ 'compliance.auditSubtitle' | t }}</p>
            </div>
            <div class="row wrap">
              <span class="badge badge-soft">{{ 'compliance.auditReadOnly' | t }}</span>
              <span class="badge badge-soft">{{ 'compliance.auditCount' | t: { count: auditTotal() } }}</span>
            </div>
          </div>
          <div class="audit-scroll">
            <table class="audit-table">
              <thead>
                <tr>
                  <th>{{ 'compliance.audit.colTime' | t }}</th>
                  <th>{{ 'compliance.audit.colUser' | t }}</th>
                  <th>{{ 'compliance.audit.colIp' | t }}</th>
                  <th>{{ 'compliance.audit.colAction' | t }}</th>
                  <th>{{ 'compliance.audit.colEntity' | t }}</th>
                  <th>{{ 'compliance.audit.colDetail' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (entry of auditEntries(); track entry.id) {
                  <tr>
                    <td class="mono nowrap">{{ fmt.utcDateTime(entry.timestamp) }}</td>
                    <td>{{ entry.userName }}<div class="small muted mono">{{ entry.userId }}</div></td>
                    <td class="mono nowrap">{{ entry.ip }}</td>
                    <td><span class="badge" [class]="'badge ' + auditClass(entry.action)">{{ actionLabel(entry.action) }}</span></td>
                    <td class="nowrap">{{ entry.entity }}</td>
                    <td class="detail-cell">{{ entry.detail }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="small muted" style="text-align: center; padding: 20px">{{ 'compliance.auditEmpty' | t }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (auditTotal() > auditEntries().length) {
            <p class="small muted audit-more">{{ 'compliance.auditShowing' | t: { shown: auditEntries().length, total: auditTotal() } }}</p>
          }
        </section>
      </main>

      @if (confirmDecision(); as decision) {
        @if (selected(); as tx) {
          <div class="modal-backdrop" style="z-index: 1100" (click)="confirmDecision.set(null)">
            <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
              <h2 class="title-xl">{{ (decision === 'release' ? 'compliance.confirmReleaseTitle' : 'compliance.confirmRejectTitle') | t }}</h2>
              <p class="muted" style="margin: 10px 0 6px">
                {{ (decision === 'release' ? 'compliance.confirmReleaseText' : 'compliance.confirmRejectText') | t: { mtcn: fmt.formatMtcn(tx.mtcn), amount: fmt.money(tx.amountDest, tx.beneficiaryCurrency, true) } }}
              </p>
              <p class="small muted" style="margin-bottom: 18px">{{ 'compliance.confirmIrreversible' | t }}</p>
              <div class="row wrap" style="justify-content: flex-end">
                <button type="button" class="btn btn-soft" (click)="confirmDecision.set(null)">{{ 'common.cancel' | t }}</button>
                <button
                  type="button"
                  class="btn"
                  [class.btn-yellow]="decision === 'release'"
                  [class.btn-danger]="decision === 'reject'"
                  (click)="executeDecision()"
                >
                  <span class="material-symbols-rounded">{{ decision === 'release' ? 'lock_open' : 'undo' }}</span>
                  {{ (decision === 'release' ? 'compliance.release' : 'compliance.reject') | t }}
                </button>
              </div>
            </div>
          </div>
        }
      }

      @if (lightbox(); as src) {
        <div class="modal-backdrop" style="z-index: 1200" (click)="lightbox.set(null)">
          <div class="lightbox" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <img [src]="src" [alt]="'compliance.docPreview' | t" />
            <button type="button" class="icon-btn lightbox-close" (click)="lightbox.set(null)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
        </div>
      }

      @if (askLogout()) {
        <div class="modal-backdrop" style="z-index: 1100" (click)="askLogout.set(false)">
          <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <h2 class="title-xl">{{ 'profile.logoutTitle' | t }}</h2>
            <p class="muted" style="margin: 10px 0 18px">{{ 'profile.logoutText' | t }}</p>
            <div class="row wrap" style="justify-content: flex-end">
              <button type="button" class="btn btn-soft" (click)="askLogout.set(false)">{{ 'common.cancel' | t }}</button>
              <button type="button" class="btn btn-dark" (click)="logout()">{{ 'profile.logout' | t }}</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .comp-page {
      min-height: 100vh;
      background: var(--wu-bg);
    }
    .comp-header {
      max-width: 1280px;
      margin: 0 auto;
      padding: 18px 24px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .brand {
      display: inline-flex;
      border-radius: 12px;
    }
    .head-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .officer-chip {
      display: flex;
      align-items: center;
      gap: 9px;
      background: #fff;
      border-radius: 999px;
      padding: 5px 16px 5px 5px;
      box-shadow: var(--wu-shadow-soft);
    }
    .officer-avatar {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: #1c1c21;
      color: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.8rem;
    }
    .officer-info {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .officer-info strong {
      font-size: 0.82rem;
    }
    .officer-info small {
      font-size: 0.66rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .utc-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #fff;
      border-radius: 999px;
      padding: 9px 16px;
      box-shadow: var(--wu-shadow-soft);
      color: var(--wu-muted);
      white-space: nowrap;
    }
    .utc-chip strong {
      color: var(--wu-ink);
      font-variant-numeric: tabular-nums;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 20px;
    }
    .metric-card {
      position: relative;
      background: #fff;
      border-radius: 22px;
      padding: 18px 20px;
      box-shadow: var(--wu-shadow-soft);
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-height: 124px;
    }
    .metric-label {
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--wu-muted);
    }
    .metric-card strong {
      font-size: clamp(1.5rem, 2.6vw, 2rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.1;
    }
    .metric-card.dark {
      background: var(--wu-dark);
      color: #fff;
    }
    .metric-card.dark .metric-label {
      color: #c9c8d2;
    }
    .metric-card strong.yellow {
      color: var(--wu-yellow);
      font-size: clamp(1.25rem, 2.1vw, 1.65rem);
    }
    .metric-sub {
      color: #b9b9c3;
    }
    .metric-icon {
      position: absolute;
      top: 16px;
      right: 16px;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 19px;
    }
    .metric-icon.amber {
      background: var(--wu-amber-soft);
      color: var(--wu-amber);
    }
    .metric-icon.yellow {
      background: rgba(255, 216, 0, 0.16);
      color: var(--wu-yellow);
    }
    .comp-layout {
      display: grid;
      grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr);
      gap: 20px;
      align-items: start;
      margin-bottom: 20px;
    }
    .col-head {
      margin-bottom: 10px;
    }
    .case-item {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
      text-align: left;
      background: #fff;
      border: 2px solid transparent;
      border-radius: 20px;
      padding: 14px 16px;
      margin-bottom: 10px;
      box-shadow: 0 4px 14px rgba(20, 18, 32, 0.04);
    }
    .case-item:hover {
      background: #fdfcff;
    }
    .case-item.selected {
      border-color: #111;
      box-shadow: 0 12px 28px rgba(20, 18, 32, 0.1);
    }
    .mtcn {
      font-weight: 800;
      font-size: 0.95rem;
      letter-spacing: 0.03em;
      font-variant-numeric: tabular-nums;
    }
    .mono {
      font-variant-numeric: tabular-nums;
    }
    .case-parties {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      font-size: 0.86rem;
    }
    .case-amount {
      font-weight: 800;
      font-size: 1.05rem;
      letter-spacing: -0.01em;
    }
    .case-flags .badge {
      font-size: 0.64rem;
      padding: 4px 8px;
    }
    .muted-ic {
      color: var(--wu-muted-2);
    }
    .empty-queue,
    .empty-detail {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 8px;
      padding: 40px 22px;
      box-shadow: none;
      border: 1px solid var(--wu-border);
    }
    .empty-queue > .material-symbols-rounded,
    .empty-detail > .material-symbols-rounded {
      font-size: 44px;
      color: var(--wu-green);
    }
    .case-detail {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .detail-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .detail-mtcn {
      font-size: clamp(1.5rem, 3vw, 2rem);
      font-weight: 800;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
    }
    .flags-row .badge {
      font-size: 0.68rem;
    }
    .parties {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .party {
      display: flex;
      flex-direction: column;
      gap: 3px;
      word-break: break-word;
    }
    .party strong {
      font-size: 0.94rem;
    }
    .party .small {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .breakdown {
      display: flex;
      flex-direction: column;
      gap: 7px;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px 16px;
    }
    .b-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.84rem;
      color: var(--wu-muted);
    }
    .b-row strong {
      color: var(--wu-ink);
      text-align: right;
    }
    .b-row.highlight {
      border-top: 1px solid var(--wu-lavender-3);
      padding-top: 8px;
      color: var(--wu-ink);
      font-weight: 700;
    }
    .b-row.highlight strong {
      font-size: 1rem;
      font-weight: 800;
    }
    .reason-box {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      background: #fff5f4;
      border: 1px solid #fbd5d3;
      color: #8f1d14;
      border-radius: 16px;
      padding: 12px 14px;
    }
    .reason-box strong {
      display: block;
      margin-bottom: 2px;
    }
    .docs-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      margin-top: 8px;
    }
    .doc-thumb {
      display: flex;
      flex-direction: column;
      gap: 6px;
      border: 1px solid var(--wu-border);
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 6px;
      font-size: 0.72rem;
      font-weight: 700;
      text-align: left;
    }
    .doc-thumb:hover {
      border-color: #111;
    }
    .doc-thumb img {
      width: 100%;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: 10px;
    }
    .decision {
      display: flex;
      flex-direction: column;
      gap: 8px;
      border-top: 1px solid var(--wu-border);
      padding-top: 14px;
    }
    .decision-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-top: 4px;
    }
    .decision-actions .btn {
      font-size: 0.86rem;
      padding-left: 14px;
      padding-right: 14px;
    }
    .field-error {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .audit-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .audit-head {
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .audit-head .section-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .audit-scroll {
      overflow-x: auto;
      border: 1px solid var(--wu-border);
      border-radius: 16px;
    }
    .audit-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.78rem;
      min-width: 860px;
    }
    .audit-table th {
      text-align: left;
      font-size: 0.66rem;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: var(--wu-muted);
      background: var(--wu-lavender);
      padding: 10px 12px;
      white-space: nowrap;
    }
    .audit-table td {
      padding: 10px 12px;
      border-top: 1px solid var(--wu-border);
      vertical-align: top;
    }
    .audit-table td.nowrap {
      white-space: nowrap;
    }
    .audit-table .badge {
      font-size: 0.64rem;
      padding: 4px 8px;
    }
    .detail-cell {
      min-width: 260px;
      color: var(--wu-muted);
      line-height: 1.4;
    }
    .audit-more {
      text-align: right;
    }
    .lightbox {
      position: relative;
      max-width: min(92vw, 760px);
      max-height: 88vh;
    }
    .lightbox img {
      max-height: 86vh;
      border-radius: 18px;
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.4);
      background: #fff;
    }
    .lightbox-close {
      position: absolute;
      top: -14px;
      right: -14px;
      background: #fff;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
    }
    @media (max-width: 1024px) {
      .metrics {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .comp-layout {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 640px) {
      .comp-header {
        padding: 16px 16px 0;
      }
      .officer-info {
        display: none;
      }
      .officer-chip {
        padding: 4px;
      }
      .metrics {
        grid-template-columns: 1fr;
      }
      .parties,
      .decision-actions {
        grid-template-columns: 1fr;
      }
      .docs-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class CompliancePage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly toast = inject(ToastService);
  readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly officer = this.auth.currentUser;
  readonly queue = this.transfer.complianceQueue;
  readonly auditLog = this.transfer.auditLog;

  readonly selectedId = signal<string | null>(null);
  readonly reason = signal('');
  readonly decisionError = signal('');
  readonly confirmDecision = signal<Decision | null>(null);
  readonly lightbox = signal<string | null>(null);
  readonly askLogout = signal(false);
  readonly now = signal(new Date());

  readonly selected = computed<Transaction | null>(() => {
    const list = this.queue();
    return list.find((t) => t.id === this.selectedId()) ?? list[0] ?? null;
  });

  readonly amlCount = computed(() => this.queue().filter((t) => t.status === 'EN_REVISION_CUMPLIMIENTO').length);
  readonly kycCount = computed(() => this.queue().filter((t) => t.status === 'EN_REVISION_KYC').length);
  readonly volumeUsd = computed(() =>
    this.queue().reduce((sum, t) => sum + convertToUsd(t.totalPaid, t.senderCurrency), 0),
  );
  readonly utcNow = computed(() => this.fmt.utcDateTime(this.now()));
  readonly auditTotal = computed(() => this.auditLog().length);
  readonly auditEntries = computed(() => this.auditLog().slice(0, 25));

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private tr(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  select(id: string): void {
    this.selectedId.set(id);
    this.reason.set('');
    this.decisionError.set('');
  }

  onReasonChange(value: string): void {
    this.reason.set(value);
    if (this.decisionError()) this.decisionError.set('');
  }

  askDecision(decision: Decision): void {
    if (!this.selected()) return;
    if (decision === 'reject' && this.reason().trim().length < 5) {
      this.decisionError.set(this.tr('compliance.reasonRequired'));
      return;
    }
    this.decisionError.set('');
    this.confirmDecision.set(decision);
  }

  executeDecision(): void {
    const tx = this.selected();
    const decision = this.confirmDecision();
    const officer = this.officer();
    if (!tx || !decision || !officer) return;
    const res = this.transfer.reviewTransfer(tx.id, decision, officer, this.reason().trim() || undefined);
    this.confirmDecision.set(null);
    if (!res.ok) {
      this.toast.error(this.tr('compliance.errorGeneric'));
      return;
    }
    this.toast.success(this.tr(decision === 'release' ? 'compliance.releaseSuccess' : 'compliance.rejectSuccess', { mtcn: this.fmt.formatMtcn(tx.mtcn) }));
    this.reason.set('');
    this.selectedId.set(null);
    this.decisionError.set('');
  }

  flagLabel(flag: string): string {
    const key = `compliance.flag.${flag}`;
    const label = this.i18n.t(key);
    return label === key ? flag : label;
  }

  riskLabel(risk?: string): string {
    if (!risk) return '—';
    return this.i18n.t(`compliance.riskLevel.${risk}`);
  }

  actionLabel(action: string): string {
    const key = `compliance.action.${action}`;
    const label = this.i18n.t(key);
    return label === key ? action : label;
  }

  auditClass(action: string): string {
    if (action.startsWith('COMPLIANCE')) return action === 'COMPLIANCE_RELEASED' ? 'badge-green' : 'badge-red';
    if (action === 'AML_HOLD' || action === 'DISCREPANCY_REPORTED') return 'badge-red';
    if (action === 'PAYOUT_SETTLED' || action === 'SHIFT_CLOSED') return 'badge-yellow';
    if (action === 'CANCEL_REFUND') return 'badge-amber';
    if (action === 'TRACKING_QUERY') return 'badge-soft';
    return 'badge-soft';
  }

  logout(): void {
    this.auth.logout();
    this.askLogout.set(false);
    this.router.navigateByUrl('/login');
  }

  private readonly router = inject(Router);
}
