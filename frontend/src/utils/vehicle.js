import { IPVA_CALENDARS, BR_UFS } from '../constants/ipva';
import { todayISO } from './format';

/** "abc-1d23" → "ABC1D23" (formato guardado no banco). */
export function normalizePlate(input) {
  return (input || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

/** Placa antiga (AAA9999) ou Mercosul (AAA9A99). */
export const isValidPlate = (plate) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate);

/** "ABC1234" → "ABC-1234"; Mercosul fica sem hífen. */
export function formatPlate(plate) {
  if (!plate) return '';
  return /^[A-Z]{3}[0-9]{4}$/.test(plate) ? `${plate.slice(0, 3)}-${plate.slice(3)}` : plate;
}

/** Dias de hoje até 'YYYY-MM-DD' (negativo = já passou), sem fuso. */
function daysUntil(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const [ty, tm, td] = todayISO().split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

/**
 * Próximo vencimento do IPVA do veículo.
 * - `ipva_due` digitado à mão vence o calendário;
 * - senão, o calendário da UF pelo final da placa (ano atual ou o seguinte já publicado);
 * - sem nenhum dos dois: `{ unknown: true, searchUrl }` pra consultar na Sefaz.
 * @returns {null | { date, days, note?, source?, manual?, year? } | { unknown: true, ufName, searchUrl }}
 */
export function ipvaInfo(vehicle) {
  if (vehicle.ipva_due) return { date: vehicle.ipva_due, days: daysUntil(vehicle.ipva_due), manual: true };
  if (!vehicle.uf || !vehicle.plate) return null;

  const final = Number(vehicle.plate.slice(-1));
  const thisYear = Number(todayISO().slice(0, 4));
  for (const year of [thisYear, thisYear + 1]) {
    const cal = IPVA_CALENDARS[year]?.[vehicle.uf];
    if (!cal) continue;
    const date = cal.dates[final];
    // Já passou e o do ano seguinte saiu? Mostra o próximo.
    if (daysUntil(date) < 0 && IPVA_CALENDARS[year + 1]?.[vehicle.uf]) continue;
    return { date, days: daysUntil(date), note: cal.note, source: cal.source, year };
  }

  const ufName = BR_UFS.find((u) => u.value === vehicle.uf)?.name || vehicle.uf;
  const year = Number(todayISO().slice(5, 7)) >= 10 ? thisYear + 1 : thisYear;
  return {
    unknown: true,
    ufName,
    searchUrl: `https://www.google.com/search?q=${encodeURIComponent(`calendário IPVA ${year} ${ufName} final de placa site:gov.br`)}`,
  };
}
