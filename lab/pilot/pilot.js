/* Local contest pilot calculator. Only aggregate data leaves the imported CSV. */
(function (root) {
  "use strict";
  const fields = Object.freeze({
    "2": ["code", "pre_correct", "pre_total", "post_correct", "post_total", "repeat_correct", "repeat_total"],
    "5": ["code", "pre_found", "pre_seconds", "post_found", "post_seconds"]
  });
  const kinds = ["REAL", "SYNTHETIC"], maxBytes = 1024 * 1024, maxRows = 10000, maxCellChars = 4096;
  const trimCell = value => value.replace(/^[ \t\r\n\u00a0\u2007\u2009\u202f]+|[ \t\r\n\u00a0\u2007\u2009\u202f]+$/g,"");
  const fail = message => { throw new Error(message); };
  const requireRow = (condition, line, reason) => { if (!condition) fail("Проверьте строку " + line + ": " + reason); };
  const round2 = value => (value < 0 ? -1 : 1) * Math.floor(Math.abs(value) * 100 + .5 + 1e-9) / 100 || 0;
  const mean = values => values.length ? round2(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
  const median = values => {
    if (!values.length) return null;
    const sorted = values.slice().sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };

  // RFC-style quoted fields, doubled quotes, CRLF and LF. No data values in errors.
  function* records(source, delimiter, lineOffset = 0) {
    let line = 1 + lineOffset, start = 1 + lineOffset, fields = [], value = "", quoted = false, closed = false, any = false;
    function append(text) {
      value += text;
      // Field content may include escaped quotes or quoted newlines. Bound
      // actual decoded character count; valid schema fields are ASCII anyway.
      if (value.length > maxCellChars && Array.from(value).length > maxCellChars) fail("Слишком длинное поле CSV: максимум 4096 символов");
    }
    for (let i = 0; i < source.length; i++) {
      const c = source[i], newline = c === "\n" || c === "\r";
      if (quoted) {
        if (c === '"') {
          if (source[i + 1] === '"') { append('"'); i++; }
          else { quoted = false; closed = true; }
        } else if (newline) {
          append(c);
          if (c === "\r" && source[i + 1] === "\n") { append("\n"); i++; }
          line++;
        } else append(c);
        continue;
      }
      if (closed && c !== delimiter && !newline) fail("Не удалось прочитать CSV");
      if (c === delimiter || newline) {
        if (c === delimiter) {
          fields.push(value); value = ""; closed = false; any = true;
        } else {
          yield {line: start, row: any || value.length || fields.length || closed ? fields.concat(value) : []};
          fields = []; value = ""; closed = false; any = false;
          if (c === "\r" && source[i + 1] === "\n") i++;
          line++; start = line;
        }
      } else if (c === '"' && !value.length) {
        quoted = true; any = true;
      } else {
        append(c); any = true;
      }
    }
    if (quoted) fail("Не удалось прочитать CSV");
    if (any || value.length || fields.length || closed) yield {line: start, row: fields.concat(value)};
  }

  function report(track, source, kind) {
    if (!Object.prototype.hasOwnProperty.call(fields, track)) fail("Ожидается номер 2 или 5");
    if (!kinds.includes(kind)) fail("record_kind должен быть REAL или SYNTHETIC");
    if (typeof source !== "string" || new TextEncoder().encode(source).length > maxBytes) fail("Файл превышает 1 МиБ");
    if (source[0] === "\ufeff") source = source.slice(1);
    if (source.includes("\x00") || source.includes("\ufeff")) fail("CSV содержит недопустимый символ");
    const header = fields[track], expected = header.concat("record_kind");
    const directive = /^sep=([,;])(?:\r\n|\n|\r)/.exec(source);
    const delimiters = directive ? [directive[1]] : [",",";"], lineOffset = directive ? 1 : 0;
    if (directive) source = source.slice(directive[0].length);
    let stream = null;
    for (const delimiter of delimiters) {
      try {
        const candidate=records(source,delimiter,lineOffset), first=candidate.next();
        if (!first.done && JSON.stringify(first.value.row) === JSON.stringify(expected)) { stream=candidate;break; }
      } catch (_) { /* The other delimiter still requires an exact header. */ }
    }
    if (!stream) fail("Неверные столбцы; используйте шаблон с record_kind");
    const seen = new Set(), pairs = [], repeats = [], times = [], preValues = [], postValues = [], preOnlyValues = [], postOnlyValues = [];
    let preCount = 0, postCount = 0, preOnly = 0, postOnly = 0, neither = 0,
      improved = 0, unchanged = 0, worsened = 0, unequalTotals = 0,
      preFound = 0, postFound = 0, pairedRepeat = 0;
    for (const {line, row} of stream) {
      if (!row.length) continue;
      if (seen.size >= maxRows) fail("Допустимо не более 10000 строк наблюдений");
      requireRow(row.length === expected.length, line, "ожидается " + expected.length + " столбцов");
      if (row[row.length - 1] !== kind) fail("Строка " + line + ": record_kind не совпадает с выбранной маркировкой");
      const rawCode = trimCell(row[0]);
      requireRow(/^[a-zA-Z0-9_-]{2,16}$/.test(rawCode), line, "недопустимый формат условного кода");
      const code = rawCode.toUpperCase();
      requireRow(!seen.has(code), line, "повтор условного кода без учёта регистра");
      seen.add(code);
      const values = row.slice(1, header.length).map((raw,index) => {
        const v = trimCell(raw); requireRow(v === "" || /^[0-9]{1,6}$/.test(v), line, "поле " + header[index+1] + " должно быть целым неотрицательным числом или пустым");
        return v === "" ? null : Number(v);
      }), scores = [];
      for (let i = 0; i < values.length; i += 2) {
        const a = values[i], b = values[i + 1], stage = ["вход","итог","повтор"][i/2];
        if (a === null && b === null) { scores.push(null); continue; }
        requireRow(a !== null && b !== null, line, "частично заполнена пара полей (" + stage + ")");
        requireRow(b > 0, line, "знаменатель или время должно быть положительным (" + stage + ")");
        requireRow(a <= (track === "2" ? b : 1), line, "результат превышает допустимое значение (" + stage + ")");
        if (track === "5") {
          requireRow(b <= 90, line, "время превышает 90 секунд (" + stage + ")");
          requireRow(a === 1 || b === 90, line, "при неуспехе укажите 90 секунд (" + stage + ")");
        }
        scores.push(track === "2" ? 100 * a / b : 100 * a);
      }
      const hasPre = scores[0] !== null, hasPost = scores[1] !== null;
      if (hasPre) preCount++;
      if (hasPost) postCount++;
      if (hasPre && !hasPost) preOnly++;
      if (hasPost && !hasPre) postOnly++;
      if (!hasPre && !hasPost) neither++;
      if (hasPre) { preValues.push(scores[0]); if (!hasPost) preOnlyValues.push(scores[0]); }
      if (hasPost) { postValues.push(scores[1]); if (!hasPre) postOnlyValues.push(scores[1]); }
      if (track === "2" && scores[2] !== null) repeats.push(scores[2]);
      if (track === "5") { if (values[0] === 1) preFound++; if (values[2] === 1) postFound++; }
      if (!hasPre || !hasPost) continue;
      pairs.push(scores.slice(0, 2));
      const relation = track === "2" ? values[2] * values[1] - values[0] * values[3] : values[2] - values[0];
      if (relation > 0) improved++; else if (relation === 0) unchanged++; else worsened++;
      if (track === "2") {
        if (values[1] !== values[3]) unequalTotals++;
        if (scores[2] !== null) pairedRepeat++;
      } else if (scores[0] === 100 && scores[1] === 100) times.push(values[1] - values[3]);
    }
    if (kind === "REAL" && !seen.size) fail("Пустой шаблон нельзя представить как реальную апробацию");
    const out = {
      schema: "pp-pilot-aggregate-2", nomination: track, record_kind: kind, provenance_verified: false,
      report_scope: "LOCAL_DESCRIPTIVE_AGGREGATES", external_approval_required: true,
      small_sample_warning: pairs.length < 5,
      enrolled: seen.size, paired: pairs.length, incomplete: seen.size - pairs.length,
      pre_observed: preCount, post_observed: postCount,
      pre_only: preOnly, post_only: postOnly, neither: neither,
      pre_pct: mean(pairs.map(p => p[0])), post_pct: mean(pairs.map(p => p[1])),
      delta_pp: mean(pairs.map(p => p[1] - p[0])), improved, unchanged, worsened
    };
    if (track === "2") Object.assign(out, {
      repeated: repeats.length, repeat_pct: mean(repeats), paired_repeated: pairedRepeat, unequal_pair_totals: unequalTotals
    });
    else Object.assign(out, {
      pre_found_all: preFound, post_found_all: postFound,
      pre_not_found_all: preCount - preFound, post_not_found_all: postCount - postFound,
      both_found: times.length, median_seconds_saved: median(times)
    });
    out.coverage = Object.freeze({
      pre_observed_pct_of_rows: seen.size ? round2(100 * preCount / seen.size) : null,
      post_observed_pct_of_rows: seen.size ? round2(100 * postCount / seen.size) : null,
      paired_pct_of_rows: seen.size ? round2(100 * pairs.length / seen.size) : null,
      all_pre_pct: mean(preValues), all_post_pct: mean(postValues),
      pre_only_pct: mean(preOnlyValues), post_only_pct: mean(postOnlyValues)
    });
    const measured = preCount || postCount || (track === "2" && repeats.length);
    out.data_state = !seen.size ? "NO_RECORDS" : !measured ? "NO_MEASUREMENTS" : pairs.length ? "PAIRED_AVAILABLE" : "NO_COMPLETE_PAIRS";
    const counts = ["enrolled", "pre_observed", "post_observed", "paired", "incomplete", "pre_only", "post_only", "neither", "improved", "unchanged", "worsened"].concat(track === "2" ?
      ["repeated", "paired_repeated", "unequal_pair_totals"] : ["pre_found_all", "post_found_all", "pre_not_found_all", "post_not_found_all", "both_found"]);
    out.small_cell_fields = Object.freeze(counts.filter(field => out[field] > 0 && out[field] < 5).sort());
    out.small_sample_warning = out.small_sample_warning || out.small_cell_fields.length > 0;
    return Object.freeze(out);
  }

  // A declaration records only what a coordinator states, never acceptance.
  // These seven requirements mirror the prepared pilot protocol, not a claim
  // that an organizer has adopted it.
  const readinessItems = Object.freeze([
    ["medical_review", "Письменное медицинское заключение по отобранным заданиям"],
    ["legal_review", "Письменное юридическое заключение по содержанию и обработке данных"],
    ["institution_decision", "Решение уполномоченного подразделения и порядок участия"],
    ["privacy_and_consent", "Утверждённое основание обработки, информационный лист и согласие при необходимости"],
    ["version_freeze", "Фиксация версии, хешей контента и форм до сбора"],
    ["independent_methodist", "Независимый методист, критерии и эквивалентность форм A/B"],
    ["safe_storage", "Согласованный порядок доступа, хранения и удаления рабочих файлов"]
  ].map(item => Object.freeze(item)));
  const statuses = Object.freeze(["NOT_PROVIDED", "DECLARED_AVAILABLE"]);
  const coverageFields = Object.freeze(["pre_observed_pct_of_rows","post_observed_pct_of_rows","paired_pct_of_rows","all_pre_pct","all_post_pct","pre_only_pct","post_only_pct"]);
  function declaredCount(raw) {
    if (typeof raw !== "string") fail("Числа должны быть введены вручную как целые значения.");
    if (raw.length > 64) fail("Введите целые числа от 0 до 10000 или оставьте поля пустыми.");
    const value = trimCell(raw);
    if (!value) return null;
    if (!/^[0-9]{1,5}$/.test(value) || Number(value) > maxRows) fail("Введите целые числа от 0 до 10000 или оставьте поля пустыми.");
    return Number(value);
  }
  function prepareDraft(data, invitedRaw, startedRaw, selections) {
    if (!data || !Object.prototype.hasOwnProperty.call(fields, data.nomination) || !kinds.includes(data.record_kind) ||
        !Number.isInteger(data.enrolled) || data.enrolled < 0 || data.enrolled > maxRows ||
        !Number.isInteger(data.paired) || data.paired < 0 || data.paired > data.enrolled) fail("Нет проверенной локальным калькулятором сводки.");
    const invited = declaredCount(invitedRaw), started = declaredCount(startedRaw);
    if (invited !== null && invited < data.enrolled) fail("Приглашённых не может быть меньше числа строк наблюдений.");
    if (started !== null && started < data.enrolled) fail("Начавших не может быть меньше числа строк наблюдений.");
    if (invited !== null && started !== null && started > invited) fail("Начавших не может быть больше приглашённых.");
    const ids = readinessItems.map(item => item[0]);
    if (!selections || typeof selections !== "object" || Object.keys(selections).length !== ids.length ||
        ids.some(id => !Object.prototype.hasOwnProperty.call(selections,id) || !statuses.includes(selections[id]))) fail("Недопустимое состояние деклараций.");
    const declarations = ids.map(id => ({id, status: selections[id], independently_verified: false}));
    const declared = declarations.filter(item => item.status === "DECLARED_AVAILABLE").length;
    // Rebuild aggregate with only the calculator's known schema. No arbitrary
    // extra keys, free-form statements, codes, record arrays or file metadata.
    const numeric = ["enrolled","paired","incomplete","pre_observed","post_observed","pre_only","post_only","neither","pre_pct","post_pct","delta_pp","improved","unchanged","worsened"].concat(data.nomination === "2" ?
      ["repeated","repeat_pct","paired_repeated","unequal_pair_totals"] :
      ["pre_found_all","post_found_all","pre_not_found_all","post_not_found_all","both_found","median_seconds_saved"]);
    const aggregate = {
      nomination: data.nomination, record_kind: data.record_kind, provenance_verified: false,
      report_scope: "LOCAL_DESCRIPTIVE_AGGREGATES", external_approval_required: true
    };
    for (const name of numeric) {
      const value = data[name];
      if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) fail("Неверное числовое поле сводки.");
      aggregate[name] = value;
    }
    if (!["NO_RECORDS","NO_MEASUREMENTS","NO_COMPLETE_PAIRS","PAIRED_AVAILABLE"].includes(data.data_state)) fail("Неверное состояние наблюдений.");
    aggregate.data_state = data.data_state;
    aggregate.small_cell_fields = Array.isArray(data.small_cell_fields) ? data.small_cell_fields.filter(name => numeric.includes(name) && Number.isInteger(data[name]) && data[name] > 0 && data[name] < 5) : [];
    aggregate.small_sample_warning = data.paired < 5 || aggregate.small_cell_fields.length > 0;
    if (data.schema !== undefined) {
      if (data.schema !== "pp-pilot-aggregate-2" || !sameKeys(data.coverage,coverageFields)) fail("Неверная версия охвата наблюдений.");
      aggregate.schema = data.schema;
      aggregate.coverage = Object.fromEntries(coverageFields.map(name=>[name,data.coverage[name]]));
    }
    verifyAggregate(aggregate,false);
    const coordinatorCounts = {
      source: "COORDINATOR_DECLARATION_UNVERIFIED",
      invited, started, rows_in_csv: data.enrolled, complete_pairs: data.paired,
      started_without_csv_rows: started === null ? null : started - data.enrolled
    };
    const declarationSmallCells = ["invited","started","started_without_csv_rows"].filter(name => coordinatorCounts[name] !== null && coordinatorCounts[name] > 0 && coordinatorCounts[name] < 5);
    return Object.freeze({
      schema: "pp-pilot-local-draft-1", report_scope: "LOCAL_DRAFT_NOT_SUBMISSION_EVIDENCE",
      nomination: data.nomination, record_kind: data.record_kind,
      provenance_verified: false, external_approval_required: true, submission_ready: false, disclosure_review_required: true,
      declaration_state: declared === 0 ? "NO_DECLARATIONS" : declared === ids.length ? "ALL_DECLARED_UNVERIFIED" : "SOME_DECLARED_UNVERIFIED",
      coordinator_counts: coordinatorCounts, declaration_small_cells: declarationSmallCells,
      declaration_count: declared, declarations, aggregate
    });
  }
  const maxReportBytes = 128 * 1024;
  // JSON.parse alone accepts duplicate object keys (last value wins). Scan JSON
  // syntax and reject duplicate decoded key names before parsing, with hard
  // complexity limits. Never return untrusted text in a diagnostic.
  function strictJson(source) {
    if (typeof source !== "string" || new TextEncoder().encode(source).length > maxReportBytes) fail("JSON превышает 128 КиБ.");
    if (source[0] === "\ufeff") source = source.slice(1);
    let i = 0, tokens = 0;
    const bad = () => fail("Некорректный JSON.");
    const space = () => { while (i < source.length && /[ \t\r\n]/.test(source[i])) i++; };
    function string() {
      if (source[i++] !== '"') bad();
      const start = i - 1;
      while (i < source.length) {
        const ch = source[i++];
        if (ch === "\\") { if (i >= source.length) bad(); i++; continue; }
        if (ch === '"') {
          try { return JSON.parse(source.slice(start, i)); } catch (_) { bad(); }
        }
        if (ch.charCodeAt(0) < 32) bad();
      }
      bad();
    }
    function value(depth) {
      if (depth > 16 || ++tokens > 10000) fail("Слишком сложная структура JSON.");
      space();
      if (source[i] === "{") {
        i++; space(); const keys = new Set();
        if (source[i] === "}") { i++; return; }
        while (true) {
          space(); const key = string();
          if (keys.has(key)) fail("JSON содержит повторяющийся ключ.");
          keys.add(key); space(); if (source[i++] !== ":") bad();
          value(depth+1); space();
          if (source[i] === "}") { i++; return; }
          if (source[i++] !== ",") bad();
        }
      }
      if (source[i] === "[") {
        i++; space(); if (source[i] === "]") {i++; return;}
        while (true) { value(depth+1); space(); if (source[i] === "]") { i++; return; } if (source[i++] !== ",") bad(); }
      }
      if (source[i] === '"') { string(); return; }
      const atom = /^(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[Ee][+-]?[0-9]+)?)/.exec(source.slice(i));
      if (!atom) bad(); i += atom[0].length;
    }
    value(0); space(); if (i !== source.length) bad();
    try { return JSON.parse(source); } catch (_) { bad(); }
  }
  const sameKeys = (obj, keys) => obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(obj, k));
  function canonical(value) {
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (value && typeof value === "object") return "{" + Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",") + "}";
    return JSON.stringify(value);
  }
  function verifyAggregate(data, allowLegacy) {
    const bad = () => fail("Структура агрегатов не соответствует схеме.");
    const inconsistent = () => fail("Показатели агрегатов не согласованы.");
    const baseFields = ["nomination","record_kind","provenance_verified","report_scope","external_approval_required","small_sample_warning","small_cell_fields","enrolled","paired","incomplete","pre_observed","post_observed","pre_only","post_only","neither","pre_pct","post_pct","delta_pp","improved","unchanged","worsened","data_state"];
    const track = data && data.nomination, extra = track === "2" ? ["repeated","repeat_pct","paired_repeated","unequal_pair_totals"] : ["pre_found_all","post_found_all","pre_not_found_all","post_not_found_all","both_found","median_seconds_saved"];
    // Public .8 exported the exact same numerical fields but had only a
    // total-pair small-sample flag. Accept this known legacy shape only for
    // standalone aggregates, never for modern draft envelopes. Recompute
    // subgroup warnings; the shape does not prove which release wrote it.
    const legacy = Boolean(allowLegacy && sameKeys(data,baseFields.filter(k=>k!=="small_cell_fields").concat(extra)));
    const coverageShape = Boolean(data && data.schema==="pp-pilot-aggregate-2");
    const expectedKeys = baseFields.concat(extra, coverageShape?["schema","coverage"]:[]);
    if (!["2","5"].includes(track) || (!legacy && !sameKeys(data,expectedKeys)) ||
        !kinds.includes(data.record_kind) || data.provenance_verified !== false || data.external_approval_required !== true ||
        data.report_scope !== "LOCAL_DESCRIPTIVE_AGGREGATES" || typeof data.small_sample_warning !== "boolean" ||
        (!legacy && !Array.isArray(data.small_cell_fields))) bad();
    const counts = ["enrolled","paired","incomplete","pre_observed","post_observed","pre_only","post_only","neither","improved","unchanged","worsened"].concat(track === "2" ?
      ["repeated","paired_repeated","unequal_pair_totals"] : ["pre_found_all","post_found_all","pre_not_found_all","post_not_found_all","both_found"]);
    if (counts.some(k => !Number.isInteger(data[k]) || data[k] < 0 || data[k] > maxRows)) bad();
    const small = counts.filter(k=>data[k]>0&&data[k]<5).sort();
    if (legacy ? data.small_sample_warning!==(data.paired < 5) :
        (canonical(data.small_cell_fields)!==canonical(small) || data.small_sample_warning!==(data.paired < 5 || small.length>0))) inconsistent();
    if (data.record_kind==="REAL" && !data.enrolled) inconsistent();
    const d=data, n=d.paired;
    if (d.paired+d.pre_only+d.post_only+d.neither!==d.enrolled || d.incomplete!==d.enrolled-n ||
        d.pre_observed!==n+d.pre_only || d.post_observed!==n+d.post_only || d.improved+d.unchanged+d.worsened!==n) inconsistent();
    function metric(v,min,max,denom) {
      if (!denom) { if (v!==null) inconsistent(); return; }
      if (typeof v!=="number" || !Number.isFinite(v) || v<min || v>max || Math.abs(round2(v)-v)>1e-8) bad();
    }
    metric(d.pre_pct,0,100,n); metric(d.post_pct,0,100,n); metric(d.delta_pp,-100,100,n);
    if (n && (Math.abs(d.post_pct-d.pre_pct-d.delta_pp)>.0200001 ||
        (!d.improved&&d.delta_pp>0) || (!d.worsened&&d.delta_pp<0) || (d.unchanged===n&&d.delta_pp!==0))) inconsistent();
    if (track === "2") {
      if (d.repeated>d.enrolled || d.paired_repeated>Math.min(d.repeated,n) ||
          d.paired_repeated<Math.max(0,d.repeated+n-d.enrolled) || d.unequal_pair_totals>n) inconsistent();
      metric(d.repeat_pct,0,100,d.repeated);
    } else {
      if (d.pre_found_all+d.pre_not_found_all!==d.pre_observed || d.post_found_all+d.post_not_found_all!==d.post_observed ||
          d.both_found>d.unchanged) inconsistent();
      const pairedPre=d.both_found+d.worsened,pairedPost=d.both_found+d.improved;
      if (pairedPre>d.pre_found_all || d.pre_found_all-pairedPre>d.pre_only ||
          pairedPost>d.post_found_all || d.post_found_all-pairedPost>d.post_only ||
          pairedPre>n || pairedPost>n) inconsistent();
      if (n && (d.pre_pct!==round2(pairedPre/n*100) || d.post_pct!==round2(pairedPost/n*100) ||
                d.delta_pp!==round2((pairedPost-pairedPre)/n*100))) inconsistent();
      metric(d.median_seconds_saved,-89,89,d.both_found);
      if (d.both_found && (Math.abs(d.median_seconds_saved*2-Math.round(d.median_seconds_saved*2))>1e-8 ||
          d.both_found%2===1 && !Number.isInteger(d.median_seconds_saved))) inconsistent();
    }
    if (coverageShape) {
      const c=d.coverage;
      if (!sameKeys(c,coverageFields)) bad();
      metric(c.pre_observed_pct_of_rows,0,100,d.enrolled); metric(c.post_observed_pct_of_rows,0,100,d.enrolled);
      metric(c.paired_pct_of_rows,0,100,d.enrolled);
      if (d.enrolled && (c.pre_observed_pct_of_rows!==round2(100*d.pre_observed/d.enrolled) ||
          c.post_observed_pct_of_rows!==round2(100*d.post_observed/d.enrolled) ||
          c.paired_pct_of_rows!==round2(100*n/d.enrolled))) inconsistent();
      metric(c.all_pre_pct,0,100,d.pre_observed); metric(c.all_post_pct,0,100,d.post_observed);
      metric(c.pre_only_pct,0,100,d.pre_only); metric(c.post_only_pct,0,100,d.post_only);
      if (track==="5") {
        const pairedPre=d.both_found+d.worsened, pairedPost=d.both_found+d.improved;
        if (d.pre_observed&&c.all_pre_pct!==round2(100*d.pre_found_all/d.pre_observed) ||
            d.post_observed&&c.all_post_pct!==round2(100*d.post_found_all/d.post_observed) ||
            d.pre_only&&c.pre_only_pct!==round2(100*(d.pre_found_all-pairedPre)/d.pre_only) ||
            d.post_only&&c.post_only_pct!==round2(100*(d.post_found_all-pairedPost)/d.post_only)) inconsistent();
      } else {
        // Reconstructed mixture uses already rounded displayed means. At most
        // 0.01 pp is lost by rounding constituent and overall means separately.
        function mixture(all,matched,only,unpaired) {
          if (!n&&!unpaired) return;
          if (!n) { if(all!==only) inconsistent(); return; }
          if (!unpaired) { if(all!==matched) inconsistent(); return; }
          if (Math.abs(all-(matched*n+only*unpaired)/(n+unpaired))>.0100001) inconsistent();
        }
        mixture(c.all_pre_pct,d.pre_pct,c.pre_only_pct,d.pre_only);
        mixture(c.all_post_pct,d.post_pct,c.post_only_pct,d.post_only);
      }
    }
    const measured=d.pre_observed||d.post_observed||(track==="2"&&d.repeated);
    const state=!d.enrolled?"NO_RECORDS":!measured?"NO_MEASUREMENTS":n?"PAIRED_AVAILABLE":"NO_COMPLETE_PAIRS";
    if (d.data_state!==state) inconsistent();
    return {data:d, legacy, coverageShape, smallCellReviewRequired:(d.paired<5||small.length>0)};
  }
  function verifyReportJson(source) {
    const document = strictJson(source);
    let verified, aggregate, kind;
    if (document && document.schema === "pp-pilot-local-draft-1") {
      kind="DRAFT";
      verified=verifyAggregate(document.aggregate,false);
      aggregate=verified.data;
      const counts=document.coordinator_counts;
      if (!counts || !Array.isArray(document.declarations)) fail("Структура черновика не соответствует схеме.");
      const countText = n => n===null?"":Number.isInteger(n)&&n>=0&&n<=maxRows?String(n):fail("Некорректные заявленные числа.");
      const selections=Object.create(null);
      for (const item of document.declarations) {
        if (!item || typeof item.id!=="string" || Object.prototype.hasOwnProperty.call(selections,item.id)) fail("Некорректные декларации.");
        selections[item.id]=item.status;
      }
      const expected=prepareDraft(aggregate,countText(counts.invited),countText(counts.started),selections);
      if (canonical(document)!==canonical(expected)) fail("Черновик не согласован или содержит неподдерживаемые поля.");
    } else { kind="AGGREGATE"; verified=verifyAggregate(document,true); aggregate=verified.data; }
    return Object.freeze({
      schema:"pp-pilot-json-structure-check-1", report_kind:kind, nomination:aggregate.nomination, record_kind:aggregate.record_kind,
      schema_variant:kind==="DRAFT"?"DRAFT_1":verified.legacy?"AGGREGATE_LEGACY_8_SHAPE":verified.coverageShape?"AGGREGATE_COVERAGE_2":"AGGREGATE_SMALL_CELLS_1",
      aggregate_schema_variant:verified.legacy?"AGGREGATE_LEGACY_8_SHAPE":verified.coverageShape?"AGGREGATE_COVERAGE_2":"AGGREGATE_SMALL_CELLS_1",
      small_cell_review_required:verified.smallCellReviewRequired,
      legacy_small_cell_warning_recomputed:verified.legacy,
      structural_consistency:true, provenance_verified:false, submission_ready:false, external_approval_required:true,
      scope:"LOCAL_SCHEMA_AND_ARITHMETIC_ONLY"
    });
  }
  // This is a distinct, deliberately lossy review artifact. It never
  // includes a count, mean, date, identifier or exact metric. Thresholds
  // only suppress output, and do not establish anonymity or permission.
  function preparePublicReview(data) {
    const d = verifyAggregate(data,false).data, n=d.paired, total=d.enrolled;
    const small = v => v > 0 && v < 5;
    const partitionRisk = (base,values) => values.some(v => small(v) || small(base-v));
    let suppress = n < 10 || d.small_cell_fields.length > 0 ||
      partitionRisk(total,[n,d.incomplete,d.pre_observed,d.post_observed,d.pre_only,d.post_only,d.neither]) ||
      partitionRisk(n,[d.improved,d.unchanged,d.worsened]);
    if (d.nomination==="2") {
      suppress ||= partitionRisk(total,[d.repeated]) ||
        partitionRisk(n,[d.paired_repeated,d.unequal_pair_totals]) ||
        partitionRisk(d.repeated,[d.paired_repeated]) ||
        partitionRisk(d.incomplete,[d.repeated-d.paired_repeated]);
    } else {
      const pairedPre=d.both_found+d.worsened, pairedPost=d.both_found+d.improved;
      suppress ||= partitionRisk(n,[d.both_found,pairedPre,pairedPost]) ||
        partitionRisk(d.unchanged,[d.both_found]) ||
        partitionRisk(d.pre_observed,[d.pre_found_all]) ||
        partitionRisk(d.post_observed,[d.post_found_all]) ||
        partitionRisk(d.pre_only,[d.pre_found_all-pairedPre]) ||
        partitionRisk(d.post_only,[d.post_found_all-pairedPost]);
    }
    return Object.freeze({
      schema:"pp-pilot-public-review-1", scope:"REDACTED_DRAFT_FOR_MANUAL_DISCLOSURE_REVIEW",
      nomination:d.nomination, record_kind:d.record_kind, provenance_verified:false,
      submission_ready:false, anonymity_verified:false, distribution_approved:false,
      manual_disclosure_review_required:true, repeated_release_risk:true,
      sample_band:suppress?null:n<50?"10–49":n<200?"50–199":"200+"
    });
  }
  function template(track, excel = false) {
    if (!Object.prototype.hasOwnProperty.call(fields,track)) fail("Ожидается номер 2 или 5");
    return excel ? "\ufeffsep=;\r\n"+fields[track].concat("record_kind").join(";")+"\r\n" : fields[track].concat("record_kind").join(",")+"\n";
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Object.freeze({report, prepareDraft, preparePublicReview, verifyReportJson, readinessItems, maxBytes, maxRows, maxReportBytes, template});
    return;
  }
  const doc = root.document;
  if (!doc) return;
  const $ = id => doc.getElementById(id);
  const file = $("file"), track = $("track"), kind = $("kind"), result = $("result"), status = $("status");
  let aggregate = null, draft = null, generation = 0;
  const names = { "2": "№ 2 — Практикум решений", "5": "№ 5 — Справочник курсанта" };
  const states = { NO_RECORDS: "Строк наблюдений нет", NO_MEASUREMENTS: "Есть строки, но нет измерений", NO_COMPLETE_PAIRS: "Измерения есть, полных пар нет", PAIRED_AVAILABLE: "Есть полные пары до/после" };
  const formatted = (value, unit = "") => value == null ? "Нет данных" : String(value).replace(".", ",") + unit;
  const readiness = $("readiness"), draftControls = $("draft-checks");
  readinessItems.forEach(([id, title]) => {
    const label = doc.createElement("label"), select = doc.createElement("select");
    select.id = "declaration-" + id; label.htmlFor = select.id; label.textContent = title;
    for (const [value, text] of [["NOT_PROVIDED", "Не заявлено"], ["DECLARED_AVAILABLE", "Заявлено наличие · не проверено"]]) {
      const opt = doc.createElement("option"); opt.value = value; opt.textContent = text; select.append(opt);
    }
    label.append(select); draftControls.append(label);
  });
  function resetDraft() {
    draft = null; readiness.hidden = true; $("save-draft").disabled = true;
    $("invited").value = ""; $("started").value = "";
    readinessItems.forEach(([id]) => { $("declaration-" + id).value = "NOT_PROVIDED"; });
    $("draft-flow-rows").replaceChildren(); $("draft-declaration-rows").replaceChildren();
    $("draft-status").textContent = ""; $("draft-preview").hidden = true;
  }
  function clear(message) {
    generation++;
    aggregate = null; file.value = ""; result.hidden = true; $("save").disabled = true; $("save-public-review").disabled = true; $("print").disabled = true;
    $("rows").replaceChildren(); $("warnings").replaceChildren(); $("mark").textContent = "";
    resetDraft();
    status.textContent = message || "Нет данных. Выберите параметры и CSV.";
  }
  function addRow(label, value, denominator = "") {
    const row = doc.createElement("tr"), th = doc.createElement("th"), td = doc.createElement("td"), base = doc.createElement("td");
    th.scope = "row"; th.textContent = label; td.textContent = value; base.textContent = denominator;
    row.append(th, td, base); $("rows").append(row);
  }
  function warning(message) {
    const item = doc.createElement("li"); item.textContent = message; $("warnings").append(item);
  }
  function render(data) {
    aggregate = data;
    $("mark").textContent = names[data.nomination] + " · " + (data.record_kind === "REAL" ? "REAL: происхождение заявлено импортирующим лицом, НЕ подтверждено" : "SYNTHETIC: НЕ результаты реальной апробации");
    $("state").textContent = states[data.data_state];
    const enrolled = data.enrolled, paired = data.paired;
    addRow("Строк наблюдений", enrolled);
    addRow("Измерено до", data.pre_observed, String(enrolled));
    addRow("Измерено после", data.post_observed, String(enrolled));
    addRow("Полные пары", paired, String(enrolled));
    addRow("Неполные пары", data.incomplete, String(enrolled));
    addRow("Только до / только после / нет обоих", data.pre_only + " / " + data.post_only + " / " + data.neither, String(enrolled));
    addRow("Средняя доля результата до", formatted(data.pre_pct, "%"), String(paired));
    addRow("Средняя доля результата после", formatted(data.post_pct, "%"), String(paired));
    addRow("Среднее изменение", formatted(data.delta_pp, " п.п."), String(paired));
    addRow("Рост / без изменения / снижение", paired ? data.improved + " / " + data.unchanged + " / " + data.worsened : "Нет данных", String(paired));
    const c=data.coverage;
    addRow("Охват до / после / полные пары", [c.pre_observed_pct_of_rows,c.post_observed_pct_of_rows,c.paired_pct_of_rows].map(v=>formatted(v,"%")).join(" / "),String(enrolled));
    addRow("Все доступные измерения до / после (не пары)", formatted(c.all_pre_pct,"%")+" / "+formatted(c.all_post_pct,"%"), data.pre_observed+" / "+data.post_observed);
    addRow("Только до / только после (вне пар)", formatted(c.pre_only_pct,"%")+" / "+formatted(c.post_only_pct,"%"), data.pre_only+" / "+data.post_only);
    warning("Охват и средние неполных наблюдений помогают оценить пропуски. Не вычитайте средние всех доступных результатов до и после: знаменатели могут различаться.");
    if (data.nomination === "2") {
      addRow("Отложенный контроль (все повторы)", data.repeated, String(enrolled));
      addRow("Среднее отложенного результата", formatted(data.repeat_pct, "%"), String(data.repeated));
      addRow("Полные пары с повтором", data.paired_repeated, String(paired));
      addRow("Пары с разным числом решений", data.unequal_pair_totals, String(paired));
      if (data.unequal_pair_totals) warning("В части пар различаются числа оцениваемых решений. Нормировка процентов не подтверждает эквивалентность форм.");
    } else {
      addRow("Успешно / неуспешно до (все измеренные)", data.pre_observed ? data.pre_found_all + " / " + data.pre_not_found_all : "Нет данных", String(data.pre_observed));
      addRow("Успешно / неуспешно после (все измеренные)", data.post_observed ? data.post_found_all + " / " + data.post_not_found_all : "Нет данных", String(data.post_observed));
      addRow("Успешно выполнены обе формы", data.both_found, String(paired));
      addRow("Медиана экономии времени", formatted(data.median_seconds_saved, " с"), String(data.both_found));
      warning("Неуспех фиксируется как 90 секунд. По одной успешной попытке экономия времени не вычисляется. Причины неуспеха и технические отклонения фиксируются отдельно.");
    }
    if (data.paired < 5) warning("Меньше пяти полных пар: сравнительная сводка ограничена; не передавайте без независимой оценки раскрытия.");
    if (data.small_cell_fields.length) warning("Есть наблюдаемые подгруппы меньше пяти человек, включая отдельные знаменатели: даже агрегаты могут позволить узнавание. Не передавайте без оценки раскрытия.");
    warning("Вывод описательный. Различие до/после не доказывает эффект платформы и не является медицинской аттестацией.");
    warning("Подлинность наблюдений, допуск к пилоту, протокол, формы A/B и внешнее разрешение должны подтверждаться отдельно.");
    result.hidden = false; $("save").disabled = false; $("save-public-review").disabled = false; readiness.hidden = false;
    updateDraft();
    status.textContent = "Расчёт завершён. Исходные строки и имя файла не сохраняются и не входят в выгрузку.";
  }
  function draftRow(host, label, value) {
    const row = doc.createElement("tr"), th = doc.createElement("th"), td = doc.createElement("td");
    th.scope = "row"; th.textContent = label; td.textContent = value; row.append(th, td); host.append(row);
  }
  function updateDraft() {
    draft = null; $("save-draft").disabled = true; $("print").disabled = true;
    $("draft-preview").hidden = true;
    $("draft-flow-rows").replaceChildren(); $("draft-declaration-rows").replaceChildren();
    if (!aggregate) return;
    const choices = Object.fromEntries(readinessItems.map(([id]) => [id, $("declaration-" + id).value]));
    try {
      draft = prepareDraft(aggregate, $("invited").value, $("started").value, choices);
      const counts = draft.coordinator_counts, rows = $("draft-flow-rows");
      draftRow(rows, "Приглашено · заявлено", formatted(counts.invited));
      draftRow(rows, "Начало участие · заявлено", formatted(counts.started));
      draftRow(rows, "Строк CSV · рассчитано", counts.rows_in_csv);
      draftRow(rows, "Полных пар · рассчитано", counts.complete_pairs);
      draftRow(rows, "Начавшие, для которых нет строки CSV · расчёт от декларации", formatted(counts.started_without_csv_rows));
      const decls = $("draft-declaration-rows");
      readinessItems.forEach(([id,label]) => draftRow(decls, label, choices[id] === "DECLARED_AVAILABLE" ? "Заявлено наличие · независимо не проверено" : "Не заявлено"));
      $("draft-status").textContent = "Заявлено наличие условий: " + draft.declaration_count + " из " + readinessItems.length + ". Подтверждений в калькуляторе нет. Допуск и готовность к подаче не установлены." + (draft.declaration_small_cells.length ? " Есть малые заявленные подгруппы: требуется оценка раскрытия перед передачей." : "");
      $("draft-preview").hidden = false; $("save-draft").disabled = false; $("print").disabled = false;
    } catch (error) {
      $("draft-status").textContent = error.message + " Черновик отчёта не сформирован; сводка CSV доступна отдельно.";
    }
  }
  function download(text, filename, mime) {
    const url = URL.createObjectURL(new Blob([text], {type: mime}));
    const link = doc.createElement("a"); link.href = url; link.download = filename;
    doc.body.append(link); link.click(); link.remove(); root.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  track.addEventListener("change", () => clear("Номинация изменена. Выберите файл заново."));
  kind.addEventListener("change", () => clear("Маркировка изменена. Выберите файл заново."));
  $("clear").addEventListener("click", () => clear());
  $("template").addEventListener("click", () => download(template(track.value), "pilot-" + track.value + "-empty.csv", "text/csv;charset=utf-8"));
  $("template-excel").addEventListener("click", () => download(template(track.value,true), "pilot-" + track.value + "-empty-excel.csv", "text/csv;charset=utf-8"));
  $("save").addEventListener("click", () => {
    if (aggregate) download(JSON.stringify(aggregate, null, 2) + "\n", "pilot-" + aggregate.nomination + "-aggregate-local.json", "application/json;charset=utf-8");
  });
  $("save-public-review").addEventListener("click", () => {
    if (aggregate) download(JSON.stringify(preparePublicReview(aggregate),null,2)+"\n", "pilot-"+aggregate.nomination+"-public-review-local.json", "application/json;charset=utf-8");
  });
  $("save-draft").addEventListener("click", () => {
    if (draft) download(JSON.stringify(draft, null, 2) + "\n", "pilot-" + draft.nomination + "-draft-local.json", "application/json;charset=utf-8");
  });
  $("invited").addEventListener("input", updateDraft);
  $("started").addEventListener("input", updateDraft);
  draftControls.addEventListener("change", updateDraft);
  $("print").addEventListener("click", () => { if (draft) root.print(); });
  const verificationFile=$("verify-file"), verificationStatus=$("verify-status");
  let verificationGeneration=0, verificationReceipt=null;
  function resetVerification(message) {
    verificationGeneration++; verificationReceipt=null; verificationFile.value="";
    $("verify-save").disabled=true; $("verify-digest").textContent="";
    verificationStatus.textContent=message||"Нет проверенного файла.";
  }
  $("verify-clear").addEventListener("click",()=>resetVerification());
  $("verify-save").addEventListener("click",()=>{
    if (verificationReceipt) download(JSON.stringify(verificationReceipt,null,2)+"\n","pilot-json-structure-check-local.json","application/json;charset=utf-8");
  });
  verificationFile.addEventListener("change",async()=>{
    const selected=verificationFile.files&&verificationFile.files[0];
    resetVerification(); if (!selected) return;
    const token=verificationGeneration;
    if (selected.size>maxReportBytes) {verificationStatus.textContent="JSON превышает 128 КиБ.";return;}
    verificationStatus.textContent="Локальная сверка структуры…";
    try {
      const bytes=await selected.arrayBuffer(); if(token!==verificationGeneration)return;
      const source=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
      const receipt=verifyReportJson(source);
      let digest=null;
      if(root.crypto&&root.crypto.subtle) {
        try {const hashed=await root.crypto.subtle.digest("SHA-256",bytes);digest=Array.from(new Uint8Array(hashed),x=>x.toString(16).padStart(2,"0")).join("");}catch(_){}
      }
      if(token!==verificationGeneration)return;
      verificationReceipt=Object.freeze(Object.assign({},receipt,{file_sha256:digest}));
      // Identity is taken only from the independently validated JSON receipt,
      // not the current CSV nomination or record selector. Reset clears it.
      const identity="Свойства загруженного JSON: " + names[receipt.nomination] + " · " +
        (receipt.record_kind === "REAL" ? "REAL: заявленные наблюдения, происхождение не подтверждено" : "SYNTHETIC: тестовые строки") + " · " +
        (receipt.report_kind === "DRAFT" ? "внутренний черновик отчёта" : "внутренние агрегаты") + ". ";
      verificationStatus.textContent=identity+"Структура и доступные арифметические связи согласованы. Это не проверка происхождения, подлинности, допуска или готовности к подаче." +
        (receipt.legacy_small_cell_warning_recomputed?" Распознана прежняя схема без отдельного поля малых подгрупп; предупреждение пересчитано. Происхождение из конкретного релиза не установлено.":"") +
        (receipt.small_cell_review_required?" Меньше пяти полных пар или наблюдаемые малые подгруппы: требуется оценка раскрытия.":"");
      $("verify-digest").textContent=digest?"SHA-256 загруженного файла: "+digest:"SHA-256 недоступен в этом окружении.";
      $("verify-save").disabled=false;
    } catch (error) {
      if(token!==verificationGeneration)return;
      const allowed=/^(JSON превышает|Некорректный JSON|JSON содержит повторяющийся ключ|Слишком сложная структура JSON|Структура агрегатов|Показатели агрегатов|Структура черновика|Некорректные заявленные числа|Некорректные декларации|Черновик не согласован|Приглашённых не может|Начавших не может|Недопустимое состояние)/;
      verificationStatus.textContent=allowed.test(error.message||"")?error.message:"Не удалось проверить JSON в UTF-8 или его схему.";
      $("verify-save").disabled=true;
    }
  });
  file.addEventListener("change", async () => {
    const selected = file.files && file.files[0], nomination = track.value, recordKind = kind.value;
    clear();
    if (!selected) return;
    const token = generation;
    if (selected.size > maxBytes) { status.textContent = "Файл превышает 1 МиБ. Отчёт не создан."; return; }
    status.textContent = "Локальная проверка файла…";
    try {
      const bytes = await selected.arrayBuffer();
      if (token !== generation) return;
      const source = new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(bytes);
      const data = report(nomination, source, recordKind);
      if (token === generation) render(data);
    } catch (error) {
      if (token === generation) {
        // Only application validation errors, never platform paths or supplied field values.
        const message = typeof error.message === "string" && /^(Файл превышает|CSV содержит|Слишком длинное поле CSV|Неверные столбцы|Проверьте строку \d+:|Строка \d+: record_kind|Не удалось прочитать CSV|Допустимо не более|Пустой шаблон)/.test(error.message) ? error.message : "Не удалось прочитать CSV в UTF-8";
        status.textContent = message + ". Отчёт не создан.";
      }
    }
  });
})(typeof window === "undefined" ? globalThis : window);
