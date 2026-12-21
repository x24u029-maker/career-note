import { buildGeminiPayload, GEMINI_MODEL } from './geminiPayload.js';
import { planGeminiResponse } from './geminiResponse.js';
import { duplicateMail } from './mailDraft.js';

// The caller supplies the model generation function. This module makes no
// network requests itself and never writes records.
export async function analyzeMail({ subject = '', body = '', ...context }, generate) {
  const { companies = [], events = [], reviews = [], messageId } = context;
  if (!messageId) return { status: 'pending', reason: 'メール識別子がありません。' };
  if (duplicateMail(reviews, messageId) || events.some(e => e.messageId === messageId)) {
    return { status: 'duplicate' };
  }
  const input = { subject, body, companies };
  try {
    const response = await generate({ model: GEMINI_MODEL, payload: buildGeminiPayload(input) });
    return planGeminiResponse(response, { ...context, companies, events, reviews, text: subject + '\n' + body });
  } catch {
    return { status: 'pending', reason: 'メール解析を完了できませんでした。再試行してください。' };
  }
}
