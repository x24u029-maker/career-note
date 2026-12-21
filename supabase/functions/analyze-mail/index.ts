import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = 'gemini-3.5-flash-lite';
const MAX_BYTES = 30_000;
const cors = {
  'Access-Control-Allow-Origin': '*', // 本番ではアプリのURLに絞る
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);

  // anonキーのJWTもverify_jwtを通るため、ログイン済みユーザーかを必ず確認する
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply({ error: 'unauthorized' }, 401);

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return reply({ error: 'too large' }, 413);
  let body; try { body = JSON.parse(raw); } catch { return reply({ error: 'bad json' }, 400); }
  if (body?.model !== MODEL || !body?.payload?.contents) return reply({ error: 'bad request' }, 400);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')! },
      body: JSON.stringify(body.payload), signal: AbortSignal.timeout(20000) });
  if (!res.ok) return reply({ error: 'upstream' }, 502);
  return reply(await res.json());
});