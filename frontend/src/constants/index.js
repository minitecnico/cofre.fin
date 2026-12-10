/**
 * Constantes do app — valores fixos compartilhados entre páginas, services e
 * componentes. Centralizar aqui evita "número mágico" espalhado e garante que
 * a mesma regra (ex.: quando uma cobrança fica "parada") valha em todo lugar.
 *
 * Catálogo de bancos (logos) fica em `./banks.js`.
 */

// ── Tempo ───────────────────────────────────────────────────────────────────
export const DAY_MS = 86400000;

// ── Links públicos ──────────────────────────────────────────────────────────
/** Domínio usado nos links compartilhados (/pix, /extrato, /r). */
export const PUBLIC_APP_URL = window.location.origin;

// ── Web Push ────────────────────────────────────────────────────────────────
/**
 * Chave PÚBLICA VAPID (pode ficar no código). A privada fica só na Vercel
 * (VAPID_PRIVATE_KEY), usada por /api/push-notify. Trocar o par = trocar as duas.
 */
export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY
  || 'BNy15qHq2BLrBpEmXkkdhYSqH230CWyOtbZwILPihNeeAl6bdV_aIMEB12v1firPtdT1SOaaDpL7OHJ9pxpRVYw';

// ── Cobranças ───────────────────────────────────────────────────────────────
/** Sem lembrete há ≥ N dias → "cobrar de novo". */
export const CHARGE_STALE_DAYS = 3;
/** Vence em ≤ N dias → entra como "vence em breve". */
export const CHARGE_DUE_SOON_DAYS = 3;
/** Validade do link público do extrato (/extrato/:code), em dias. */
export const SHARE_LINK_DAYS = 90;
/** Teto de parcelas numa cobrança parcelada. */
export const MAX_INSTALLMENTS = 48;
/** localStorage: último dia em que a notificação de cobranças disparou. */
export const CHARGE_NOTIFY_STORAGE_KEY = 'cofre_cobr_notif';

// ── Comprovantes (metas e pagamentos de cobrança) ───────────────────────────
// Mesmas regras dos buckets no Supabase (allowed_mime_types e 5 MB).
export const RECEIPT_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
/** Valor do `accept` do <input type="file">. Sem HEIC: o iOS converte a foto pra JPEG. */
export const RECEIPT_ACCEPT = Object.keys(RECEIPT_EXT).join(',');

// ── PIX ─────────────────────────────────────────────────────────────────────
export const PIX_KEY_TYPES = [
  { value: 'cpf', label: 'CPF' },
  { value: 'cnpj', label: 'CNPJ' },
  { value: 'email', label: 'E-mail' },
  { value: 'phone', label: 'Telefone' },
  { value: 'random', label: 'Aleatória' },
];

// ── Cartões ─────────────────────────────────────────────────────────────────
export const CARD_BRANDS = [
  { value: 'visa', label: 'Visa' },
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'elo', label: 'Elo' },
  { value: 'amex', label: 'American Express' },
  { value: 'hipercard', label: 'Hipercard' },
  { value: 'other', label: 'Outro' },
];

export const CARD_PRESET_COLORS = ['#820ad1', '#ff7a00', '#1e293b', '#dc2626', '#16a34a', '#0ea5e9', '#f59e0b'];

/**
 * Categorias dos gastos de viagem — fixas porque cada viajante tem as próprias
 * categorias do app. `value` bate com o check de trip_expenses.category
 * (migration_trips_shared.sql).
 */
export const TRIP_CATEGORIES = [
  { value: 'hospedagem', label: 'Hospedagem', color: '#8b5cf6' },
  { value: 'transporte', label: 'Transporte', color: '#3b82f6' },
  { value: 'alimentacao', label: 'Alimentação', color: '#f59e0b' },
  { value: 'passeios', label: 'Passeios', color: '#ec4899' },
  { value: 'compras', label: 'Compras', color: '#10b981' },
  { value: 'outro', label: 'Outros', color: '#71717a' },
];
export const tripCategory = (value) => TRIP_CATEGORIES.find((c) => c.value === value) || TRIP_CATEGORIES[TRIP_CATEGORIES.length - 1];

/**
 * Despesas do veículo/empréstimo — mesmo check do banco (migration_vehicle_management.sql).
 * Cores na ordem fixa da paleta categórica validada (skill dataviz: CVD ΔE ≥ 11,8);
 * "Outros" é o cinza neutro. Contraste < 3:1 em algumas → gráfico sempre com rótulo.
 */
export const LOAN_EXPENSE_CATEGORIES = [
  { value: 'manutencao', label: 'Manutenção', color: '#257de0' },
  { value: 'combustivel', label: 'Combustível', color: '#f47230' },
  { value: 'impostos', label: 'IPVA e taxas', color: '#00b894' },
  { value: 'seguro', label: 'Seguro', color: '#f2a600' },
  { value: 'multas', label: 'Multas', color: '#ee7fac' },
  { value: 'estacionamento', label: 'Estacionamento e pedágio', color: '#008a17' },
  { value: 'outros', label: 'Outros', color: '#a1a1aa' },
];
export const loanExpenseCategory = (value) =>
  LOAN_EXPENSE_CATEGORIES.find((c) => c.value === value) || LOAN_EXPENSE_CATEGORIES[LOAN_EXPENSE_CATEGORIES.length - 1];
