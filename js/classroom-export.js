(function (root) {
  "use strict";
  function cell(value) {
    var text = value == null ? "" : String(value);
    text = text.replace(/\r\n?|\n/g, " ").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
    if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function buildCsv(headers, rows) {
    if (!Array.isArray(headers) || !headers.length || !Array.isArray(rows)) throw new TypeError("Для CSV нужны заголовки и строки.");
    var width = headers.length;
    var lines = [headers.map(cell).join(";")];
    rows.forEach(function (row) {
      if (!Array.isArray(row)) throw new TypeError("Строка CSV должна быть массивом.");
      var values = row.slice(0, width);
      while (values.length < width) values.push("");
      lines.push(values.map(cell).join(";"));
    });
    return "\uFEFF" + lines.join("\r\n") + "\r\n";
  }
  root.PP_CLASSROOM_EXPORT = { buildCsv: buildCsv };
})(typeof window !== "undefined" ? window : globalThis);
