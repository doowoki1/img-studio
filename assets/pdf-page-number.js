/* FileFeather — PDF 페이지 번호 */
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
    zipName: 'filefeather-pdf-numbered.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const doc = await P.loadDoc(item.file);
      const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      const total = doc.getPageCount();
      const fmt = $('#fmt').value;
      const pos = $('#pos').value;
      doc.getPages().forEach(function (p, i) {
        const sz = p.getSize();
        const width = sz.width, height = sz.height;
        const label = fmt === 'np' ? (i + 1) + ' / ' + total : fmt === 'p' ? '- ' + (i + 1) + ' -' : String(i + 1);
        const w = font.widthOfTextAtSize(label, 11);
        const x = pos.charAt(1) === 'c' ? (width - w) / 2 : width - w - 36;
        const y = pos.charAt(0) === 'b' ? 28 : height - 38;
        p.drawText(label, { x: x, y: y, size: 11, font: font, color: PDFLib.rgb(0.25, 0.3, 0.38) });
      });
      const blob = await P.saveBlob(doc);
      const note = t('pdftool.pagenum.note', { pages: total });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
