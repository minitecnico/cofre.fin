import { useCallback, useEffect, useState } from 'react';
import { avatarService } from '../services/avatar';

/**
 * Cache em memória das sementes (user_id → seed), compartilhado por todas as
 * telas: o avatar do topo, de Ajustes e das listas de membros usa a mesma
 * resposta, e "Sortear outro" atualiza todos na hora (listeners).
 * Sem rede (viagem offline) cai na semente padrão = user_id.
 */
const cache = new Map();
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

export function useAvatars(userIds) {
  const [, rerender] = useState(0);
  const key = (userIds || []).filter(Boolean).sort().join(',');

  useEffect(() => {
    const fn = () => rerender((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  useEffect(() => {
    const missing = key ? key.split(',').filter((id) => !cache.has(id)) : [];
    if (!missing.length) return;
    missing.forEach((id) => cache.set(id, id)); // padrão até a resposta chegar
    avatarService.getMany(missing)
      .then((found) => {
        Object.entries(found).forEach(([id, seed]) => cache.set(id, seed));
        if (Object.keys(found).length) notify();
      })
      .catch(() => missing.forEach((id) => cache.delete(id))); // tenta de novo na próxima
  }, [key]);

  return useCallback((userId) => cache.get(userId) || userId, []);
}

/** Sorteia um avatar novo pra quem está logado (otimista, reverte no erro). */
export async function shuffleMyAvatar(userId) {
  const previous = cache.get(userId);
  const seed = crypto.randomUUID().slice(0, 12);
  cache.set(userId, seed);
  notify();
  try {
    await avatarService.setMine(seed);
  } catch (err) {
    cache.set(userId, previous || userId);
    notify();
    throw err;
  }
}
