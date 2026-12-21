import React, { useEffect } from 'react';
import { Icon, Logo } from './ui.jsx';

export default function LoginPreview({ close }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <section className="editor-modal login-preview" role="dialog" aria-modal="true" aria-labelledby="login-preview-title">
      <div className="modal-header"><span className="tag">画面プレビュー</span><button autoFocus className="icon-button" aria-label="閉じる" onClick={close}><Icon name="close"/></button></div>
      <Logo/>
      <h2 id="login-preview-title">就活ノートにログイン</h2>
      <p>企業や選考の記録を確認するための画面です。</p>
      <div className="login-preview-fields">
        <label className="form-field"><span>メールアドレス</span><input disabled placeholder="you@example.com"/></label>
        <label className="form-field"><span>パスワード</span><input disabled type="password" placeholder="パスワード"/></label>
        <button className="primary-button" disabled>ログイン</button>
      </div>
      <p className="form-help">見た目の確認用です。入力やログインはできません。</p>
      <button className="secondary-button" onClick={close}>プレビューを閉じる</button>
    </section>
  </div>;
}
