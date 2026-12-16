import { Component, computed, inject, input } from '@angular/core';
import { OrderStatus } from '../core/models';
import { I18nService } from '../core/i18n/i18n.service';

@Component({
  selector: 'app-status-pill',
  template: `<span class="badge" [class]="'badge ' + cls()">{{ i18n.t('status.' + status()) }}</span>`,
  styles: `
    .badge {
      font-size: 0.72rem;
      padding: 6px 12px;
    }
  `,
})
export class StatusPill {
  readonly i18n = inject(I18nService);
  readonly status = input.required<OrderStatus>();

  readonly cls = computed(() => {
    switch (this.status()) {
      case 'DISPONIBLE_PARA_COBRO':
        return 'badge-yellow';
      case 'COBRADO':
        return 'badge-green';
      case 'CANCELADO':
        return 'badge-gray';
      case 'EN_REVISION_KYC':
      case 'EN_REVISION_CUMPLIMIENTO':
        return 'badge-red';
      default:
        return 'badge-soft';
    }
  });
}
