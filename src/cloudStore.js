import { createClient } from '@supabase/supabase-js';
import { createSupabaseRepository } from './supabaseRepository.js';
export { saveCloudChanges } from './cloudChanges.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloudConfigured = Boolean(url && key);
let repository;

export function getCloudRepository() {
  if (!cloudConfigured) throw new Error('Supabase の接続設定がありません。');
  if (!repository) repository = createSupabaseRepository(createClient(new URL(url).origin, key));
  return repository;
}
