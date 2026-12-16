/* FileFeather — PDF 평면화 (각 페이지를 150~300dpi 이미지로 렌더링해 새 PDF로 저장) */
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
    zipName: 'filefeather-pdf-flattened.zip',
    process: async function (item, helpers) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const dpiSel = $('#dpi');
      const dpi = parseInt(dpiSel && dpiSel.value, 10) || 150;
      const scale = dpi / 72;
      const pdf = await P.openJs(item.file);
      const out = await PDFLib.PDFDocument.create();
      let pages = 0;
      try {
        const total = pdf.numPages;
        for (let i = 1; i <= total; i++) {
          if (helpers && helpers.setNote) helpers.setNote(item, t('pdftool.flatten.pageWork', { i: i, total: total, dpi: dpi }));
          const pg = await P.renderPage(pdf, i, scale);
          const jpg = await P.canvasBlob(pg.canvas, 'image/jpeg', 0.92);
          const img = await out.embedJpg(await jpg.arrayBuffer());
          const page = out.addPage([pg.wPt, pg.hPt]);
          page.drawImage(img, { x: 0, y: 0, width: pg.wPt, height: pg.hPt });
          pg.canvas.width = 0;
          pg.canvas.height = 0;
          pages++;
        }
      } finally {
        try { pdf.destroy(); } catch (e) { }
      }
      if (!pages) throw new Error(t('pdftool.error.noResult'));
      const blob = await P.saveBlob(out);

      /* 결과를 다시 열어 남은 글자 레이어(텍스트)가 0건인지 확인 */
      let checked = false;
      let chars = 0;
      try {
        const check = await P.openJs(blob);
        try {
          for (let i = 1; i <= check.numPages; i++) {
            const p = await check.getPage(i);
            const tc = await p.getTextContent();
            const items = (tc && tc.items) || [];
            items.forEach(function (it) { chars += String(it.str || '').trim().length; });
          }
          checked = true;
        } finally {
          try { check.destroy(); } catch (e) { }
        }
      } catch (e) {
        checked = false;
      }

      const note = checked
        ? t('pdftool.flatten.note', { pages: pages, dpi: dpi, chars: chars })
        : t('pdftool.flatten.noteNoCheck', { pages: pages, dpi: dpi });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
