import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import LoginPreview from '../src/LoginPreview.jsx';
import '../src/styles.css';

function PreviewPage() {
  const [open, setOpen] = useState(true);
  return open ? <LoginPreview close={() => setOpen(false)}/> : <button onClick={() => setOpen(true)}>プレビューを開く</button>;
}
createRoot(document.getElementById('root')).render(<PreviewPage/>);
