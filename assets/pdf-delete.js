/* FileFeather — PDF 페이지 삭제 */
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
    zipName: 'filefeather-pdf-trimmed.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const src = await P.loadDoc(item.file);
      const total = src.getPageCount();
      const del = P.parsePages($('#pages').value, total);
      if (!del.length) throw new Error(t('pdftool.delete.need'));
      const delSet = {};
      del.forEach(function (i) { delSet[i] = 1; });
      const keep = src.getPageIndices().filter(function (i) { return !delSet[i]; });
      if (!keep.length) throw new Error(t('pdftool.delete.all'));
      const out = await PDFLib.PDFDocument.create();
      const copied = await out.copyPages(src, keep);
      copied.forEach(function (p) { out.addPage(p); });
      const blob = await P.saveBlob(out);
      const note = t('pdftool.delete.note', { del: del.length, keep: keep.length });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
