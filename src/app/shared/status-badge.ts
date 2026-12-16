import { Component, computed, inject, input } from '@angular/core';
import { OrderStatus } from '../core/models';
import { I18nService } from '../core/i18n/i18n.service';

@Component({
  selector: 'app-status-badge',
  template: `
    <span class="badge" [class]="'badge ' + cls()">
      @if (dot()) {
        <span class="dot" [style.background]="dotColor()"></span>
      } @else {
        <span class="material-symbols-rounded" style="font-size:14px">{{ icon() }}</span>
      }
      {{ i18n.t('status.' + status()) }}
    </span>
  `,
  styles: `
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
    }
    .badge {
      font-size: 0.7rem;
      padding: 5px 10px;
    }
  `,
})
export class StatusBadge {
  readonly i18n = inject(I18nService);
  readonly status = input.required<OrderStatus>();

  readonly cls = computed(() => {
    switch (this.status()) {
      case 'DISPONIBLE_PARA_COBRO':
        return 'badge-yellow';
      case 'COBRADO':
        return 'badge-soft';
      case 'CANCELADO':
        return 'badge-gray';
      case 'INICIADO':
        return 'badge-soft';
      case 'EN_REVISION_KYC':
      case 'EN_REVISION_CUMPLIMIENTO':
        return 'badge-red';
      default:
        return 'badge-soft';
    }
  });

  readonly dot = computed(() => ['DISPONIBLE_PARA_COBRO', 'COBRADO', 'CANCELADO', 'INICIADO'].includes(this.status()));
  readonly dotColor = computed(() => {
    if (this.status() === 'DISPONIBLE_PARA_COBRO') return '#111';
    if (this.status() === 'COBRADO') return '#0b0b0d';
    return '#8f8a9e';
  });

  readonly icon = computed(() => {
    switch (this.status()) {
      case 'EN_REVISION_KYC':
        return 'fact_check';
      case 'EN_REVISION_CUMPLIMIENTO':
        return 'gavel';
      default:
        return 'schedule';
    }
  });
}
