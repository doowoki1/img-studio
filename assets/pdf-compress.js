/* FileFeather — PDF 압축 (목표 용량 맞춤) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  async function compressOne(file, targetKB, onNote) {
    const limit = targetKB * 1024;
    const bytes = new Uint8Array(await file.arrayBuffer());

    /* 1) 먼저 객체 스트림으로 다시 저장해 보는 무손실에 가까운 시도 */
    try {
      const doc = await P.loadDoc(bytes.slice(0));
      const saved = await doc.save({ useObjectStreams: true });
      if (saved.length <= limit) return new Blob([saved], { type: 'application/pdf' });
    } catch (e) { /* 아래 렌더링 방식으로 */ }

    /* 2) 페이지를 이미지로 다시 그리며 배율을 이진 탐색 */
    const pdf = await P.openJs(bytes.slice(0));
    try {
      let lo = 0.12, hi = 2.0;
      let best = null, bestUnder = null;
      for (let iter = 0; iter < 7; iter++) {
        if (onNote) onNote(t('pdftool.compress.work'));
        const scale = (lo + hi) / 2;
        const out = await PDFLib.PDFDocument.create();
        for (let i = 1; i <= pdf.numPages; i++) {
          const pg = await P.renderPage(pdf, i, scale);
          const jpg = await P.canvasBlob(pg.canvas, 'image/jpeg', 0.72);
          const img = await out.embedJpg(await jpg.arrayBuffer());
          const p = out.addPage([pg.wPt, pg.hPt]);
          p.drawImage(img, { x: 0, y: 0, width: pg.wPt, height: pg.hPt });
          pg.canvas.width = 0;
          pg.canvas.height = 0;
        }
        const saved = await out.save({ useObjectStreams: true });
        if (!best || Math.abs(saved.length - limit) < Math.abs(best.length - limit)) best = saved;
        if (saved.length <= limit && (!bestUnder || saved.length > bestUnder.length)) bestUnder = saved;
        if (saved.length > limit) hi = scale; else lo = scale;
        if (Math.abs(saved.length - limit) < targetKB * 102.4) break;
      }
      return new Blob([bestUnder || best], { type: 'application/pdf' });
    } finally {
      try { pdf.destroy(); } catch (e) { }
    }
  }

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
    zipName: 'filefeather-pdf-compressed.zip',
    process: async function (item, helpers) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const target = parseInt($('#target').value, 10) || 500;
      const blob = await compressOne(item.file, target, function (msg) {
        helpers.setNote(item, msg);
      });
      const from = item.size || 0;
      const to = blob.size;
      const pct = from > 0 ? Math.round((1 - to / from) * 100) : 0;
      const note = pct > 0
        ? t('pdftool.compress.note', { from: I.formatBytes(from), to: I.formatBytes(to), pct: pct })
        : t('pdftool.compress.noteGrow', { from: I.formatBytes(from), to: I.formatBytes(to) });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
