import { TestBed } from '@angular/core/testing';
import { TransferService } from './transfer.service';
import { FxService } from './fx.service';
import { DatabaseService } from './database.service';
import { FormatService } from '../format.service';
import { Beneficiary, User } from '../models';

describe('Reglas de negocio RF-01..RF-13', () => {
  let transfer: TransferService;
  let fx: FxService;
  let db: DatabaseService;

  const client = (): User => db.db().users.find((u) => u.id === 'u-client')!;
  const maria = (): Beneficiary => db.db().beneficiaries.find((b) => b.id === 'b-maria')!;
  const cashier = (): User => db.db().users.find((u) => u.id === 'u-cashier')!;
  const officer = (): User => db.db().users.find((u) => u.id === 'u-compliance')!;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    transfer = TestBed.inject(TransferService);
    fx = TestBed.inject(FxService);
    db = TestBed.inject(DatabaseService);
    TestBed.inject(FormatService);
  });

  it('RF-02: convierte el monto con el tipo de cambio y comisión de efectivo', () => {
    const q = fx.quote({ originCountry: 'ES', destCountry: 'MX', amount: 100, deliveryMethod: 'cash' });
    expect(q.amountDest).toBeGreaterThan(0);
    expect(q.fee).toBeGreaterThan(0);
    expect(q.totalToPay).toBeCloseTo(q.amountOrigin + q.fee, 2);
    const promo = fx.quote({ originCountry: 'ES', destCountry: 'MX', amount: 100, deliveryMethod: 'cash', promo: true });
    expect(promo.fee).toBe(0);
  });

  it('RF-03: el bloqueo de tipo vence a los 15 minutos y bloquea la creación', () => {
    const lock = fx.createLock({
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 100,
      deliveryMethod: 'cash',
    });
    expect(lock).toBeTruthy();
    expect(fx.lockActive()).toBe(true);
    const expired = { ...lock!, expiresAt: Date.now() - 1000 };
    const res = transfer.createTransfer({
      senderId: 'u-client',
      beneficiary: maria(),
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 100,
      deliveryMethod: 'cash',
      paymentMethod: 'card',
      rateLock: expired,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe('rate_expired');
  });

  it('RF-07/RF-08: crea la orden con MTCN de 10 dígitos y estado inicial correcto', () => {
    const res = transfer.createTransfer({
      senderId: 'u-client',
      beneficiary: maria(),
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 100,
      deliveryMethod: 'cash',
      paymentMethod: 'card',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.mtcn).toMatch(/^\d{10}$/);
    expect(res.data.status).toBe('DISPONIBLE_PARA_COBRO');
    expect(res.data.amountDest).toBeGreaterThan(0);
  });

  it('RF-08: montos superiores a 1000 USD con KYC nivel 1 pasan a revisión KYC', () => {
    db.update((d) => {
      const u = d.users.find((x) => x.id === 'u-client')!;
      u.kycLevel = 1;
    });
    const res = transfer.createTransfer({
      senderId: 'u-client',
      beneficiary: maria(),
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 1500,
      deliveryMethod: 'cash',
      paymentMethod: 'card',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.amlFlags).toContain('KYC_LEVEL_2');
    expect(res.data.status).toBe('EN_REVISION_KYC');
  });

  it('RF-08/RF-13: nombres en lista restrictiva se envían a cumplimiento y se pueden liberar', () => {
    const restricted: Beneficiary = { ...maria(), id: 'b-restricted', name: 'Cliente Sancionado OFAC' };
    const res = transfer.createTransfer({
      senderId: 'u-client',
      beneficiary: restricted,
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 50,
      deliveryMethod: 'cash',
      paymentMethod: 'card',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.status).toBe('EN_REVISION_CUMPLIMIENTO');
    expect(res.data.amlFlags).toContain('RESTRICTED_LIST');

    const denied = transfer.reviewTransfer(res.data.id, 'release', client());
    expect(denied.ok).toBe(false);

    const released = transfer.reviewTransfer(res.data.id, 'release', officer(), 'Verificación manual OK');
    expect(released.ok).toBe(true);
    if (released.ok) expect(released.data.status).toBe('DISPONIBLE_PARA_COBRO');
  });

  it('RF-13: rechazar reembolsa la orden y deja auditoría', () => {
    const held = transfer.complianceQueue()[0];
    expect(held).toBeTruthy();
    const res = transfer.reviewTransfer(held.id, 'reject', officer(), 'Documentación inconsistente');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.status).toBe('CANCELADO');
      expect(res.data.refunded).toBe(true);
    }
    expect(transfer.auditLog().some((a) => a.action === 'COMPLIANCE_REJECTED')).toBe(true);
  });

  it('RF-09: solo se cancela en estado DISPONIBLE_PARA_COBRO y sin pago', () => {
    const paid = transfer.transactions().find((t) => t.mtcn === '3129041182')!;
    const denied = transfer.cancelTransfer(paid.id, client());
    expect(denied.ok).toBe(false);

    const res = transfer.createTransfer({
      senderId: 'u-client',
      beneficiary: maria(),
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 80,
      deliveryMethod: 'cash',
      paymentMethod: 'card',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const cancel = transfer.cancelTransfer(res.data.id, client());
    expect(cancel.ok).toBe(true);
    if (cancel.ok) {
      expect(cancel.data.status).toBe('CANCELADO');
      expect(cancel.data.refunded).toBe(true);
    }
  });

  it('RF-10: el rastreo público enmascara nombres y montos; el titular ve el monto', () => {
    const pub = transfer.track('8492013840', null);
    expect(pub).toBeTruthy();
    expect(pub!.amountMasked).toBe(true);
    expect(pub!.amountDest).toBeUndefined();
    expect(pub!.maskedSender).toContain('***');
    expect(pub!.isOwner).toBe(false);

    const own = transfer.track('8492013840', client());
    expect(own!.isOwner).toBe(true);
    expect(own!.amountDest).toBeGreaterThan(0);
    expect(transfer.track('123', null)).toBeNull();
  });

  it('RF-12: la liquidación en ventanilla marca COBRADO y actualiza la caja', () => {
    const created = transfer.createTransfer({
      senderId: 'u-client',
      beneficiary: maria(),
      originCountry: 'ES',
      destCountry: 'MX',
      amount: 90,
      deliveryMethod: 'cash',
      paymentMethod: 'card',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const outflowBefore = transfer.cashSession().outflow;
    const settled = transfer.settlePayout(created.data.id, {
      documentType: 'passport',
      documentNumber: 'X1234567',
      agent: cashier(),
    });
    expect(settled.ok).toBe(true);
    if (settled.ok) {
      expect(settled.data.status).toBe('COBRADO');
      expect(settled.data.payout?.documentNumber).toBe('X1234567');
    }
    expect(transfer.cashSession().outflow).toBeGreaterThan(outflowBefore);
    const second = transfer.settlePayout(created.data.id, {
      documentType: 'passport',
      documentNumber: 'X1234567',
      agent: cashier(),
    });
    expect(second.ok).toBe(false);
  });

  it('RF-12: el arqueo suma el conteo por denominación y cierra el turno', () => {
    const total = transfer.countedTotal();
    expect(total).toBe(8760);
    expect(transfer.countedUnits()).toBe(173);
    transfer.updateCountedDenomination(100, 60);
    expect(transfer.countedTotal()).toBe(8260);
    const closed = transfer.closeShift(cashier());
    expect(closed.ok).toBe(true);
    expect(transfer.cashSession().closed).toBe(true);
    transfer.reopenShift(cashier(), 1000);
    expect(transfer.cashSession().closed).toBe(false);
    expect(transfer.cashSession().initialCash).toBe(1000);
  });
});
