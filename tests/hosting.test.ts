import assert from "node:assert/strict";
import { test } from "node:test";
import { hostEventSchema, individualApplication, isOwnProofPath, istDate, organisationApplication, socialLink } from "../src/lib/validation/hosting";

const user = "00000000-0000-4000-8000-000000000001";

test("social links accept Instagram handles and https links only", () => {
  assert.equal(socialLink.parse("@run.club_blr"), "https://www.instagram.com/run.club_blr");
  assert.equal(socialLink.parse("https://www.strava.com/clubs/12345"), "https://www.strava.com/clubs/12345");
  for (const bad of ["javascript:alert(1)", "http://example.com", "not a link", ""]) assert.equal(socialLink.safeParse(bad).success, false, bad);
});

test("organisations need a social link and proof; individuals need a verifiable address", () => {
  const base = { name: "Run Club", city: "Bengaluru", proofLinks: ["https://lu.ma/past", ""], keepPaths: [] };
  assert.deepEqual(organisationApplication.parse({ ...base, socialLink: "@runclub" }).proofLinks, ["https://lu.ma/past"]);
  assert.equal(organisationApplication.safeParse(base).success, false);
  assert.equal(organisationApplication.safeParse({ ...base, socialLink: "@runclub", proofLinks: ["ftp://x.y"] }).success, false);
  const person = { ...base, proofLinks: [], addressLine: "12 Sample Street", locality: "Indiranagar", postalCode: "560038" };
  assert.equal(individualApplication.safeParse(person).success, true);
  assert.equal(individualApplication.safeParse({ ...person, postalCode: "060038" }).success, false);
  assert.equal(individualApplication.safeParse({ ...person, addressLine: "" }).success, false);
});

test("proof paths stay inside the applicant's own folder", () => {
  assert(isOwnProofPath(user, `${user}/0f8fad5b-d9cb-469f-a165-70867728950e.png`));
  assert(!isOwnProofPath(user, `00000000-0000-4000-8000-000000000002/0f8fad5b-d9cb-469f-a165-70867728950e.png`));
  assert(!isOwnProofPath(user, `${user}/../profile`));
});

test("event input is validated and scheduled in IST", () => {
  const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const local = new Date(start.getTime() + 330 * 60 * 1000).toISOString().slice(0, 16);
  assert.equal(istDate(local).toISOString().slice(0, 16), start.toISOString().slice(0, 16));
  const event = { requestId: user, title: "Sunrise 5K", description: "An easy social run around the lake.", category: "running",
    startsAt: local, city: "Bengaluru", venue: "Lake gate", address: "1 Lake Road, Bengaluru", capacity: 10, priceRupees: 200 };
  assert.equal(hostEventSchema.safeParse(event).success, true);
  assert.equal(hostEventSchema.safeParse({ ...event, priceRupees: 20 }).success, false);
  assert.equal(hostEventSchema.safeParse({ ...event, capacity: 0 }).success, false);
  assert.equal(hostEventSchema.safeParse({ ...event, category: "swiping" }).success, false);
  assert.equal(hostEventSchema.safeParse({ ...event, startsAt: "2020-01-01T10:00" }).success, false);
});

test("a database without the host-events migration is detected so hosting degrades instead of failing", async () => {
  const { isMissingHostingSchema } = await import("../src/lib/hosting/schema");
  assert(isMissingHostingSchema({ code: "42703" }));
  assert(isMissingHostingSchema({ code: "PGRST205" }));
  assert(isMissingHostingSchema({ code: "PGRST202" }));
  assert(!isMissingHostingSchema({ code: "42501" }));
  assert(!isMissingHostingSchema(null));
});
