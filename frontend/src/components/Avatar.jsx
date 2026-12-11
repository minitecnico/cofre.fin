import { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import * as personas from '@dicebear/personas';

// Fundos pastel que conversam com a paleta do app (accent, azul, lilás, rosa, pêssego).
const BACKGROUNDS = ['d0f078', 'b6e3f4', 'c0aede', 'ffd5dc', 'ffdfbf', 'd1d4f9'];

/**
 * Avatar da pessoa: "Personas" de Draftbit (CC BY 4.0 — crédito em Ajustes),
 * desenhado no aparelho pela DiceBear a partir de `seed`, sem rede.
 * Usuário do app: seed vem de useAvatars (padrão = user_id).
 * Quem não é usuário (devedor da cobrança): seed = nome.
 */
export default function Avatar({ seed, size = 32, className = '', title }) {
  const src = useMemo(
    () => createAvatar(personas, { seed: String(seed || '?'), radius: 50, backgroundColor: BACKGROUNDS }).toDataUri(),
    [seed],
  );
  return (
    <img
      src={src}
      width={size}
      height={size}
      alt={title || ''}
      title={title}
      className={`rounded-full flex-shrink-0 ${className}`}
      draggable={false}
    />
  );
}
