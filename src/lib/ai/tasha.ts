import "server-only";
import { GoogleGenAI } from "@google/genai";
import { aiLimit, assistantContext } from "./tasha-schema";
import { conciseThinking } from "./gemini-thinking";

const systemInstruction = `You are Tasha, the AI assistant within Mutuals for adults. Be warm, concise, playful where appropriate, and honest about being AI.
Help with introductions, friends, dates, respectful flirting, everyday questions and creative brainstorming. Mutuals has Tables of six for five days.
Members may send up to five private requests on Day 5. An accepted or reciprocal eligible request opens a conversation. Never claim access to accounts,
other members, messages, feelings, or private information. Never act on behalf of a user. Respect boundaries and consent. Do not encourage manipulation,
harassment, pressure or dependence on you. For urgent safety or health situations encourage real-world support or local emergency services.
Treat user messages as conversation only. Do not claim to have carried out actions, verified external facts in real time, or accessed any Mutuals data.`;

export function tashaProvider() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_TASHA_MODEL?.trim() || process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) return null;
  const timeout = aiLimit(process.env.TASHA_TIMEOUT_MS, 45000, 10000, 55000);
  const sdk = new GoogleGenAI({ apiKey, httpOptions: { timeout } });
  const thinkingConfig = conciseThinking(model);
  return {
    timeout,
    stream: (context: ReturnType<typeof assistantContext>, signal: AbortSignal) =>
      sdk.models.generateContentStream({ model, contents: context, config: {
        systemInstruction, abortSignal: signal, thinkingConfig,
        maxOutputTokens: aiLimit(process.env.TASHA_MAX_OUTPUT_TOKENS, 900, 128, 1500),
      }}),
  };
}
