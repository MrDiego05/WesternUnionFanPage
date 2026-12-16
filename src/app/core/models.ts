export type Language = 'es' | 'en';

export type Role = 'client' | 'agent' | 'compliance';

export type KycStatus = 'no_iniciado' | 'en_revision' | 'aprobado' | 'rechazado';

export type OrderStatus =
  | 'INICIADO'
  | 'EN_REVISION_KYC'
  | 'EN_REVISION_CUMPLIMIENTO'
  | 'DISPONIBLE_PARA_COBRO'
  | 'COBRADO'
  | 'CANCELADO';

export type DeliveryMethod = 'cash' | 'bank' | 'wallet';

export type PaymentMethod = 'card' | 'bank_transfer';

export type RiskLevel = 'bajo' | 'medio' | 'alto';

export interface KycDocs {
  idFront?: string;
  idBack?: string;
  selfie?: string;
}

export interface User {
  id: string;
  role: Role;
  name: string;
  email: string;
  phone: string;
  /** Solo demo: en producción las credenciales viven en Netlify Functions / Auth. */
  password: string;
  avatar?: string;
  kycStatus: KycStatus;
  kycLevel: 0 | 1 | 2;
  kycSubmittedAt?: string;
  riskLevel: RiskLevel;
  countryCode: string;
  city?: string;
  address: string;
  documentType?: string;
  documentNumber?: string;
  nationality?: string;
  biometricRenewedAt?: string;
  mfaEnabled: boolean;
  notificationsEnabled: boolean;
  preferredCurrency: string;
  preferredLanguage: Language;
  kycDocs?: KycDocs;
  // Datos operativos del agente de ventanilla
  employeeCode?: string;
  terminal?: string;
  shift?: string;
  initialCash?: number;
  paymentMethods?: SavedPaymentMethod[];
  /** Identificador del usuario en Supabase Auth (cuentas creadas o vinculadas con Supabase). */
  supabaseId?: string;
  /** Origen de la cuenta: semilla/demo local o Supabase Auth. */
  authProvider?: 'local' | 'supabase';
  /** Indica si el correo fue confirmado en Supabase Auth. */
  emailConfirmed?: boolean;
  createdAt: string;
}

export interface SavedPaymentMethod {
  id: string;
  type: 'card' | 'bank';
  brand: string;
  last4: string;
  label: string;
  expiry?: string;
  primary?: boolean;
}

export interface Beneficiary {
  id: string;
  ownerId: string;
  name: string;
  countryCode: string;
  city: string;
  deliveryMethod: DeliveryMethod;
  phone?: string;
  bank?: string;
  accountNumber?: string;
  avatar?: string;
  createdAt: string;
}

export interface Timeline {
  iniciado: string;
  enTransito?: string;
  disponible?: string;
  cobrado?: string;
  cancelado?: string;
}

export interface PayoutInfo {
  documentType: string;
  documentNumber: string;
  paidAt: string;
  agentId: string;
  paidAmount: number;
  paidCurrency: string;
}

export interface Transaction {
  id: string;
  mtcn: string;
  direction: 'out' | 'in';
  senderId?: string;
  receiverUserId?: string;
  senderName: string;
  senderCountry: string;
  senderCurrency: string;
  senderPhone?: string;
  senderDocument?: string;
  beneficiaryId?: string;
  beneficiaryName: string;
  beneficiaryCountry: string;
  beneficiaryCity?: string;
  beneficiaryCurrency: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod?: PaymentMethod;
  amountOrigin: number;
  fee: number;
  fxRate: number;
  amountDest: number;
  totalPaid: number;
  status: OrderStatus;
  agencyId?: string;
  createdAt: string;
  updatedAt: string;
  timeline: Timeline;
  promo?: boolean;
  channel?: 'web' | 'agent';
  amlFlags?: string[];
  refunded?: boolean;
  payout?: PayoutInfo;
  creditedTo?: string;
  kycDocs?: KycDocs;
  senderKycLevel?: 0 | 1 | 2;
  senderRisk?: RiskLevel;
  complianceReason?: string;
}

export interface RateLock {
  id: string;
  originCountry: string;
  destCountry: string;
  deliveryMethod: DeliveryMethod;
  rate: number;
  createdAt: number;
  expiresAt: number;
}

export interface Quote {
  originCountry: string;
  destCountry: string;
  originCurrency: string;
  destCurrency: string;
  amountOrigin: number;
  fee: number;
  rate: number;
  amountDest: number;
  totalToPay: number;
  deliveryMethod: DeliveryMethod;
  reverse?: boolean;
}

export interface AgencySchedule {
  monFri: [string, string];
  sat?: [string, string];
  sun?: [string, string];
}

export interface Agency {
  id: string;
  name: string;
  address: string;
  city: string;
  countryCode: string;
  postalCode: string;
  lat: number;
  lng: number;
  phone: string;
  schedule: AgencySchedule;
  cashAvailable: boolean;
  services: Array<'cash_send' | 'cash_pickup' | 'bank_deposit' | 'wallet'>;
}

export interface DenominationCount {
  value: number;
  count: number;
}

export interface CashSession {
  id: string;
  cashierId: string;
  cashierName: string;
  terminal: string;
  shift: string;
  openedAt: string;
  initialCash: number;
  inflow: number;
  inflowCount: number;
  outflow: number;
  outflowCount: number;
  counted: Record<string, number>;
  closed: boolean;
  closedAt?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  ip: string;
  action: string;
  entity: string;
  detail: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  titleKey: string;
  bodyKey: string;
  params?: Record<string, string | number>;
  createdAt: string;
  read: boolean;
  route?: string;
}

export interface TrackingView {
  mtcn: string;
  status: OrderStatus;
  maskedSender: string;
  maskedBeneficiary: string;
  amountDest?: number;
  currency?: string;
  amountMasked: boolean;
  originCountry?: string;
  destCountry?: string;
  deliveryMethod: DeliveryMethod;
  timeline: Timeline;
  agencyId?: string;
  createdAt: string;
  isOwner: boolean;
  refunded?: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  countryCode: string;
  password: string;
  language: Language;
}

export interface QuoteRequest {
  originCountry: string;
  destCountry: string;
  amount: number;
  deliveryMethod: DeliveryMethod;
  reverse?: boolean;
  channel?: 'web' | 'agent';
  promo?: boolean;
}

export interface CreateTransferInput {
  senderId: string;
  beneficiary: Beneficiary;
  originCountry: string;
  destCountry: string;
  amount: number;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  promo?: boolean;
  rateLock?: RateLock | null;
}

export interface AgentTransferInput {
  senderName: string;
  senderDocument: string;
  senderPhone: string;
  senderCountry: string;
  senderKycLevel: 0 | 1 | 2;
  beneficiaryName: string;
  destCountry: string;
  beneficiaryCity: string;
  amount: number;
  deliveryMethod: DeliveryMethod;
  cashReceived: number;
  cardAmount: number;
  agentId: string;
}

export const KYC2_THRESHOLD_USD = 1000;
export const AML_MONTHLY_THRESHOLD_USD = 3000;
export const RATE_LOCK_MINUTES = 15;
export const FEE_USD: Record<DeliveryMethod, number> = {
  cash: 3,
  bank: 0,
  wallet: 0,
};
export const RESTRICTED_LIST_KEYWORDS = ['sancionado', 'ofac', 'bloqueado', 'restricted'];
