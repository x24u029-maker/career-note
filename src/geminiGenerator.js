import { GEMINI_MODEL } from './geminiPayload.js';

// The caller supplies the request function used to contact Gemini.
export function createGeminiGenerator(request) {
  return async ({ model, payload }) => {
    if (model !== GEMINI_MODEL) throw new Error('未対応のモデルです。');
    const response = await request(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) throw new Error('Gemini の応答を取得できませんでした。');
    return await response.json();
  };
}
