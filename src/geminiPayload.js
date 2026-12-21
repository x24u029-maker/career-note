import { buildAnalysisPrompt } from './analysisPrompt.js';
import { geminiAnalysisSchema } from './geminiAnalysis.js';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

// Build the generateContent request body without sending a request.
export function buildGeminiPayload(input) {
  return {
    contents: [{ role: 'user', parts: [{ text: buildAnalysisPrompt(input) }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: geminiAnalysisSchema,
    },
  };
}
