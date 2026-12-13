import { assistantContext } from "../src/lib/ai/tasha-schema";
import { tashaProvider } from "../src/lib/ai/tasha";

async function main() {
  const provider = tashaProvider();
  if (!provider) throw new Error("Set the server-only Gemini configuration before running the live check.");
  try {
    const history = [{ user: "Let’s plan an imaginary coffee meetup.", assistant: "How about a relaxed café and a book recommendation?" }];
    const stream = await provider.stream(assistantContext(history, "Suggest one other conversation topic."), AbortSignal.timeout(provider.timeout));
    let chunks = 0;
    let finishReason: string | undefined;
    for await (const part of stream) {
      if (part.text?.trim()) chunks++;
      finishReason = part.candidates?.[0]?.finishReason ?? finishReason;
    }
    if (!chunks && finishReason) console.error("Provider finished without visible text (" + finishReason + ").");
    if (!chunks) throw new Error("empty");
    console.log("PASS: live Tasha provider returned " + chunks + " text chunks for a fictional follow-up.");
  } catch (error) {
    const code = typeof error === "object" && error && "status" in error ? error.status : null;
    console.error("Tasha live provider check failed" + (code ? " (HTTP " + code + ")." : error instanceof Error ? " (" + error.name + ")." : "."));
    process.exitCode = 1;
  }
}

void main();
