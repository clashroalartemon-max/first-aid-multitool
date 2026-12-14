(function (root) {
  "use strict";
  var roles = [
    { id: "unassigned", label: "Не назначена" },
    { id: "commander", label: "Командир группы" },
    { id: "safety", label: "Контроль безопасности" },
    { id: "call", label: "Связь и вызов 112" },
    { id: "first_aid", label: "Оказание первой помощи" },
    { id: "observer", label: "Наблюдатель / докладчик" },
    { id: "participant", label: "Участник группы" }
  ];
  var roleIds = roles.map(function (role) { return role.id; });
  function normalizeCount(value, participantCount) {
    var max = Math.min(6, Math.max(1, Number(participantCount) || 1));
    var count = Number(value);
    if (!Number.isInteger(count)) count = Math.min(2, max);
    return Math.max(1, Math.min(max, count));
  }
  function isRole(value) { return roleIds.indexOf(value) !== -1; }
  function distribute(participants, count) {
    if (!Array.isArray(participants) || !participants.length) return [];
    var teamCount = normalizeCount(count, participants.length);
    return participants.map(function (person, index) {
      var teamPosition = Math.floor(index / teamCount);
      return Object.assign({}, person, {
        team: index % teamCount + 1,
        role: roles[Math.min(teamPosition + 1, roles.length - 1)].id
      });
    });
  }
  function summarize(participants) {
    var groups = new Map();
    (Array.isArray(participants) ? participants : []).forEach(function (person) {
      var team = Number(person && person.team);
      if (!Number.isInteger(team) || team < 1 || team > 6) return;
      if (!groups.has(team)) groups.set(team, []);
      groups.get(team).push({ code: String(person.code || ""), role: isRole(person.role) ? person.role : "unassigned" });
    });
    return Array.from(groups.keys()).sort(function (a, b) { return a - b; }).map(function (number) {
      return { number: number, members: groups.get(number) };
    });
  }
  var api = { roles: roles, normalizeCount: normalizeCount, isRole: isRole, distribute: distribute, summarize: summarize };
  root.PP_CLASSROOM_TEAMS = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
