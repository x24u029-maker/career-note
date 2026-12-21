import React, { useState } from 'react';

export default function LoginForm({ busy, onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = e => {
    e.preventDefault();
    onLogin(email.trim(), password);
    setPassword('');
  };
  return <form className="login-form" onSubmit={submit}>
    <label className="form-field"><span>メールアドレス</span><input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)}/></label>
    <label className="form-field"><span>パスワード</span><input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/></label>
    <button className="primary-button" disabled={busy}>ログイン</button>
  </form>;
}
