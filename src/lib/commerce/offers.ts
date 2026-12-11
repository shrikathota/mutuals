import { z } from "zod";

export const categories = {
  coffee: "Coffee meetups", board_games: "Board game evenings", badminton: "Badminton", pottery: "Pottery workshops",
  books: "Book clubs", walks: "Weekend walks", tech: "Tech community mixers", language_roots: "Language and hometown meetups",
};
export const ticketRange = { minimum: 19900, maximum: 29900 };
export const extraPassPrice = 9900;
export const simulatedNotice = "Demo checkout — no real payment will be processed.";
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const money = (paise: number) => inr.format(paise / 100);
export const eventDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});
export const cycleDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
export const experienceCheckout = z.strictObject({
  id: z.uuid(), requestId: z.uuid(), price: z.number().int().min(ticketRange.minimum).max(ticketRange.maximum), confirmed: z.literal(true),
});
export const passCheckout = z.strictObject({ cycle: z.iso.date(), price: z.literal(extraPassPrice), confirmed: z.literal(true) });
export const invitation = z.strictObject({ table: z.uuid(), experience: z.uuid() });
