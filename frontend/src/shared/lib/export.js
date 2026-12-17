/**
 * Generic CSV download and printable-document helpers (FR-27).
 */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadCsv(filename, rows, columns) {
  const header = columns.join(',');
  const lines = (rows || []).map((r) =>
    columns
      .map((col) => `"${String(r[col] ?? '').replace(/"/g, '""')}"`)
      .join(',')
  );
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Opens a clean printable document in a new window with the given body HTML.
 * All dynamic values must be escaped with escapeHtml before passing in.
 */
export function printHtmlDocument(title, bodyHtml) {
  if (typeof window === 'undefined' || typeof window.open !== 'function') return false;
  const win = window.open('', '_blank', 'width=920,height=720');
  if (!win || !win.document) return false;
  win.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: #13231f; margin: 28px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p.sub { color: #5c6b66; font-size: 12px; margin: 0 0 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; background: #f1f5f2; border-bottom: 2px solid #cfdad4; padding: 8px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
  td { border-bottom: 1px solid #e3eae6; padding: 7px 10px; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  tfoot td { font-weight: 700; border-top: 2px solid #13231f; }
  .footer-note { margin-top: 16px; font-size: 11px; color: #5c6b66; white-space: pre-line; }
  @media print { body { margin: 12mm; } }
</style>
</head>
<body>
${bodyHtml}
<script>window.onload = function () { window.focus(); window.print(); };</script>
</body>
</html>`);
  win.document.close();
  return true;
}

/**
 * Builds and prints a simple table document.
 * @param {{ title: string, subtitle?: string, headers: string[], rows: Array<Array<string|number>>, footerLines?: string[], numericFrom?: number }} options
 */
export function printTableDocument({ title, subtitle = '', headers, rows, footerLines = [], numericFrom = 1 }) {
  const head = headers
    .map((h, i) => `<th class="${i >= numericFrom ? 'num' : ''}">${escapeHtml(h)}</th>`)
    .join('');
  const body = (rows || [])
    .map(
      (row) =>
        `<tr>${row
          .map((cell, i) => `<td class="${i >= numericFrom ? 'num' : ''}">${escapeHtml(cell)}</td>`)
          .join('')}</tr>`
    )
    .join('');
  const footer = footerLines.length
    ? `<div class="footer-note">${footerLines.map((l) => escapeHtml(l)).join('<br/>')}</div>`
    : '';
  const html = `<h1>${escapeHtml(title)}</h1><p class="sub">${escapeHtml(subtitle)}</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${footer}`;
  return printHtmlDocument(title, html);
}
