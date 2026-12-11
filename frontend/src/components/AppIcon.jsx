import { useId } from 'react';

/**
 * Ícone ilustrado no estilo de app icon — segue docs/estilo-icones-ideias.md:
 * squircle (raio ≈ 22%) com gradiente de duas cores próximas, um objeto
 * central dentro dos 70% do meio, sombra suave com luz de cima, sem texto.
 * Os ícones de interface (botões, listas) continuam sendo lucide-react.
 */
const ICONS = {
  // Nova despesa — sacola de compras + selo de "menos"
  expense: {
    bg: ['#fb7185', '#e11d48'],
    art: (
      <>
        <path d="M25 25v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="17" y="23" width="30" height="27" rx="5" fill="#fff" />
        <rect x="17" y="23" width="30" height="6" rx="3" fill="#ffe4e6" />
        <circle cx="45" cy="45" r="8" fill="#9f1239" stroke="#fff" strokeWidth="2" />
        <rect x="41" y="43.75" width="8" height="2.5" rx="1.25" fill="#fff" />
      </>
    ),
  },
  // Nova receita — pilha de moedas + selo de seta pra cima
  income: {
    bg: ['#34d399', '#059669'],
    art: (
      <>
        {[42, 36, 30].map((y) => (
          <g key={y}>
            <ellipse cx="30" cy={y + 6} rx="12" ry="4" fill="#d97706" />
            <rect x="18" y={y} width="24" height="6" fill="#f59e0b" />
            <ellipse cx="30" cy={y} rx="12" ry="4" fill="#fcd34d" />
          </g>
        ))}
        <ellipse cx="30" cy="30" rx="7.5" ry="2.3" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
        <circle cx="45" cy="22" r="8" fill="#065f46" stroke="#fff" strokeWidth="2" />
        <path d="M45 26v-8M41.5 21.5 45 18l3.5 3.5" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // Nova cobrança — conta a receber + selo de moeda
  cobranca: {
    bg: ['#d0f078', '#9bc92e'],
    art: (
      <>
        <rect x="17" y="13" width="26" height="34" rx="4" fill="#fff" />
        <rect x="22" y="20" width="16" height="3" rx="1.5" fill="#d4d4d8" />
        <rect x="22" y="27" width="11" height="3" rx="1.5" fill="#d4d4d8" />
        <rect x="22" y="34" width="14" height="3" rx="1.5" fill="#d4d4d8" />
        <circle cx="43" cy="44" r="9" fill="#f59e0b" stroke="#fff" strokeWidth="2" />
        <circle cx="43" cy="44" r="5" fill="none" stroke="#fde68a" strokeWidth="2" />
      </>
    ),
  },
  // Enviar resumo — balão de mensagem com mini gráfico
  summary: {
    bg: ['#3f3f46', '#18181b'],
    art: (
      <>
        <path d="M23 40 20 49l11-8Z" fill="#fff" />
        <rect x="14" y="15" width="36" height="27" rx="8" fill="#fff" />
        <rect x="22" y="30" width="5" height="6" rx="1.5" fill="#9bc92e" />
        <rect x="29.5" y="25.5" width="5" height="10.5" rx="1.5" fill="#9bc92e" />
        <rect x="37" y="21" width="5" height="15" rx="1.5" fill="#9bc92e" />
      </>
    ),
  },
  // Faturas — cartão de crédito
  cards: {
    bg: ['#60a5fa', '#2563eb'],
    art: (
      <>
        <rect x="12" y="19" width="40" height="27" rx="5" fill="#fff" />
        <rect x="12" y="25" width="40" height="5" fill="#1e3a8a" />
        <rect x="17" y="35" width="8" height="6" rx="1.5" fill="#fbbf24" />
        <rect x="31" y="37" width="15" height="2.5" rx="1.25" fill="#bfdbfe" />
      </>
    ),
  },
  // Guardar na meta — cofrinho com moeda entrando
  goals: {
    bg: ['#fcd34d', '#f59e0b'],
    art: (
      <>
        <rect x="21" y="42" width="5" height="8" rx="2" fill="#db2777" />
        <rect x="35" y="42" width="5" height="8" rx="2" fill="#db2777" />
        <path d="M22 28 24 19l7 7Z" fill="#db2777" />
        <ellipse cx="31" cy="36" rx="15" ry="11" fill="#f9a8d4" />
        <ellipse cx="46" cy="36" rx="4" ry="3.5" fill="#ec4899" />
        <circle cx="37" cy="32" r="1.6" fill="#831843" />
        <rect x="27" y="26" width="8" height="2" rx="1" fill="#9d174d" />
        <circle cx="31" cy="17" r="5.5" fill="#fff" stroke="#d97706" strokeWidth="2" />
      </>
    ),
  },
};

export default function AppIcon({ name, size = 48, className = '' }) {
  const icon = ICONS[name];
  // useId devolve ":r0:" — os dois-pontos quebram url(#…) em alguns navegadores.
  const id = useId().replace(/:/g, '');
  if (!icon) return null;
  const [from, to] = icon.bg;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <filter id={`sh${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.2" />
        </filter>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#bg${id})`} />
      <g filter={`url(#sh${id})`}>{icon.art}</g>
    </svg>
  );
}
