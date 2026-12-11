import { supabase } from './supabase';
import { currentUserId } from './index';

/**
 * Sementes dos avatares (migration_avatars.sql). Quem nunca sorteou não tem
 * linha — a semente padrão é o próprio user_id (resolvida no hook useAvatars).
 */
export const avatarService = {
  /** { user_id: seed } só de quem já sorteou um avatar. */
  async getMany(userIds) {
    if (!userIds.length) return {};
    const { data, error } = await supabase.rpc('get_avatars', { p_user_ids: userIds });
    if (error) throw error;
    return Object.fromEntries((data || []).map((r) => [r.user_id, r.seed]));
  },

  async setMine(seed) {
    const userId = await currentUserId();
    const { error } = await supabase
      .from('avatars')
      .upsert({ user_id: userId, seed, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
};
