import assert from "node:assert/strict";
import { test } from "node:test";
import { canShareTable, formTables, type Candidate } from "../src/lib/matching/group";
import { scoreOverlap, type OverlapProfile } from "../src/lib/matching/overlap";
import { tableTiming } from "../src/lib/table/lifecycle";

const base: OverlapProfile = {
  hometown: "Mysuru", interests: ["Books", "Badminton"], languages: ["Kannada", "English"],
  graduationYear: 2021, domain: "Product Design",
};
const person = (id: string, data: Partial<Candidate> = {}): Candidate => ({
  ...base, id, city: "Bengaluru", joinedAt: "2026-12-01T00:00:00Z", modes: ["friendship"],
  excludedIds: [], ...data,
});
const group = (...ids: string[]) => ids.map((id) => person(id));

test("identical normalized interest and language sets earn their full weight", () => {
  const result = scoreOverlap(base, { ...base, interests: [" books  ", "BADMINTON", "Books"], languages: ["english", "kannada"] });
  assert.equal(result.total, 100);
  assert.deepEqual(result.components, { hometown: 25, interests: 25, languages: 20, graduation: 15, domain: 15 });
  assert.deepEqual(result.sharedInterests, ["badminton", "books"]);
  assert.deepEqual(result.sharedLanguages, ["english", "kannada"]);
  assert.match(result.reasons.join(" "), /Shared activities: badminton, books/);
});

test("partial and empty overlaps use normalized set similarity", () => {
  const partial = scoreOverlap(base, { ...base, interests: ["Books", "Music"], languages: ["English", "Hindi"] });
  assert.equal(partial.components.interests, 8.33);
  assert.equal(partial.components.languages, 6.67);
  const empty = scoreOverlap(base, { hometown: "Kochi", interests: [], languages: [], graduationYear: 2011, domain: "Law" });
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.reasons, []);
  assert.equal(empty.meaningful, false);
});

test("graduation similarity decreases with distance and never creates a meaningful edge on its own", () => {
  assert.equal(scoreOverlap(base, { ...base, graduationYear: 2022 }).components.graduation, 12.5);
  assert.equal(scoreOverlap(base, { ...base, graduationYear: 2024 }).components.graduation, 7.5);
  assert.equal(scoreOverlap(base, { ...base, graduationYear: 2027 }).components.graduation, 0);
  assert.equal(scoreOverlap(base, { hometown: "", interests: [], languages: [], graduationYear: 2021, domain: "" }).meaningful, false);
});

test("blocks, reports represented as exclusions, city and participation mismatches are hard filters", () => {
  const a = person("a");
  assert.equal(canShareTable(a, person("b", { excludedIds: ["a"] })), false);
  assert.equal(canShareTable(a, person("b", { city: "Mysuru" })), false);
  assert.equal(canShareTable(a, person("b", { modes: ["dating"] })), false);
  assert.equal(canShareTable(a, person("b", { city: " BENGALURU ", modes: ["dating", "friendship"] })), true);
  assert.equal(formTables([...group("a", "b", "c", "d", "e"), person("f", { excludedIds: ["a"] })]).groups.length, 0);
  assert.equal(formTables([...group("a", "b", "c", "d", "e"), person("f", { city: "Pune" })]).groups.length, 0);
});

test("exactly six eligible people form a Table and undersized pools remain queued", () => {
  const five = group("a", "b", "c", "d", "e");
  assert.equal(formTables(five).groups.length, 0);
  assert.equal(formTables(five).unmatched.length, 5);
  const result = formTables([...five, person("f")]);
  assert.deepEqual(result.groups.map((table) => table.map(({ id }) => id)), [["a", "b", "c", "d", "e", "f"]]);
  assert.equal(result.unmatched.length, 0);
});

test("group connectivity excludes isolated candidates and disconnected high-overlap cliques", () => {
  const isolated = person("a", { hometown: "Kochi", interests: ["Music"], languages: ["Malayalam"], graduationYear: 2008, domain: "Law" });
  const connected = group("b", "c", "d", "e", "f", "g");
  assert.deepEqual(formTables([isolated, ...connected]).groups[0].map(({ id }) => id), connected.map(({ id }) => id));
  assert.equal(formTables([isolated, ...connected.slice(0, 5)]).groups.length, 0);
  const otherClique = ["x", "y", "z"].map((id) => ({ ...isolated, id }));
  assert.equal(formTables([...connected.slice(0, 3), ...otherClique]).groups.length, 0);
});

test("queue age breaks ties consistently and no member is repeated across formed Tables", () => {
  const input = [...group(...Array.from({ length: 12 }, (_, index) => String(index).padStart(2, "0"))),
    person("oldest", { joinedAt: "2026-11-25T00:00:00Z" })];
  const expected = formTables(input);
  assert.deepEqual(formTables([...input].reverse()), expected);
  assert.equal(expected.groups[0][0].id, "oldest");
  assert.equal(new Set(expected.groups.flat().map(({ id }) => id)).size, 12);
  assert.equal(expected.unmatched.length, 1);
});

test("the server clock and stored deadlines determine the five-day phase", () => {
  const table = { phase: "forming" as const, opens_at: "2026-12-07T13:30:00Z", picks_open_at: "2026-12-11T13:30:00Z", closes_at: "2026-12-12T13:30:00Z" };
  assert.equal(tableTiming(table, Date.parse("2026-12-07T13:29:59Z")).phase, "forming");
  assert.equal(tableTiming(table, Date.parse("2026-12-08T13:30:00Z")).day, 2);
  assert.equal(tableTiming(table, Date.parse(table.picks_open_at)).phase, "picking");
  assert.equal(tableTiming(table, Date.parse(table.closes_at)).phase, "completed");
  assert.equal(tableTiming({ ...table, phase: "cancelled" }, Date.parse(table.picks_open_at)).phase, "cancelled");
});
