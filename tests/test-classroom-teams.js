"use strict";
const assert = require("node:assert/strict");
const teams = require("../js/classroom-teams.js");

assert.equal(teams.normalizeCount(3, 10), 3);
assert.equal(teams.normalizeCount(99, 3), 3);
assert.equal(teams.normalizeCount(0, 3), 1);
assert.equal(teams.normalizeCount("bad", 8), 2);
assert.equal(teams.isRole("commander"), true);
assert.equal(teams.isRole("owner"), false);

const roster = Array.from({ length: 10 }, (_, index) => ({ code: "К-" + String(index + 1).padStart(2, "0"), attendance: "present" }));
const assigned = teams.distribute(roster, 3);
assert.equal(assigned.length, 10);
assert.deepEqual(assigned.map(person => person.team), [1, 2, 3, 1, 2, 3, 1, 2, 3, 1]);
assert.deepEqual(assigned.slice(0, 3).map(person => person.role), ["commander", "commander", "commander"]);
assert.equal(assigned[3].role, "safety");
assert.equal(assigned[6].role, "call");
assert.equal(assigned[9].role, "first_aid");
assert.equal(roster[0].team, undefined, "distribution must not mutate the source roster");

const summary = teams.summarize(assigned);
assert.deepEqual(summary.map(group => [group.number, group.members.length]), [[1, 4], [2, 3], [3, 3]]);
assert.equal(teams.summarize([{ code: "К-99", team: 0 }]).length, 0);
assert.equal(teams.distribute([], 2).length, 0);
console.log("Classroom teams tests passed: bounded team count, balanced distribution, role rotation, immutable roster and safe summary.");
