/* FileFeather — PDF 회전 */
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
    zipName: 'filefeather-pdf-rotated.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const angle = parseInt($('#angle').value, 10) || 90;
      const doc = await P.loadDoc(item.file);
      const pages = doc.getPages();
      pages.forEach(function (p) {
        const cur = p.getRotation().angle || 0;
        p.setRotation(PDFLib.degrees((cur + angle) % 360));
      });
      const blob = await P.saveBlob(doc);
      const note = t('pdftool.rotate.note', { pages: pages.length, angle: angle });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
