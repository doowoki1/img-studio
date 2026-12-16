/* FileFeather — PDF 개인정보 가리기 (검은 박스로 가리고 이미지 PDF로 평탄화) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  const previewWrap = $('#preview-wrap');
  const stage = $('#preview-stage');
  const previewCanvas = $('#preview-canvas');
  const previewNote = $('#preview-note');
  const pageNumInput = $('#page-num');
  const boxInfo = $('#box-info');
  const scaleSel = $('#scale');
  const allPagesCheck = $('#all-pages');

  let previewPdf = null;
  let previewKey = '';
  let curPage = 1;
  let previewToken = 0;
  const boxesByPage = new Map();

  function totalBoxes() {
    let n = 0;
    boxesByPage.forEach(function (v) { n += v.length; });
    return n;
  }

  function updateInfo() {
    if (!boxInfo) return;
    const n = totalBoxes();
    const m = (boxesByPage.get(curPage) || []).length;
    boxInfo.textContent = n ? t('pdftool.redact.boxes', { n: n, m: m }) : t('pdftool.redact.noBoxes');
  }

  function drawBoxes() {
    if (!stage) return;
    Array.prototype.slice.call(stage.querySelectorAll('.redact-box')).forEach(function (e) { e.remove(); });
    (boxesByPage.get(curPage) || []).forEach(function (b, i) {
      const d = document.createElement('div');
      d.className = 'redact-box';
      d.style.left = (b.x * 100) + '%';
      d.style.top = (b.y * 100) + '%';
      d.style.width = (b.w * 100) + '%';
      d.style.height = (b.h * 100) + '%';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '✕';
      btn.title = t('pdftool.redact.remove');
      btn.setAttribute('aria-label', t('pdftool.redact.removeAria', { n: i + 1 }));
      btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        boxesByPage.get(curPage).splice(i, 1);
        drawBoxes();
      });
      d.appendChild(btn);
      stage.appendChild(d);
    });
    updateInfo();
  }

  function showNote(text) {
    if (previewNote) {
      previewNote.textContent = text;
      previewNote.hidden = false;
    }
  }

  async function renderPreview() {
    if (!stage) return;
    if (!queue || !queue.items.length) {
      previewWrap.hidden = true;
      previewPdf = null;
      previewKey = '';
      showNote(t('pdftool.redact.preview.none'));
      updateInfo();
      return;
    }
    const f = queue.items[0].file;
    const key = f.name + '|' + f.size;
    const token = ++previewToken;
    try {
      if (key !== previewKey) {
        if (previewPdf) { try { previewPdf.destroy(); } catch (e) { } }
        previewPdf = await P.openJs(f);
        previewKey = key;
        curPage = 1;
      }
      if (token !== previewToken) return;
      curPage = Math.max(1, Math.min(previewPdf.numPages, curPage));
      if (pageNumInput) {
        pageNumInput.value = String(curPage);
        pageNumInput.max = String(previewPdf.numPages);
      }
      const pg = await P.renderPage(previewPdf, curPage, 1.6);
      if (token !== previewToken) return;
      previewCanvas.width = pg.canvas.width;
      previewCanvas.height = pg.canvas.height;
      previewCanvas.getContext('2d').drawImage(pg.canvas, 0, 0);
      previewWrap.hidden = false;
      if (previewNote) previewNote.hidden = true;
      drawBoxes();
    } catch (e) {
      previewWrap.hidden = true;
      showNote((e && e.message) ? e.message : String(e));
    }
  }

  if (stage) {
    let start = null;
    let temp = null;
    const norm = function (e) {
      const r = stage.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))),
        y: Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)))
      };
    };
    stage.addEventListener('pointerdown', function (e) {
      if (!previewPdf) return;
      if (e.target && e.target.closest && e.target.closest('.redact-box')) return;
      e.preventDefault();
      try { stage.setPointerCapture(e.pointerId); } catch (err) { }
      start = norm(e);
      temp = document.createElement('div');
      temp.className = 'redact-box temp';
      temp.style.left = (start.x * 100) + '%';
      temp.style.top = (start.y * 100) + '%';
      temp.style.width = '0%';
      temp.style.height = '0%';
      stage.appendChild(temp);
    });
    stage.addEventListener('pointermove', function (e) {
      if (!start || !temp) return;
      e.preventDefault();
      const p = norm(e);
      const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y);
      const w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
      temp.style.left = (x * 100) + '%';
      temp.style.top = (y * 100) + '%';
      temp.style.width = (w * 100) + '%';
      temp.style.height = (h * 100) + '%';
      temp.dataset.box = JSON.stringify({ x: x, y: y, w: w, h: h });
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      stage.addEventListener(ev, function () {
        if (temp && temp.dataset.box) {
          const b = JSON.parse(temp.dataset.box);
          if (b.w > 0.005 && b.h > 0.005) {
            if (!boxesByPage.has(curPage)) boxesByPage.set(curPage, []);
            boxesByPage.get(curPage).push(b);
          }
        }
        if (temp) temp.remove();
        temp = null;
        start = null;
        drawBoxes();
      });
    });
  }

  const prevBtn = $('#prev-page');
  const nextBtn = $('#next-page');
  if (prevBtn) prevBtn.addEventListener('click', function () { curPage--; renderPreview(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { curPage++; renderPreview(); });
  if (pageNumInput) {
    pageNumInput.addEventListener('change', function () {
      curPage = parseInt(pageNumInput.value, 10) || 1;
      renderPreview();
    });
  }
  const clearPage = $('#clear-page');
  const clearAll = $('#clear-all');
  if (clearPage) clearPage.addEventListener('click', function () { boxesByPage.delete(curPage); drawBoxes(); });
  if (clearAll) clearAll.addEventListener('click', function () { boxesByPage.clear(); drawBoxes(); });

  let queue = null;
  queue = P.createQueue({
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
    zipName: 'filefeather-pdf-redacted.zip',
    onChange: function () { renderPreview(); },
    process: async function (item) {
      if (!totalBoxes()) throw new Error(t('pdftool.redact.need'));
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const scale = parseFloat(scaleSel && scaleSel.value) || 3;
      const all = !!(allPagesCheck && allPagesCheck.checked);
      const union = [];
      boxesByPage.forEach(function (arr) { arr.forEach(function (b) { union.push(b); }); });
      const pdf = await P.openJs(item.file);
      const out = await PDFLib.PDFDocument.create();
      let pages = 0;
      try {
        for (let i = 1; i <= pdf.numPages; i++) {
          const pg = await P.renderPage(pdf, i, scale);
          const ctx = pg.canvas.getContext('2d');
          ctx.fillStyle = '#000';
          const boxes = all ? union : (boxesByPage.get(i) || []);
          boxes.forEach(function (b) {
            ctx.fillRect(b.x * pg.canvas.width, b.y * pg.canvas.height, b.w * pg.canvas.width, b.h * pg.canvas.height);
          });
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
      const blob = await P.saveBlob(out);
      const note = t('pdftool.redact.note', { pages: pages, boxes: union.length });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });

  renderPreview();
})();
