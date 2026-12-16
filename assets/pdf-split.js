/* FileFeather — PDF 나누기 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  P.createQueue({
    drop: $('#drop'),
    input: $('#file-input'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    count: $('#sum-count'),
    unit: $('#sum-unit'),
    status: $('#queue-status'),
    progress: $('#progress'),
    runBtn: $('#run'),
    zipBtn: $('#zip-all'),
    resetBtn: $('#reset'),
    acceptPdf: true,
    acceptImages: false,
    sortable: true,
    zipName: 'filefeather-split.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const src = await P.loadDoc(item.file);
      const total = src.getPageCount();
      const raw = String($('#ranges').value || '').trim();
      let groups;
      if (raw) {
        groups = raw.split(',').map(function (s) { return P.parsePages(s, total); })
          .filter(function (g) { return g.length > 0; });
      } else {
        groups = src.getPageIndices().map(function (i) { return [i]; });
      }
      if (!groups.length) throw new Error(t('pdftool.split.badRange', { total: total }));
      const base = I.baseName(item.name);
      const results = [];
      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        const out = await PDFLib.PDFDocument.create();
        const copied = await out.copyPages(src, g);
        copied.forEach(function (p) { out.addPage(p); });
        const blob = await P.saveBlob(out);
        results.push({
          name: base + '-' + (g[0] + 1) + '-' + (g[g.length - 1] + 1) + '.pdf',
          blob: blob
        });
      }
      item.note = t('pdftool.split.note', { count: results.length, pages: total });
      return results;
    }
  });
})();
