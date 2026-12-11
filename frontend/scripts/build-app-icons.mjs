/**
 * Gera src/components/appIconArt.js com os ícones ilustrados do app
 * (docs/estilo-icones-ideias.md). O objeto central vem do Fluent Emoji Flat
 * (Microsoft, licença MIT) e só os usados entram no bundle — não o pacote todo.
 *
 * Ícone novo: acrescente em ICONS (nome no app → emoji + cores do fundo)
 * e rode `npm run icons`. Nomes dos emojis: node_modules/@iconify-json/fluent-emoji-flat/icons.json
 */
import { readFileSync, writeFileSync } from 'node:fs';

const ICONS = {
  home: ['house', '#7dd3fc', '#0ea5e9'],
  income: ['chart-increasing', '#6ee7b7', '#10b981'],
  expense: ['shopping-bags', '#fda4af', '#f43f5e'],
  cobranca: ['handshake', '#f9a8d4', '#db2777'],
  summary: ['mobile-phone-with-arrow', '#52525b', '#18181b'],
  cards: ['credit-card', '#93c5fd', '#2563eb'],
  goals: ['bullseye', '#fde68a', '#f59e0b'],
  recurring: ['spiral-calendar', '#fdba74', '#ea580c'],
  trips: ['airplane', '#67e8f9', '#0891b2'],
  categories: ['label', '#c4b5fd', '#7c3aed'],
  vehicles: ['automobile', '#d0f078', '#9bc92e'],
  settings: ['gear', '#475569', '#1e293b'],
  admin: ['shield', '#a5b4fc', '#4f46e5'],
  loan: ['classical-building', '#5eead4', '#0d9488'],
  import: ['bar-chart', '#7dd3fc', '#0284c7'],
  password: ['key', '#a5b4fc', '#4f46e5'],
  tour: ['compass', '#5eead4', '#0d9488'],
  feedback: ['speech-balloon', '#f9a8d4', '#db2777'],
  logout: ['door', '#d0f078', '#9bc92e'],
  group: ['busts-in-silhouette', '#7dd3fc', '#0ea5e9'],
  template: ['page-facing-up', '#86efac', '#16a34a'],
  month: ['calendar', '#7dd3fc', '#0284c7'],
  history: ['file-cabinet', '#c4b5fd', '#7c3aed'],
  tip: ['light-bulb', '#fde68a', '#f59e0b'],
  notes: ['memo', '#fde68a', '#f59e0b'],
  search: ['magnifying-glass-tilted-left', '#d0f078', '#9bc92e'],
  stats: ['bar-chart', '#a5b4fc', '#4f46e5'],
  usage: ['chart-increasing', '#7dd3fc', '#0284c7'],
  logs: ['scroll', '#fdba74', '#ea580c'],
  receipt: ['receipt', '#fda4af', '#f43f5e'],
  documents: ['file-folder', '#7dd3fc', '#0284c7'],
  bug: ['lady-beetle', '#d0f078', '#9bc92e'],
  transaction: ['coin', '#6ee7b7', '#10b981'],
  notfound: ['magnifying-glass-tilted-left', '#e4e4e7', '#a1a1aa'],
};

const set = JSON.parse(readFileSync(new URL('../node_modules/@iconify-json/fluent-emoji-flat/icons.json', import.meta.url)));
const out = {};
for (const [name, [emoji, from, to]] of Object.entries(ICONS)) {
  const icon = set.icons[emoji];
  if (!icon) throw new Error(`Emoji "${emoji}" não existe no Fluent Emoji Flat`);
  out[name] = { bg: [from, to], size: icon.width || set.width, body: icon.body };
}

writeFileSync(
  new URL('../src/components/appIconArt.js', import.meta.url),
  `// GERADO por scripts/build-app-icons.mjs — não editar à mão (npm run icons).\n`
  + `// Objetos: Fluent Emoji Flat, © Microsoft, licença MIT.\n`
  + `export const APP_ICONS = ${JSON.stringify(out, null, 2)};\n`,
);
console.log(`${Object.keys(out).length} ícones gerados`);
