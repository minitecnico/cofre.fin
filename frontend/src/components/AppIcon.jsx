import { useId } from 'react';
import { APP_ICONS } from './appIconArt';

/**
 * Ícone ilustrado no estilo de app icon — segue docs/estilo-icones-ideias.md:
 * squircle (raio ≈ 22%) com gradiente de duas cores próximas, um objeto
 * central dentro dos 70% do meio, sombra suave com luz de cima, sem texto.
 *
 * Usado onde o ícone representa um TEMA (página, seção, item de navegação,
 * card). Ícones de AÇÃO/STATUS (fechar, setas, lixeira, check, alerta)
 * continuam lucide-react — o guia chama esses de "ícone de interface".
 *
 * Os objetos vêm de appIconArt.js (gerado por `npm run icons`).
 */
export default function AppIcon({ name, size = 48, className = '' }) {
  // useId devolve ":r0:" — os dois-pontos quebram url(#…) em alguns navegadores.
  const id = useId().replace(/:/g, '');
  const icon = APP_ICONS[name];
  if (!icon) return null;
  const [from, to] = icon.bg;
  // Objeto ocupa 64% do lado, centrado (safe area de 70% com folga pra sombra).
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`flex-shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <filter id={`sh${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.2" floodColor="#000" floodOpacity="0.22" />
        </filter>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#bg${id})`} />
      <svg
        x="11.5" y="11.5" width="41" height="41"
        viewBox={`0 0 ${icon.size} ${icon.size}`}
        filter={`url(#sh${id})`}
        dangerouslySetInnerHTML={{ __html: icon.body }}
      />
    </svg>
  );
}
