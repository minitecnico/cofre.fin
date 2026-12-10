import { supabase } from './supabase';
import { currentUserId, detachOrDelete } from './index';

/**
 * Veículos (migration_vehicles.sql) — ficha do carro/moto, ligada à Tabela
 * FIPE e, opcionalmente, ao empréstimo que o financiou. Só o dono (RLS).
 */
export const vehicleService = {
  async list() {
    const { data, error } = await supabase.from('vehicles').select('*').order('created_at');
    if (error) throw error;
    return data || [];
  },

  async get(id) {
    const { data, error } = await supabase.from('vehicles').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },

  /** Veículo ligado a um empréstimo, ou null. */
  async byLoan(groupId) {
    const { data, error } = await supabase.from('vehicles').select('*').eq('installment_group_id', groupId).maybeSingle();
    if (error) throw error;
    return data;
  },

  /** Cria (sem `id`) ou atualiza. */
  async save(fields, id = null) {
    const row = { ...fields, updated_at: new Date().toISOString() };
    const query = id
      ? supabase.from('vehicles').update(row).eq('id', id)
      : supabase.from('vehicles').insert({ ...row, user_id: await currentUserId() });
    const { data, error } = await query.select('*').single();
    if (error) {
      if (error.code === '23505') throw new Error('Esse empréstimo já tem um veículo vinculado.');
      throw error;
    }
    return data;
  },

  /** Liga ao empréstimo (groupId) ou desliga (null). */
  async setLoan(id, groupId) {
    return vehicleService.save({ installment_group_id: groupId }, id);
  },

  /** Apaga o veículo; despesas e documentos só dele vão junto, os do empréstimo ficam. */
  async remove(id) {
    await detachOrDelete('vehicle_id', id);
    const { error } = await supabase.from('vehicles').delete().eq('id', id);
    if (error) throw error;
  },
};
