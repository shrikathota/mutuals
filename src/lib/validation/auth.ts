import { z } from "zod";

const email = z.string().trim().toLowerCase().max(254, "Enter a shorter email address.")
  .pipe(z.email("Enter a valid email address."));
const password = z.string().min(12, "Use at least 12 characters.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 bytes.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200),
});
export const registerSchema = z.object({ email, password });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ password, confirmPassword: z.string() })
  .refine(({ password, confirmPassword }) => password === confirmPassword, {
    path: ["confirmPassword"], message: "Passwords must match.",
  });
export const emailLinkSchema = z.object({
  tokenHash: z.string().regex(/^[\w-]{20,256}$/),
  type: z.enum(["email", "recovery"]),
});
