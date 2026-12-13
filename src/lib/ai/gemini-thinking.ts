import { ThinkingLevel } from "@google/genai";

export function conciseThinking(model: string) {
  const name = model.replace(/^models\//, "");
  if (/^gemini-3\.[56]-flash/.test(name)) return { thinkingLevel: ThinkingLevel.MINIMAL };
  if (/^gemini-3\.[78]-flash/.test(name)) return { thinkingLevel: ThinkingLevel.LOW };
  return undefined;
}
