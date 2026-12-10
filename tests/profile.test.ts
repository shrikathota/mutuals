import assert from "node:assert/strict";
import { test } from "node:test";
import { aboutSchema, ageAt, draftSchema, emptyProfile, languageList, preferencesSchema, weekendSchema } from "../src/lib/validation/profile";
import { photoError, photoLimit } from "../src/lib/validation/photo";

test("minimum age uses the birthday boundary and rejects invalid profile dates", () => {
  assert.equal(ageAt("2008-12-10", "2026-12-10"), 18);
  assert.equal(ageAt("2008-12-11", "2026-12-10"), 17);
  assert.equal(ageAt("2008-02-29", "2026-02-28"), 17);
  const profile = { name: "Test", birthDate: "1998-12-10", gender: "Woman", pronouns: "", bio: "Reads books." };
  assert(aboutSchema.safeParse(profile).success);
  assert(!aboutSchema.safeParse({ ...profile, birthDate: "2020-01-01" }).success);
  assert(!aboutSchema.safeParse({ ...profile, birthDate: "1998-02-31" }).success);
});

test("drafts may be incomplete and final interests and preferences must agree", () => {
  assert(draftSchema.safeParse(emptyProfile).success);
  assert(!weekendSchema.safeParse({ interests: ["Music", "Books", "Music"] }).success);
  assert(weekendSchema.safeParse({ interests: ["Music", "Books", "Fitness"] }).success);
  assert.deepEqual(languageList(" English, Kannada , english ,"), ["English", "Kannada"]);
  const preferences = { intention: "friendship_only", connection: "friends", minimumAge: "18", maximumAge: "30", preferredGenders: [] };
  assert(preferencesSchema.safeParse(preferences).success);
  assert(!preferencesSchema.safeParse({ ...preferences, connection: "dating" }).success);
  assert(!preferencesSchema.safeParse({ ...preferences, minimumAge: "32" }).success);
});

test("photo validation rejects oversized, unsupported and mislabeled files", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(photoError("image/png", 42, png), null);
  assert(photoError("image/jpeg", 42, png));
  assert(photoError("image/svg+xml", 42, png));
  assert(photoError("image/png", photoLimit + 1, png));
});
