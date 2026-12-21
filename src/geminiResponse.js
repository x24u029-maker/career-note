import { planGeminiAnalysis } from './geminiAnalysis.js';

// Convert a generateContent response into the existing analysis decision.
export function planGeminiResponse(response, context) {
  const candidate = response?.candidates?.[0];
  if (!candidate || candidate.finishReason !== 'STOP') {
    return { status: 'pending', reason: '解析結果が完了していません。' };
  }
  const parts = candidate.content?.parts;
  if (!Array.isArray(parts)) return { status: 'pending', reason: '解析結果を読み取れませんでした。' };
  const text = parts.filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text).join('');
  return planGeminiAnalysis(text, context);
}
