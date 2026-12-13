import { meetingGemini } from "../src/lib/ai/meeting-provider";
import { meetingPreferences, type MeetingItem } from "../src/lib/ai/meeting-schema";

async function main() {
  const rank = meetingGemini();
  if (!rank) throw new Error("Set the server-only Gemini configuration before running the live check.");
  const fixture: MeetingItem = { id: "fictional", kind: "cafe", title: "Fictional", category: "cafe",
    city: "Fictional", locality: null, starts_at: null, price_paise: 36000, is_demo: true };
  try {
    const result = await rank([fixture, { ...fixture, kind: "experience", price_paise: 20000 }],
      meetingPreferences.parse({ city: "Fictional", activity: "coffee" }));
    if (!result) throw new Error("invalid");
    console.log("PASS: Gemini returned a valid ranking for fictional anonymous meeting options.");
  } catch (error) {
    const code = typeof error === "object" && error && "status" in error ? error.status : null;
    console.error("Gemini meeting ranking check failed" + (code ? " (HTTP " + code + ")." : "."));
    process.exitCode = 1;
  }
}

void main();
