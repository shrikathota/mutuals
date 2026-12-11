import assert from "node:assert/strict";
import { test } from "node:test";
import { moderationUpdate, reportCategories, safetyReport } from "../src/lib/validation/safety";

const id = "00000000-0000-4000-8000-000000000001";
const target = { scope: "table", id, seat: 2 };

test("report input uses category keys and a single authorized-context reference", () => {
  for (const category of Object.keys(reportCategories)) {
    assert(safetyReport.safeParse({ target, category, reason: "Fixture concern" }).success);
  }
  assert(!safetyReport.safeParse({ target: { ...target, message: id }, category: "spam", reason: "Fixture concern" }).success);
  assert(!safetyReport.safeParse({ target: { scope: "connection", id, userId: id }, category: "spam", reason: "Fixture concern" }).success);
  assert(!safetyReport.safeParse({ target, category: "Spam", reason: "Fixture concern" }).success);
});

test("moderation review validates the current version, status and resolution note", () => {
  const review = { id, version: "2026-12-11T12:00:00.123456+00:00", status: "resolved", note: "Reviewed" };
  assert(moderationUpdate.safeParse(review).success);
  assert(!moderationUpdate.safeParse({ ...review, note: " " }).success);
  assert(!moderationUpdate.safeParse({ ...review, status: "Resolved" }).success);
});
