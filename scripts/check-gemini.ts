import { getGeminiHostGenerator } from "../src/lib/ai/gemini";
import { approvedOverlaps, validateHostResponse } from "../src/lib/ai/host-plan";

async function main() {
  const generator = getGeminiHostGenerator();
  if (!generator) throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL before running the provider check.");
  const fixture = approvedOverlaps([
    { kind: "activity", label: "Filter coffee", member_count: 4 },
    { kind: "language", label: "Tamil", member_count: 3 },
  ]);
  try {
    validateHostResponse(await generator(fixture), fixture.length);
    console.log("PASS: Gemini returned a valid host plan for the fictional overlaps.");
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? ` (HTTP ${error.status})` : "";
    console.error(`Gemini provider or host-plan validation failed${status}.`);
    process.exitCode = 1;
  }
}

void main();
