import { GEMINI_MODEL } from './geminiPayload.js';

export const ANALYZE_FUNCTION = 'analyze-mail';

// Builds the generate function used by analyzeMail. The Gemini API key stays on
// the Supabase side: the browser only sends { model, payload } to the Edge
// Function and receives the raw generateContent response. No key is read here.
// `invoke` has the shape of supabase.functions.invoke(name, { body }).
export function createEdgeFunctionGenerator(invoke, functionName = ANALYZE_FUNCTION) {
  return async ({ model, payload }) => {
    if (model !== GEMINI_MODEL) throw new Error('未対応のモデルです。');
    const { data, error } = await invoke(functionName, { body: { model, payload } });
    if (error || !data || typeof data !== 'object') throw new Error('解析を実行できませんでした。');
    return data;
  };
}
