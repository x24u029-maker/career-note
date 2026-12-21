import { createClient } from '@supabase/supabase-js';
import { createSupabaseRepository } from './supabaseRepository.js';
import { createEdgeFunctionGenerator } from './edgeGenerator.js';
export { saveCloudChanges } from './cloudChanges.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloudConfigured = Boolean(url && key);
let client;
let repository;

function getClient() {
  if (!cloudConfigured) throw new Error('Supabase の接続設定がありません。');
  if (!client) client = createClient(new URL(url).origin, key);
  return client;
}
export function getCloudRepository() {
  if (!repository) repository = createSupabaseRepository(getClient());
  return repository;
}
export async function getUserEmail() {
  const { data, error } = await getClient().auth.getSession();
  if (error) throw error;
  return data.session?.user.email || '';
}
export async function signIn(email, password) {
  const { error } = await getClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function signOut() {
  const { error } = await getClient().auth.signOut({ scope: 'local' });
  if (error) throw error;
}
// Gemini is reached only through the Supabase Edge Function; no API key is in the browser.
export function getMailGenerator() {
  const c = getClient();
  return createEdgeFunctionGenerator((name, options) => c.functions.invoke(name, options));
}
