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

// ログイン
const { error } = await supabase.auth.signInWithPassword({ email, password });

// ログアウト
await supabase.auth.signOut();

// ログイン状態の取得と監視
const { data: { session } } = await supabase.auth.getSession();
const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
  // sessionが入れば認証済み、nullなら未ログイン
});

import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient"; // 実際のパスに合わせる

function AuthGate({ children }) {
  const [session, setSession] = useState(undefined); // undefined=確認中
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  const login = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setMessage(error ? "ログインに失敗しました" : "");
  };

  if (session === undefined) return <p>確認中…</p>;
  if (!session) {
    return (
      <div>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="メール" />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="パスワード" />
        <button onClick={login}>ログイン</button>
        <p>{message}</p>
      </div>
    );
  }
  return (
    <>
      <button onClick={() => supabase.auth.signOut()}>ログアウト</button>
      {children}
    </>
  );
}