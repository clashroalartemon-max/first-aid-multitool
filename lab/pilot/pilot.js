/* Local contest pilot calculator. Only aggregate data leaves the imported CSV. */
(function (root) {
  "use strict";
  const fields = Object.freeze({
    "2": ["code", "pre_correct", "pre_total", "post_correct", "post_total", "repeat_correct", "repeat_total"],
    "5": ["code", "pre_found", "pre_seconds", "post_found", "post_seconds"]
  });
  const kinds = ["REAL", "SYNTHETIC"], maxBytes = 1024 * 1024, maxRows = 10000;
  const fail = message => { throw new Error(message); };
  const requireRow = (condition, line) => { if (!condition) fail("Проверьте строку " + line); };
  const round2 = value => (value < 0 ? -1 : 1) * Math.floor(Math.abs(value) * 100 + .5 + 1e-9) / 100 || 0;
  const mean = values => values.length ? round2(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
  const median = values => {
    if (!values.length) return null;
    const sorted = values.slice().sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };

  // RFC-style quoted fields, doubled quotes, CRLF and LF. No data values in errors.
  function* records(source) {
    let line = 1, start = 1, fields = [], value = "", quoted = false, closed = false, any = false;
    for (let i = 0; i < source.length; i++) {
      const c = source[i], newline = c === "\n" || c === "\r";
      if (quoted) {
        if (c === '"') {
          if (source[i + 1] === '"') { value += '"'; i++; }
          else { quoted = false; closed = true; }
        } else if (newline) {
          value += c;
          if (c === "\r" && source[i + 1] === "\n") { value += "\n"; i++; }
          line++;
        } else value += c;
        continue;
      }
      if (closed && c !== "," && !newline) fail("Не удалось прочитать CSV");
      if (c === "," || newline) {
        if (c === ",") {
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
        value += c; any = true;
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
    if (source.includes("\x00")) fail("CSV содержит недопустимый символ");
    const header = fields[track], expected = header.concat("record_kind"), stream = records(source);
    const first = stream.next();
    if (first.done || JSON.stringify(first.value.row) !== JSON.stringify(expected)) fail("Неверные столбцы; используйте шаблон с record_kind");
    const seen = new Set(), pairs = [], repeats = [], times = [];
    let preCount = 0, postCount = 0, preOnly = 0, postOnly = 0, neither = 0,
      improved = 0, unchanged = 0, worsened = 0, unequalTotals = 0,
      preFound = 0, postFound = 0, pairedRepeat = 0;
    for (const {line, row} of stream) {
      if (!row.length) continue;
      if (seen.size >= maxRows) fail("Допустимо не более 10000 строк наблюдений");
      requireRow(row.length === expected.length, line);
      if (row[row.length - 1] !== kind) fail("Строка " + line + ": record_kind не совпадает с выбранной маркировкой");
      const rawCode = row[0].trim();
      requireRow(/^[a-zA-Z0-9_-]{2,16}$/.test(rawCode), line);
      const code = rawCode.toUpperCase();
      requireRow(!seen.has(code), line);
      seen.add(code);
      const values = row.slice(1, header.length).map(raw => {
        const v = raw.trim(); requireRow(v === "" || /^[0-9]{1,6}$/.test(v), line);
        return v === "" ? null : Number(v);
      }), scores = [];
      for (let i = 0; i < values.length; i += 2) {
        const a = values[i], b = values[i + 1];
        if (a === null && b === null) { scores.push(null); continue; }
        requireRow(a !== null && b !== null && b > 0 && a <= (track === "2" ? b : 1), line);
        if (track === "5") requireRow(b <= 90 && (a === 1 || b === 90), line);
        scores.push(track === "2" ? 100 * a / b : 100 * a);
      }
      const hasPre = scores[0] !== null, hasPost = scores[1] !== null;
      if (hasPre) preCount++;
      if (hasPost) postCount++;
      if (hasPre && !hasPost) preOnly++;
      if (hasPost && !hasPre) postOnly++;
      if (!hasPre && !hasPost) neither++;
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
      nomination: track, record_kind: kind, provenance_verified: false,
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
  function declaredCount(raw) {
    if (typeof raw !== "string") fail("Числа должны быть введены вручную как целые значения.");
    const value = raw.trim();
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
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Object.freeze({report, prepareDraft, readinessItems, maxBytes, maxRows, template: track => fields[track].concat("record_kind").join(",") + "\n"});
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
    aggregate = null; file.value = ""; result.hidden = true; $("save").disabled = true; $("print").disabled = true;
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
    result.hidden = false; $("save").disabled = false; readiness.hidden = false;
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
  $("template").addEventListener("click", () => download(fields[track.value].concat("record_kind").join(",") + "\n", "pilot-" + track.value + "-empty.csv", "text/csv;charset=utf-8"));
  $("save").addEventListener("click", () => {
    if (aggregate) download(JSON.stringify(aggregate, null, 2) + "\n", "pilot-" + aggregate.nomination + "-aggregate-local.json", "application/json;charset=utf-8");
  });
  $("save-draft").addEventListener("click", () => {
    if (draft) download(JSON.stringify(draft, null, 2) + "\n", "pilot-" + draft.nomination + "-draft-local.json", "application/json;charset=utf-8");
  });
  $("invited").addEventListener("input", updateDraft);
  $("started").addEventListener("input", updateDraft);
  draftControls.addEventListener("change", updateDraft);
  $("print").addEventListener("click", () => { if (draft) root.print(); });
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
      const source = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
      const data = report(nomination, source, recordKind);
      if (token === generation) render(data);
    } catch (error) {
      if (token === generation) {
        // Only application validation errors, never platform paths or supplied field values.
        const message = typeof error.message === "string" && /^(Файл превышает|CSV содержит|Неверные столбцы|Проверьте строку \d+$|Строка \d+: record_kind|Не удалось прочитать CSV|Допустимо не более|Пустой шаблон)/.test(error.message) ? error.message : "Не удалось прочитать CSV в UTF-8";
        status.textContent = message + ". Отчёт не создан.";
      }
    }
  });
})(typeof window === "undefined" ? globalThis : window);
