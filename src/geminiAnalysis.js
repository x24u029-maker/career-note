import { eventTypes, stages } from './data.js';
import { planAnalysis } from './analysisPolicy.js';

// JSON Schema for the structured Gemini response. Dates use YYYY-MM-DD and
// times HH:mm. Empty strings indicate that the email does not supply a value.
const string = description => ({ type: 'string', description });
const evidenceFields = {
  company: string('企業名を本文からそのまま引用'),
  type: string('イベント種別の根拠を本文からそのまま引用'),
  date: string('イベント日付の根拠を本文からそのまま引用'),
  time: string('時刻の根拠を本文からそのまま引用'),
  actionDue: string('対応期限の根拠を本文からそのまま引用'),
  stage: string('選考段階の根拠を本文からそのまま引用'),
};
const fields = {
  companyId: string('与えられた企業一覧のID。不明なら空文字'),
  type: { type: 'string', enum: [...eventTypes] },
  title: string('イベント名'),
  date: string('イベント日 YYYY-MM-DD。不明なら空文字'),
  time: string('時刻 HH:mm。不明なら空文字'),
  actionDue: string('対応期限 YYYY-MM-DD。不明なら空文字'),
  result: string('結果を本文からそのまま引用。不明なら空文字'),
  action: string('次の対応を本文からそのまま引用。不明なら空文字'),
  stage: { type: 'string', enum: ['', ...stages] },
  uncertain: { type: 'boolean', description: '内容に曖昧さがある場合は true' },
  needsDecision: { type: 'boolean', description: '参加など本人の判断が必要なら true' },
  evidence: { type: 'object', properties: evidenceFields, required: Object.keys(evidenceFields) },
};
export const geminiAnalysisSchema = { type: 'object', properties: fields, required: Object.keys(fields) };

// Route every parsed response through the existing decision policy.
export function planGeminiAnalysis(responseText, context) {
  let analysis;
  try { analysis = JSON.parse(responseText); }
  catch { return { status: 'pending', reason: '解析結果を読み取れませんでした。' }; }
  if (!analysis || typeof analysis !== 'object' || Array.isArray(analysis)) {
    return { status: 'pending', reason: '解析結果を読み取れませんでした。' };
  }
  return planAnalysis({ ...context, analysis });
}
