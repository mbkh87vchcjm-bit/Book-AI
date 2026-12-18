(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MidadMarkdown = api;
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character];
    });
  }
  function splitTableRow(line) {
    var value = String(line || '').trim();
    if (value.charAt(0) === '|') value = value.slice(1);
    if (value.charAt(value.length - 1) === '|') value = value.slice(0, -1);
    var cells = [], current = '';
    for (var i = 0; i < value.length; i += 1) {
      var character = value.charAt(i);
      if (character === '\\' && value.charAt(i + 1) === '|') {
        current += '|'; i += 1;
      } else if (character === '|') {
        cells.push(current.trim()); current = '';
      } else current += character;
    }
    cells.push(current.trim());
    return cells;
  }
  function isTableSeparator(line) {
    var cells = splitTableRow(line);
    return cells.length > 1 && cells.every(function (cell) { return /^:?-{3,}:?$/.test(cell.trim()); });
  }
  function renderMessageText(text) {
    var lines = String(text == null ? '' : text).split(/\r?\n/), output = [];
    function renderPlainLine(line) {
      return escapeHtml(line).replace(/\*\*([^*\n]{1,200})\*\*/g, '<strong>$1</strong>');
    }
    for (var i = 0; i < lines.length; i += 1) {
      if (i + 1 < lines.length && lines[i].indexOf('|') >= 0 && isTableSeparator(lines[i + 1])) {
        var headers = splitTableRow(lines[i]), rows = [];
        i += 2;
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') >= 0) {
          rows.push(splitTableRow(lines[i])); i += 1;
        }
        i -= 1;
        output.push('<div class="table-container"><table><thead><tr>' +
          headers.map(function (cell) { return '<th>' + escapeHtml(cell) + '</th>'; }).join('') +
          '</tr></thead><tbody>' +
          rows.map(function (row) {
            return '<tr>' + headers.map(function (_, index) {
              return '<td>' + escapeHtml(row[index] || '') + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>');
      } else output.push(renderPlainLine(lines[i]));
    }
    return output.join('\n');
  }
  return {escapeHtml: escapeHtml, splitTableRow: splitTableRow, isTableSeparator: isTableSeparator,
    renderMessageText: renderMessageText};
}));
