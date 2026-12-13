import { z } from "zod";

export const aiConsentInput = z.strictObject({
  scope: z.enum(["tasha_gemini", "meeting_gemini"]),
  decision: z.boolean(),
});

export type AiConsentScope = z.infer<typeof aiConsentInput>["scope"];

export function isSameOriginConsentRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return site === null ? request.headers.get("origin") === new URL(request.url).origin : site === "same-origin";
}
