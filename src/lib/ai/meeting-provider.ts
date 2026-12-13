import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { candidateOrder, type MeetingItem, type MeetingPreferences } from "./meeting-schema";
import { conciseThinking } from "./gemini-thinking";

const rankSchema = z.strictObject({ order: z.array(z.number().int().min(1).max(12)).max(12) });

export function meetingGemini() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) return null;
  return async (items: MeetingItem[], prefs: MeetingPreferences) => {
    const sdk = new GoogleGenAI({ apiKey, httpOptions: { timeout: 25000 } });
    const schema = z.toJSONSchema(rankSchema, { target: "draft-7" });
    delete schema.$schema;
    const { activity, intent, budget, timing } = prefs;
    const response = await sdk.models.generateContent({ model,
      contents: JSON.stringify({ activity, intent, budget, timing, choices: items.map((item, i) => ({
        slot: i + 1, kind: item.kind, pricing: item.price_paise <= (item.kind === "experience" ? 29900 : 120000) ? "lower" : "higher",
      })) }),
      config: {
        systemInstruction: "Rank anonymous, already eligible choices for the user's explicit preferences. Return every slot once in order. Do not add choices or text.",
        responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens: 768,
        thinkingConfig: conciseThinking(model),
      },
    });
    const parsed = rankSchema.parse(JSON.parse(response.text ?? ""));
    const order = candidateOrder(parsed.order, items.length);
    return order.success ? order.data : null;
  };
}
