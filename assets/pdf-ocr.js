/* FileFeather — OCR 문자 인식 (로컬 tesseract.js · 한국어/영어 · 검색 가능한 PDF) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;
  const outEl = $('#ocr-out');

  let previews = [];
  let fontBytesCache = null;

  function absUrl(path) {
    return new URL(path, window.location.href).href;
  }

  function setPreview(text) {
    if (outEl) outEl.value = text;
  }

  async function pagesFromFile(f) {
    const pages = [];
    if (/\.pdf$/i.test(f.name || '') || f.type === 'application/pdf') {
      const pdf = await P.openJs(f);
      try {
        for (let i = 1; i <= pdf.numPages; i++) {
          const pg = await P.renderPage(pdf, i, 2.5);
          pages.push({ canvas: pg.canvas, wPt: pg.wPt, hPt: pg.hPt });
        }
      } finally {
        try { pdf.destroy(); } catch (e) { }
      }
    } else {
      let bmp;
      try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
      catch (e) { bmp = await createImageBitmap(f); }
      const max = 3000;
      const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bmp.width * s));
      canvas.height = Math.max(1, Math.round(bmp.height * s));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      if (bmp.close) bmp.close();
      pages.push({ canvas: canvas, wPt: canvas.width * 72 / 200, hPt: canvas.height * 72 / 200 });
    }
    return pages;
  }

  function collectWords(data) {
    const words = [];
    (data.blocks || []).forEach(function (b) {
      (b.paragraphs || []).forEach(function (p) {
        (p.lines || []).forEach(function (l) {
          (l.words || []).forEach(function (w) { words.push(w); });
        });
      });
    });
    if (!words.length && Array.isArray(data.words)) {
      data.words.forEach(function (w) { words.push(w); });
    }
    return words;
  }

  async function loadFontBytes() {
    if (fontBytesCache) return fontBytesCache;
    const res = await fetch(absUrl('assets/vendor/fonts/noto-sans-kr-korean-400-normal.woff'));
    if (!res.ok) throw new Error('font');
    fontBytesCache = await res.arrayBuffer();
    return fontBytesCache;
  }

  async function buildSearchablePdf(pages, results) {
    const doc = await PDFLib.PDFDocument.create();
    let font = null;
    try {
      if (!window.fontkit) throw new Error('fontkit');
      doc.registerFontkit(window.fontkit);
      font = await doc.embedFont(await loadFontBytes(), { subset: false });
    } catch (e) {
      console.warn('FileFeather OCR font fallback', e);
      font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    }
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const jpg = await P.canvasBlob(pg.canvas, 'image/jpeg', 0.9);
      const img = await doc.embedJpg(await jpg.arrayBuffer());
      const page = doc.addPage([pg.wPt, pg.hPt]);
      page.drawImage(img, { x: 0, y: 0, width: pg.wPt, height: pg.hPt });
      const sx = pg.wPt / Math.max(1, pg.canvas.width);
      const sy = pg.hPt / Math.max(1, pg.canvas.height);
      const words = collectWords(results[i] || {});
      words.forEach(function (w) {
        const text = String(w.text || '').trim();
        if (!text || (w.confidence != null && w.confidence < 30)) return;
        const b = w.bbox;
        if (!b) return;
        const size = Math.max(4, (b.y1 - b.y0) * sy * 0.9);
        try {
          page.drawText(text, { x: b.x0 * sx, y: pg.hPt - b.y1 * sy, size: size, font: font, opacity: 0 });
        } catch (e) {
          const ascii = text.replace(/[^\x20-\x7E]/g, '');
          if (ascii) {
            try { page.drawText(ascii, { x: b.x0 * sx, y: pg.hPt - b.y1 * sy, size: size, font: font, opacity: 0 }); } catch (e2) { }
          }
        }
      });
    }
    return P.saveBlob(doc);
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
    acceptImages: true,
    sortable: true,
    zipName: 'filefeather-ocr.zip',
    onChange: function (queue) {
      if (queue.busy) return;
      previews = [];
      setPreview('');
    },
    process: async function (item, helpers) {
      if (!window.Tesseract) throw new Error(t('pdftool.ocr.noEngine'));
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const lang = $('#lang') ? $('#lang').value : 'kor+eng';
      const outType = $('#out-type') ? $('#out-type').value : 'txt';
      const pages = await pagesFromFile(item.file);
      if (!pages.length) throw new Error(t('pdftool.error.noResult'));
      let worker = null;
      const results = [];
      try {
        helpers.setNote(item, t('pdftool.ocr.engine'));
        worker = await Tesseract.createWorker(lang, 1, {
          workerPath: absUrl('assets/vendor/tesseract/worker.min.js?v=' + P.VERSION),
          corePath: absUrl('assets/vendor/tesseract/'),
          langPath: absUrl('assets/vendor/tessdata'),
          logger: function (m) {
            if (!m) return;
            if (m.status === 'recognizing text') {
              helpers.setNote(item, t('pdftool.ocr.recognizing', { pct: Math.round((m.progress || 0) * 100) }));
            } else {
              helpers.setNote(item, t('pdftool.ocr.engine'));
            }
          }
        });
        for (let i = 0; i < pages.length; i++) {
          helpers.setNote(item, t('pdftool.ocr.page', { name: item.name, i: i + 1, total: pages.length }));
          const res = await worker.recognize(pages[i].canvas);
          results.push(res && res.data ? res.data : {});
        }
      } finally {
        if (worker) { try { await worker.terminate(); } catch (e) { } }
      }
      const txt = results.map(function (r, i) {
        return '--- ' + t('pdftool.pageMarker', { n: i + 1 }) + ' ---\n' + String((r && r.text) || '').trim();
      }).join('\n\n');
      const chars = txt.replace(/---[^\n]*---/g, '').trim().length;
      previews.push(txt);
      setPreview(previews.join('\n\n'));
      const results_out = [];
      if (outType === 'txt' || outType === 'both') {
        results_out.push({
          name: P.outName(item.name, 'txt'),
          blob: new Blob(['\ufeff' + txt], { type: 'text/plain;charset=utf-8' })
        });
      }
      if (outType === 'pdf' || outType === 'both') {
        results_out.push({
          name: P.outName(item.name, 'pdf'),
          blob: await buildSearchablePdf(pages, results)
        });
      }
      pages.forEach(function (pg) { pg.canvas.width = 0; pg.canvas.height = 0; });
      const note = t('pdftool.ocr.note', { pages: pages.length, chars: chars });
      item.note = note;
      results_out.forEach(function (r) { r.note = note; });
      return results_out;
    }
  });
})();
