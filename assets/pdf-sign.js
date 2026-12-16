/* FileFeather — PDF 서명 넣기 (손그림 서명을 미리보기에서 끌어 위치 지정) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  const pad = $('#sig-pad');
  const pctx = pad ? pad.getContext('2d') : null;
  const overlay = $('#sig-overlay');
  const previewWrap = $('#preview-wrap');
  const previewStage = $('#preview-stage');
  const previewCanvas = $('#preview-canvas');
  const previewNote = $('#preview-note');
  const pageNumInput = $('#page-num');
  const scopeSel = $('#scope');
  const sizeSlider = $('#sig-size');
  const penColor = $('#pen-color');

  const pos = { x: 0.62, y: 0.78, w: 0.30 };
  let drawing = false;
  let hasInk = false;
  let trimmed = null;
  let previewPdf = null;
  let previewKey = '';
  let previewPage = 1;
  let previewToken = 0;

  function resetCtx() {
    if (!pctx) return;
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    pctx.lineWidth = 5;
  }
  resetCtx();

  function padPoint(e) {
    const r = pad.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * pad.width / Math.max(1, r.width),
      y: (e.clientY - r.top) * pad.height / Math.max(1, r.height)
    };
  }

  if (pad) {
    pad.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      drawing = true;
      try { pad.setPointerCapture(e.pointerId); } catch (err) { }
      const p = padPoint(e);
      pctx.strokeStyle = penColor ? penColor.value : '#111827';
      pctx.lineWidth = 5;
      pctx.lineCap = 'round';
      pctx.lineJoin = 'round';
      pctx.beginPath();
      pctx.moveTo(p.x, p.y);
      pctx.lineTo(p.x + 0.1, p.y + 0.1);
      pctx.stroke();
      hasInk = true;
    });
    pad.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      e.preventDefault();
      const p = padPoint(e);
      pctx.lineTo(p.x, p.y);
      pctx.stroke();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      pad.addEventListener(ev, function () {
        if (!drawing) return;
        drawing = false;
        updateTrimmed();
      });
    });
  }

  function placeOverlay() {
    if (!overlay) return;
    overlay.style.left = (pos.x * 100) + '%';
    overlay.style.top = (pos.y * 100) + '%';
    overlay.style.width = (pos.w * 100) + '%';
  }

  function updateTrimmed() {
    if (!pad || !pctx) return;
    const img = pctx.getImageData(0, 0, pad.width, pad.height);
    const d = img.data;
    let x0 = pad.width, y0 = pad.height, x1 = -1, y1 = -1;
    for (let y = 0; y < pad.height; y++) {
      for (let x = 0; x < pad.width; x++) {
        if (d[(y * pad.width + x) * 4 + 3] > 10) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) {
      trimmed = null;
      hasInk = false;
      if (overlay) overlay.hidden = true;
      return;
    }
    const padPx = 12;
    x0 = Math.max(0, x0 - padPx);
    y0 = Math.max(0, y0 - padPx);
    x1 = Math.min(pad.width - 1, x1 + padPx);
    y1 = Math.min(pad.height - 1, y1 + padPx);
    trimmed = document.createElement('canvas');
    trimmed.width = x1 - x0 + 1;
    trimmed.height = y1 - y0 + 1;
    trimmed.getContext('2d').drawImage(pad, x0, y0, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
    if (overlay) {
      overlay.src = trimmed.toDataURL('image/png');
      overlay.hidden = false;
      placeOverlay();
    }
  }

  const clearBtn = $('#clear-sig');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      if (pctx) pctx.clearRect(0, 0, pad.width, pad.height);
      resetCtx();
      hasInk = false;
      trimmed = null;
      if (overlay) overlay.hidden = true;
    });
  }

  if (sizeSlider) {
    sizeSlider.addEventListener('input', function () {
      pos.w = (+sizeSlider.value) / 100;
      pos.x = Math.min(pos.x, Math.max(0, 1 - pos.w));
      placeOverlay();
    });
  }

  function showPreviewNote(text) {
    if (previewNote) {
      previewNote.textContent = text;
      previewNote.hidden = false;
    }
  }
  function hidePreviewNote() {
    if (previewNote) previewNote.hidden = true;
  }

  async function renderPreview() {
    if (!previewStage) return;
    if (!queue || !queue.items.length) {
      previewWrap.hidden = true;
      previewPdf = null;
      previewKey = '';
      hidePreviewNote();
      showPreviewNote(t('pdftool.sign.preview.none'));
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
        previewPage = 1;
      }
      if (token !== previewToken) return;
      previewPage = Math.max(1, Math.min(previewPdf.numPages, parseInt(pageNumInput && pageNumInput.value, 10) || previewPage || 1));
      if (pageNumInput) {
        pageNumInput.value = String(previewPage);
        pageNumInput.max = String(previewPdf.numPages);
      }
      const pg = await P.renderPage(previewPdf, previewPage, 1.6);
      if (token !== previewToken) return;
      previewCanvas.width = pg.canvas.width;
      previewCanvas.height = pg.canvas.height;
      previewCanvas.getContext('2d').drawImage(pg.canvas, 0, 0);
      previewWrap.hidden = false;
      hidePreviewNote();
      placeOverlay();
    } catch (e) {
      previewWrap.hidden = true;
      hidePreviewNote();
      showPreviewNote((e && e.message) ? e.message : String(e));
    }
  }

  if (pageNumInput) {
    pageNumInput.addEventListener('change', function () {
      const v = parseInt(pageNumInput.value, 10) || 1;
      previewPage = v;
      renderPreview();
    });
  }

  /* 미리보기 위에서 서명 끌어 옮기기 */
  if (overlay && previewStage) {
    let drag = null;
    overlay.addEventListener('pointerdown', function (e) {
      if (overlay.hidden) return;
      e.preventDefault();
      e.stopPropagation();
      try { overlay.setPointerCapture(e.pointerId); } catch (err) { }
      const r = previewStage.getBoundingClientRect();
      drag = {
        dx: (e.clientX - r.left) / Math.max(1, r.width) - pos.x,
        dy: (e.clientY - r.top) / Math.max(1, r.height) - pos.y
      };
    });
    overlay.addEventListener('pointermove', function (e) {
      if (!drag) return;
      e.preventDefault();
      const r = previewStage.getBoundingClientRect();
      pos.x = Math.max(0, Math.min(1 - pos.w, (e.clientX - r.left) / Math.max(1, r.width) - drag.dx));
      pos.y = Math.max(0, Math.min(0.98, (e.clientY - r.top) / Math.max(1, r.height) - drag.dy));
      placeOverlay();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      overlay.addEventListener(ev, function () { drag = null; });
    });
  }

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
    zipName: 'filefeather-pdf-signed.zip',
    onChange: function () { renderPreview(); },
    process: async function (item) {
      if (!hasInk || !trimmed) throw new Error(t('pdftool.sign.need'));
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const pngBlob = await P.canvasBlob(trimmed, 'image/png');
      const pngBytes = await pngBlob.arrayBuffer();
      const doc = await P.loadDoc(item.file);
      const img = await doc.embedPng(pngBytes);
      const pages = doc.getPages();
      const scope = scopeSel ? scopeSel.value : 'current';
      let targets;
      if (scope === 'all') targets = pages.map(function (_, i) { return i; });
      else if (scope === 'first') targets = [0];
      else if (scope === 'last') targets = [pages.length - 1];
      else targets = [Math.min(previewPage, pages.length) - 1];
      targets.forEach(function (idx) {
        const p = pages[idx];
        if (!p) return;
        const sz = p.getSize();
        const width = sz.width, height = sz.height;
        const w = pos.w * width;
        const h = w * trimmed.height / Math.max(1, trimmed.width);
        let x = pos.x * width;
        let y = height - pos.y * height - h;
        if (x < 0) x = 0;
        if (x + w > width) x = Math.max(0, width - w);
        if (y < 0) y = 0;
        if (y + h > height) y = Math.max(0, height - h);
        p.drawImage(img, { x: x, y: y, width: w, height: h });
      });
      const blob = await P.saveBlob(doc);
      const note = t('pdftool.sign.note', { pages: targets.length });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });

  renderPreview();
})();
