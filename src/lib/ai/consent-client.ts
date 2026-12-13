import type { AiConsentScope } from "./consent";

const unavailable = "Could not save your AI consent. Try again.";

export async function setAiConsent(scope: AiConsentScope, decision: boolean): Promise<{ granted: boolean } | { error: string }> {
  try {
    const response = await fetch("/api/account/ai-consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, decision }),
    });
    if (response.status === 401) return { error: "Your session expired. Sign in again to change AI consent." };
    if (!response.ok) return { error: unavailable };
    const data = await response.json();
    return data?.granted === decision ? { granted: decision } : { error: unavailable };
  } catch {
    return { error: unavailable };
  }
}
