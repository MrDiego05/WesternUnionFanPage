import { Injectable, computed, inject } from '@angular/core';
import { DatabaseService } from './database.service';
import { FxService } from './fx.service';
import { FormatService } from '../format.service';
import {
  AML_MONTHLY_THRESHOLD_USD,
  AgentTransferInput,
  AppNotification,
  AuditEntry,
  Beneficiary,
  CashSession,
  CreateTransferInput,
  DeliveryMethod,
  KYC2_THRESHOLD_USD,
  OrderStatus,
  RESTRICTED_LIST_KEYWORDS,
  TrackingView,
  Transaction,
  User,
} from '../models';
import { convertToUsd, roundTo } from '../currency';

export type OperationError =
  | 'not_found'
  | 'forbidden'
  | 'not_allowed'
  | 'rate_expired'
  | 'kyc_incomplete'
  | 'insufficient_payment'
  | 'invalid_data';

export type OperationResult<T = Transaction> =
  | { ok: true; data: T }
  | { ok: false; error: OperationError };

@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly db = inject(DatabaseService);
  private readonly fx = inject(FxService);
  private readonly fmt = inject(FormatService);
  private readonly auditActor = { id: 'system-aml', name: 'Motor de Reglas AML', ip: '10.20.1.5' };

  readonly transactions = computed(() => this.db.db().transactions);
  readonly agencies = computed(() => this.db.db().agencies);
  readonly auditLog = computed<AuditEntry[]>(() =>
    [...this.db.db().audit].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
  );
  readonly allNotifications = computed(() => this.db.db().notifications);
  readonly cashSession = computed<CashSession>(() => this.db.db().cashSession);

  readonly complianceQueue = computed(() =>
    this.transactions()
      .filter((t) => t.status === 'EN_REVISION_KYC' || t.status === 'EN_REVISION_CUMPLIMIENTO')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  readonly theoreticalCash = computed(() => {
    const s = this.cashSession();
    return roundTo(s.initialCash + s.inflow - s.outflow, 2);
  });

  latestTransactions(limit = 5): Transaction[] {
    return [...this.transactions()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  transactionsForUser(userId: string): Transaction[] {
    return this.transactions()
      .filter((t) => t.senderId === userId || t.receiverUserId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  beneficiariesFor(ownerId: string): Beneficiary[] {
    return this.db.db().beneficiaries.filter((b) => b.ownerId === ownerId);
  }

  notificationsFor(userId: string): AppNotification[] {
    return this.allNotifications()
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  monthlyVolumeUsd(senderId: string): number {
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return this.transactions()
      .filter(
        (t) =>
          t.senderId === senderId &&
          t.direction === 'out' &&
          t.status !== 'CANCELADO' &&
          new Date(t.createdAt).getTime() >= since,
      )
      .reduce((sum, t) => sum + convertToUsd(t.amountOrigin, t.senderCurrency), 0);
  }

  nextMtcns(seed = 0): string {
    // Placeholder para pruebas deterministas si se requiere.
    return String(seed).padStart(10, '0');
  }

  private generateUniqueMtcn(): string {
    const existing = new Set(this.transactions().map((t) => t.mtcn));
    const cryptoObj = globalThis.crypto;
    for (let attempt = 0; attempt < 50; attempt++) {
      const digits: number[] = [];
      const buf = new Uint32Array(10);
      if (cryptoObj?.getRandomValues) cryptoObj.getRandomValues(buf);
      else for (let i = 0; i < 10; i++) buf[i] = Math.floor(Math.random() * 1e9);
      digits.push(1 + (buf[0] % 9));
      for (let i = 1; i < 10; i++) digits.push(buf[i] % 10);
      const mtcn = digits.join('');
      if (!existing.has(mtcn)) return mtcn;
    }
    return String(Date.now()).slice(-10).padStart(10, '1');
  }

  private paymentEligible(tx: Transaction): boolean {
    return tx.deliveryMethod === 'cash';
  }

  createTransfer(input: CreateTransferInput): OperationResult {
    const sender = this.db.db().users.find((u) => u.id === input.senderId);
    if (!sender) return { ok: false, error: 'not_found' };
    if (!input.beneficiary || !input.amount || input.amount <= 0) {
      return { ok: false, error: 'invalid_data' };
    }
    if (sender.kycStatus !== 'aprobado') {
      return { ok: false, error: 'kyc_incomplete' };
    }
    if (input.rateLock) {
      if (input.rateLock.expiresAt <= Date.now()) {
        return { ok: false, error: 'rate_expired' };
      }
      if (
        input.rateLock.originCountry !== input.originCountry ||
        input.rateLock.destCountry !== input.destCountry
      ) {
        return { ok: false, error: 'rate_expired' };
      }
    }
    const existingOut = this.transactions().filter(
      (t) => t.senderId === sender.id && t.direction === 'out',
    );
    const promo = existingOut.length === 0;
    const quote = this.fx.quote(
      {
        originCountry: input.originCountry,
        destCountry: input.destCountry,
        amount: input.amount,
        deliveryMethod: input.deliveryMethod,
        channel: 'web',
        promo,
      },
      input.rateLock?.rate,
    );
    if (quote.amountDest <= 0) return { ok: false, error: 'invalid_data' };

    const amountUsd = convertToUsd(quote.amountOrigin, quote.originCurrency);
    const flags: string[] = [];
    if (amountUsd > KYC2_THRESHOLD_USD && sender.kycLevel < 2) flags.push('KYC_LEVEL_2');
    const monthly = this.monthlyVolumeUsd(sender.id) + amountUsd;
    if (monthly > AML_MONTHLY_THRESHOLD_USD) flags.push('AML_THRESHOLD');
    const haystack = `${sender.name} ${input.beneficiary.name}`.toLowerCase();
    if (RESTRICTED_LIST_KEYWORDS.some((k) => haystack.includes(k))) flags.push('RESTRICTED_LIST');

    const hasAml = flags.includes('AML_THRESHOLD') || flags.includes('RESTRICTED_LIST');
    const hasKyc = flags.includes('KYC_LEVEL_2');
    const now = new Date().toISOString();
    let status: OrderStatus;
    if (hasAml) status = 'EN_REVISION_CUMPLIMIENTO';
    else if (hasKyc) status = 'EN_REVISION_KYC';
    else if (input.deliveryMethod === 'cash') status = 'DISPONIBLE_PARA_COBRO';
    else status = 'COBRADO';

    const timeline: Transaction['timeline'] = { iniciado: now, enTransito: now };
    if (status === 'DISPONIBLE_PARA_COBRO') timeline.disponible = now;
    if (status === 'COBRADO') {
      timeline.disponible = now;
      timeline.cobrado = now;
    }

    const mtcn = this.generateUniqueMtcn();
    const tx: Transaction = {
      id: `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      mtcn,
      direction: 'out',
      senderId: sender.id,
      senderName: sender.name,
      senderCountry: quote.originCountry,
      senderCurrency: quote.originCurrency,
      senderPhone: sender.phone,
      senderDocument: sender.documentNumber,
      beneficiaryId: input.beneficiary.id,
      beneficiaryName: input.beneficiary.name,
      beneficiaryCountry: quote.destCountry,
      beneficiaryCity: input.beneficiary.city,
      beneficiaryCurrency: quote.destCurrency,
      deliveryMethod: input.deliveryMethod,
      paymentMethod: input.paymentMethod,
      amountOrigin: quote.amountOrigin,
      fee: quote.fee,
      fxRate: quote.rate,
      amountDest: quote.amountDest,
      totalPaid: quote.totalToPay,
      status,
      createdAt: now,
      updatedAt: now,
      timeline,
      promo,
      channel: 'web',
      amlFlags: flags.length ? flags : undefined,
      kycDocs: sender.kycDocs,
      senderKycLevel: sender.kycLevel,
      senderRisk: sender.riskLevel,
      complianceReason: this.reasonFor(flags, monthly),
      creditedTo:
        status === 'COBRADO'
          ? input.deliveryMethod === 'bank'
            ? `${input.beneficiary.bank ?? 'Cuenta bancaria'} •••• ${(input.beneficiary.accountNumber ?? '').slice(-4) || '····'}`
            : `${input.beneficiary.bank ?? 'Billetera digital'} · ${input.beneficiary.phone ?? input.beneficiary.accountNumber ?? ''}`
          : undefined,
    };

    this.db.update((d) => {
      d.transactions.unshift(tx);
    });
    this.db.appendAudit(
      'TRANSFER_CREATED',
      `MTCN ${mtcn}`,
      `Orden creada por ${this.fmt.money(quote.amountOrigin, quote.originCurrency, true)} con destino ${this.fmt.country(quote.destCountry)} (${quote.destCurrency}).${promo ? ' Promo 0% comisión.' : ''}`,
      { id: sender.id, name: sender.name, ip: '88.24.110.36' },
    );
    if (flags.length) {
      this.db.appendAudit(
        'AML_HOLD',
        `MTCN ${mtcn}`,
        `Retención automática: ${this.reasonFor(flags, monthly)}`,
        this.auditActor,
      );
    } else {
      this.db.appendAudit(
        'STATUS_CHANGE',
        `MTCN ${mtcn}`,
        `Estado actualizado a ${status}.`,
        { id: 'system-core', name: 'Core Transaccional', ip: '10.20.1.10' },
      );
    }

    if (status === 'EN_REVISION_KYC' || status === 'EN_REVISION_CUMPLIMIENTO') {
      this.notify(sender.id, 'notif.review.title', 'notif.review.body', { mtcn: this.fmt.formatMtcn(mtcn) }, '/app/movimientos');
    } else if (status === 'COBRADO') {
      this.notify(
        sender.id,
        'notif.credited.title',
        'notif.credited.body',
        { mtcn: this.fmt.formatMtcn(mtcn), amount: this.fmt.money(quote.amountDest, quote.destCurrency, true) },
        '/app/movimientos',
      );
    } else {
      this.notify(
        sender.id,
        'notif.sent.title',
        'notif.sent.body',
        { mtcn: this.fmt.formatMtcn(mtcn), amount: this.fmt.money(quote.amountDest, quote.destCurrency, true) },
        '/app/movimientos',
      );
    }
    return { ok: true, data: tx };
  }

  private reasonFor(flags: string[], monthlyUsd?: number): string | undefined {
    if (!flags.length) return undefined;
    const parts: string[] = [];
    if (flags.includes('AML_THRESHOLD')) {
      parts.push(
        `Supera el umbral mensual AML de $${AML_MONTHLY_THRESHOLD_USD.toLocaleString('en-US')} USD` +
          (monthlyUsd !== undefined ? ` (acumulado: $${monthlyUsd.toFixed(2)} USD)` : '') +
          '.',
      );
    }
    if (flags.includes('KYC_LEVEL_2')) {
      parts.push(`Monto superior a $${KYC2_THRESHOLD_USD.toLocaleString('en-US')} USD: requiere KYC Nivel 2.`);
    }
    if (flags.includes('RESTRICTED_LIST')) {
      parts.push('Coincidencia potencial en lista restrictiva (verificación manual requerida).');
    }
    if (flags.includes('DISCREPANCY_REPORTED')) {
      parts.push('Discrepancia reportada en ventanilla.');
    }
    return parts.join(' ');
  }

  private notify(
    userId: string,
    titleKey: string,
    bodyKey: string,
    params: Record<string, string | number> | undefined,
    route: string,
  ): void {
    this.db.appendNotification(userId, titleKey, bodyKey, params, route);
  }

  cancelTransfer(txId: string, actor: User): OperationResult {
    const tx = this.transactions().find((t) => t.id === txId);
    if (!tx) return { ok: false, error: 'not_found' };
    if (tx.senderId !== actor.id) return { ok: false, error: 'forbidden' };
    if (tx.direction !== 'out') return { ok: false, error: 'not_allowed' };
    if (tx.status !== 'DISPONIBLE_PARA_COBRO' || tx.payout) return { ok: false, error: 'not_allowed' };
    const now = new Date().toISOString();
    this.db.update((d) => {
      const target = d.transactions.find((t) => t.id === txId);
      if (!target) return;
      target.status = 'CANCELADO';
      target.refunded = true;
      target.timeline.cancelado = now;
      target.updatedAt = now;
    });
    this.db.appendAudit(
      'CANCEL_REFUND',
      `MTCN ${tx.mtcn}`,
      `Cancelación solicitada por el remitente. Reembolso de ${this.fmt.money(tx.totalPaid, tx.senderCurrency, true)} aprobado.`,
      { id: actor.id, name: actor.name, ip: '88.24.110.36' },
    );
    this.notify(
      actor.id,
      'notif.cancel.title',
      'notif.cancel.body',
      { mtcn: this.fmt.formatMtcn(tx.mtcn), amount: this.fmt.money(tx.totalPaid, tx.senderCurrency, true) },
      '/app/movimientos',
    );
    return { ok: true, data: this.transactions().find((t) => t.id === txId)! };
  }

  track(rawMtcn: string, viewer: User | null): TrackingView | null {
    const digits = (rawMtcn ?? '').replace(/\D/g, '');
    if (digits.length !== 10) return null;
    const tx = this.transactions().find((t) => t.mtcn === digits);
    if (!tx) return null;
    const isOwner = !!viewer && (tx.senderId === viewer.id || tx.receiverUserId === viewer.id);
    this.db.appendAudit(
      'TRACKING_QUERY',
      `MTCN ${digits}`,
      isOwner ? 'Consulta de rastreo por el titular.' : 'Consulta pública de rastreo con datos enmascarados.',
      viewer
        ? { id: viewer.id, name: viewer.name, ip: viewer.role === 'client' ? '88.24.110.36' : '10.20.2.9' }
        : { id: 'u-public', name: 'Usuario público', ip: '186.84.22.41' },
    );
    return {
      mtcn: tx.mtcn,
      status: tx.status,
      maskedSender: this.fmt.maskName(tx.senderName),
      maskedBeneficiary: this.fmt.maskName(tx.beneficiaryName),
      amountDest: isOwner ? tx.amountDest : undefined,
      currency: tx.beneficiaryCurrency,
      amountMasked: !isOwner,
      originCountry: tx.senderCountry,
      destCountry: tx.beneficiaryCountry,
      deliveryMethod: tx.deliveryMethod,
      timeline: tx.timeline,
      agencyId: tx.agencyId,
      createdAt: tx.createdAt,
      isOwner,
      refunded: tx.refunded,
    };
  }

  // ---------- Beneficiarios (RF-06) ----------
  saveBeneficiary(
    ownerId: string,
    data: Omit<Beneficiary, 'id' | 'ownerId' | 'createdAt'>,
    id?: string,
  ): Beneficiary {
    if (id) {
      let updated!: Beneficiary;
      this.db.update((d) => {
        const idx = d.beneficiaries.findIndex((b) => b.id === id && b.ownerId === ownerId);
        if (idx >= 0) {
          d.beneficiaries[idx] = { ...d.beneficiaries[idx], ...data };
          updated = d.beneficiaries[idx];
        }
      });
      return updated;
    }
    const created: Beneficiary = {
      ...data,
      id: `b-${Date.now().toString(36)}`,
      ownerId,
      createdAt: new Date().toISOString(),
    };
    this.db.update((d) => d.beneficiaries.push(created));
    return created;
  }

  deleteBeneficiary(ownerId: string, id: string): void {
    this.db.update((d) => {
      d.beneficiaries = d.beneficiaries.filter((b) => !(b.id === id && b.ownerId === ownerId));
    });
  }

  // ---------- Cumplimiento (RF-08 / RF-13) ----------
  reviewTransfer(
    txId: string,
    decision: 'release' | 'reject',
    officer: User,
    reason?: string,
  ): OperationResult {
    if (officer.role !== 'compliance') return { ok: false, error: 'forbidden' };
    const tx = this.transactions().find((t) => t.id === txId);
    if (!tx) return { ok: false, error: 'not_found' };
    if (tx.status !== 'EN_REVISION_KYC' && tx.status !== 'EN_REVISION_CUMPLIMIENTO') {
      return { ok: false, error: 'not_allowed' };
    }
    const now = new Date().toISOString();
    let newStatus: OrderStatus;
    if (decision === 'release') {
      newStatus = tx.deliveryMethod === 'cash' ? 'DISPONIBLE_PARA_COBRO' : 'COBRADO';
    } else {
      newStatus = 'CANCELADO';
    }
    this.db.update((d) => {
      const target = d.transactions.find((t) => t.id === txId);
      if (!target) return;
      target.status = newStatus;
      target.updatedAt = now;
      target.timeline.disponible = decision === 'release' ? now : target.timeline.disponible;
      if (newStatus === 'COBRADO') {
        target.timeline.cobrado = now;
        target.creditedTo =
          target.deliveryMethod === 'bank' ? 'Cuenta bancaria destino' : 'Billetera digital destino';
      }
      if (decision === 'reject') {
        target.refunded = true;
        target.timeline.cancelado = now;
      }
      target.complianceReason = decision === 'release'
        ? `Liberado por Oficial de Cumplimiento.${reason ? ' ' + reason : ''}`
        : `Rechazado y reembolsado por Oficial de Cumplimiento.${reason ? ' ' + reason : ''}`;
    });
    this.db.appendAudit(
      decision === 'release' ? 'COMPLIANCE_RELEASED' : 'COMPLIANCE_REJECTED',
      `MTCN ${tx.mtcn}`,
      decision === 'release'
        ? `Expediente aprobado (LIBERAR). Nuevo estado: ${newStatus}.${reason ? ' Nota: ' + reason : ''}`
        : `Expediente rechazado (RECHAZAR_Y_REEMBOLSAR). Reembolso de ${this.fmt.money(tx.totalPaid, tx.senderCurrency, true)}.${reason ? ' Nota: ' + reason : ''}`,
      { id: officer.id, name: officer.name, ip: '10.20.2.9' },
    );
    if (tx.senderId) {
      if (decision === 'release') {
        this.notify(tx.senderId, 'notif.released.title', 'notif.released.body', { mtcn: this.fmt.formatMtcn(tx.mtcn) }, '/app/movimientos');
      } else {
        this.notify(
          tx.senderId,
          'notif.rejected.title',
          'notif.rejected.body',
          { mtcn: this.fmt.formatMtcn(tx.mtcn), amount: this.fmt.money(tx.totalPaid, tx.senderCurrency, true) },
          '/app/movimientos',
        );
      }
    }
    return { ok: true, data: this.transactions().find((t) => t.id === txId)! };
  }

  // ---------- Ventanilla (RF-12) ----------
  findForPayout(rawMtcn: string): Transaction | null {
    const digits = (rawMtcn ?? '').replace(/\D/g, '');
    if (digits.length !== 10) return null;
    return this.transactions().find((t) => t.mtcn === digits) ?? null;
  }

  settlePayout(
    txId: string,
    payload: { documentType: string; documentNumber: string; agent: User },
  ): OperationResult {
    if (payload.agent.role !== 'agent') return { ok: false, error: 'forbidden' };
    const tx = this.transactions().find((t) => t.id === txId);
    if (!tx) return { ok: false, error: 'not_found' };
    if (tx.status !== 'DISPONIBLE_PARA_COBRO' || !this.paymentEligible(tx)) {
      return { ok: false, error: 'not_allowed' };
    }
    const now = new Date().toISOString();
    const usdOut = roundTo(convertToUsd(tx.amountDest, tx.beneficiaryCurrency), 2);
    this.db.update((d) => {
      const target = d.transactions.find((t) => t.id === txId);
      if (!target) return;
      target.status = 'COBRADO';
      target.updatedAt = now;
      target.timeline.cobrado = now;
      target.payout = {
        documentType: payload.documentType,
        documentNumber: payload.documentNumber,
        paidAt: now,
        agentId: payload.agent.id,
        paidAmount: tx.amountDest,
        paidCurrency: tx.beneficiaryCurrency,
      };
      d.cashSession.outflow = roundTo(d.cashSession.outflow + usdOut, 2);
      d.cashSession.outflowCount += 1;
    });
    this.db.appendAudit(
      'PAYOUT_SETTLED',
      `MTCN ${tx.mtcn}`,
      `Liquidación en ventanilla por ${this.fmt.money(tx.amountDest, tx.beneficiaryCurrency, true)}. Documento ${payload.documentType} ${payload.documentNumber}.`,
      { id: payload.agent.id, name: payload.agent.name, ip: '10.20.4.18' },
    );
    if (tx.senderId) {
      this.notify(
        tx.senderId,
        'notif.paid.title',
        'notif.paid.body',
        { mtcn: this.fmt.formatMtcn(tx.mtcn), amount: this.fmt.money(tx.amountDest, tx.beneficiaryCurrency, true) },
        '/app/movimientos',
      );
    }
    return { ok: true, data: this.transactions().find((t) => t.id === txId)! };
  }

  reportDiscrepancy(txId: string, note: string, actor: User): OperationResult {
    if (actor.role !== 'agent') return { ok: false, error: 'forbidden' };
    const tx = this.transactions().find((t) => t.id === txId);
    if (!tx) return { ok: false, error: 'not_found' };
    if (tx.status !== 'DISPONIBLE_PARA_COBRO') return { ok: false, error: 'not_allowed' };
    const now = new Date().toISOString();
    this.db.update((d) => {
      const target = d.transactions.find((t) => t.id === txId);
      if (!target) return;
      target.status = 'EN_REVISION_CUMPLIMIENTO';
      target.updatedAt = now;
      target.amlFlags = [...(target.amlFlags ?? []), 'DISCREPANCY_REPORTED'];
      target.complianceReason = `Discrepancia reportada en ventanilla: ${note || 'Sin detalle'}.`;
    });
    this.db.appendAudit(
      'DISCREPANCY_REPORTED',
      `MTCN ${tx.mtcn}`,
      `Reporte de discrepancia/AML desde ventanilla. ${note || 'Sin detalle'}`,
      { id: actor.id, name: actor.name, ip: '10.20.4.18' },
    );
    return { ok: true, data: this.transactions().find((t) => t.id === txId)! };
  }

  createAgentTransfer(input: AgentTransferInput, agent: User): OperationResult {
    if (agent.role !== 'agent') return { ok: false, error: 'forbidden' };
    if (
      !input.senderName.trim() ||
      !input.senderDocument.trim() ||
      !input.beneficiaryName.trim() ||
      !input.amount ||
      input.amount <= 0
    ) {
      return { ok: false, error: 'invalid_data' };
    }
    const deliveryMethod: DeliveryMethod = 'cash';
    const quote = this.fx.quote({
      originCountry: input.senderCountry,
      destCountry: input.destCountry,
      amount: input.amount,
      deliveryMethod,
      channel: 'agent',
    });
    if (quote.amountDest <= 0) return { ok: false, error: 'invalid_data' };
    const pay = quote.totalToPay;
    const card = Math.max(0, Math.min(input.cardAmount || 0, pay));
    const cashPortion = roundTo(pay - card, 2);
    if ((input.cashReceived || 0) + card + 0.001 < pay) {
      return { ok: false, error: 'insufficient_payment' };
    }

    const amountUsd = convertToUsd(quote.amountOrigin, quote.originCurrency);
    const flags: string[] = [];
    if (amountUsd > KYC2_THRESHOLD_USD && input.senderKycLevel < 2) flags.push('KYC_LEVEL_2');
    if (amountUsd > AML_MONTHLY_THRESHOLD_USD) flags.push('AML_THRESHOLD');
    const haystack = `${input.senderName} ${input.beneficiaryName}`.toLowerCase();
    if (RESTRICTED_LIST_KEYWORDS.some((k) => haystack.includes(k))) flags.push('RESTRICTED_LIST');

    const hasAml = flags.includes('AML_THRESHOLD') || flags.includes('RESTRICTED_LIST');
    const hasKyc = flags.includes('KYC_LEVEL_2');
    const now = new Date().toISOString();
    let status: OrderStatus = 'DISPONIBLE_PARA_COBRO';
    if (hasAml) status = 'EN_REVISION_CUMPLIMIENTO';
    else if (hasKyc) status = 'EN_REVISION_KYC';

    const timeline: Transaction['timeline'] = { iniciado: now, enTransito: now };
    if (status === 'DISPONIBLE_PARA_COBRO') timeline.disponible = now;

    const mtcn = this.generateUniqueMtcn();
    const tx: Transaction = {
      id: `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      mtcn,
      direction: 'out',
      senderName: input.senderName.trim(),
      senderCountry: quote.originCountry,
      senderCurrency: quote.originCurrency,
      senderPhone: input.senderPhone.trim(),
      senderDocument: input.senderDocument.trim(),
      beneficiaryName: input.beneficiaryName.trim(),
      beneficiaryCountry: quote.destCountry,
      beneficiaryCity: input.beneficiaryCity.trim(),
      beneficiaryCurrency: quote.destCurrency,
      deliveryMethod,
      paymentMethod: card > 0 ? 'card' : undefined,
      amountOrigin: quote.amountOrigin,
      fee: quote.fee,
      fxRate: quote.rate,
      amountDest: quote.amountDest,
      totalPaid: quote.totalToPay,
      status,
      createdAt: now,
      updatedAt: now,
      timeline,
      channel: 'agent',
      amlFlags: flags.length ? flags : undefined,
      senderKycLevel: input.senderKycLevel,
      senderRisk: input.senderKycLevel >= 2 ? 'bajo' : 'medio',
      complianceReason: this.reasonFor(flags, amountUsd),
    };

    this.db.update((d) => {
      d.transactions.unshift(tx);
      d.cashSession.inflow = roundTo(d.cashSession.inflow + cashPortion, 2);
      d.cashSession.inflowCount += 1;
    });
    this.db.appendAudit(
      'TRANSFER_CREATED',
      `MTCN ${mtcn}`,
      `Emisión en ventanilla por ${this.fmt.money(quote.amountOrigin, quote.originCurrency, true)}. Efectuivo recibido en caja: ${this.fmt.money(cashPortion, quote.originCurrency, true)}.`,
      { id: agent.id, name: agent.name, ip: '10.20.4.18' },
    );
    if (flags.length) {
      this.db.appendAudit(
        'AML_HOLD',
        `MTCN ${mtcn}`,
        `Retención automática: ${this.reasonFor(flags, amountUsd)}`,
        this.auditActor,
      );
    }
    return { ok: true, data: tx };
  }

  updateCountedDenomination(value: number, count: number): void {
    const safe = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
    this.db.update((d) => {
      d.cashSession.counted = { ...d.cashSession.counted, [String(value)]: safe };
    });
  }

  countedTotal(): number {
    const s = this.cashSession();
    return Object.entries(s.counted).reduce((sum, [value, count]) => sum + Number(value) * Number(count || 0), 0);
  }

  countedUnits(): number {
    const s = this.cashSession();
    return Object.values(s.counted).reduce((sum, count) => sum + Number(count || 0), 0);
  }

  closeShift(actor: User): OperationResult<CashSession> {
    if (actor.role !== 'agent') return { ok: false, error: 'forbidden' };
    const session = this.cashSession();
    if (session.closed) return { ok: false, error: 'not_allowed' };
    const theoretical = this.theoreticalCash();
    const counted = this.countedTotal();
    const diff = roundTo(counted - theoretical, 2);
    const now = new Date().toISOString();
    this.db.update((d) => {
      d.cashSession.closed = true;
      d.cashSession.closedAt = now;
    });
    this.db.appendAudit(
      'SHIFT_CLOSED',
      `Turno ${session.id}`,
      `Cierre de turno realizado. Teórico ${this.fmt.money(theoretical, 'USD', true)} · Físico ${this.fmt.money(counted, 'USD', true)} · Diferencia ${this.fmt.money(diff, 'USD', true)}.`,
      { id: actor.id, name: actor.name, ip: '10.20.4.18' },
    );
    return { ok: true, data: this.cashSession() };
  }

  reopenShift(actor: User, initialCash = 5000): void {
    if (actor.role !== 'agent') return;
    const now = new Date().toISOString();
    this.db.update((d) => {
      d.cashSession = {
        ...d.cashSession,
        id: `cs-${Date.now().toString(36)}`,
        openedAt: now,
        initialCash,
        inflow: 0,
        inflowCount: 0,
        outflow: 0,
        outflowCount: 0,
        counted: {},
        closed: false,
        closedAt: undefined,
      };
    });
    this.db.appendAudit(
      'SHIFT_OPENED',
      'Nuevo turno',
      `Apertura de turno con fondo inicial de ${this.fmt.money(initialCash, 'USD', true)}.`,
      { id: actor.id, name: actor.name, ip: '10.20.4.18' },
    );
  }

  markNotificationRead(id: string): void {
    this.db.update((d) => {
      const n = d.notifications.find((x) => x.id === id);
      if (n) n.read = true;
    });
  }

  markAllRead(userId: string): void {
    this.db.update((d) => {
      d.notifications.forEach((n) => {
        if (n.userId === userId) n.read = true;
      });
    });
  }
}
