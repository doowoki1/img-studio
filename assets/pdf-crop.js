/* FileFeather — PDF 자르기 (미리보기 위에서 영역 지정 → MediaBox·CropBox 조정, 벡터·텍스트 품질 유지) */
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
  const cropBox = $('#crop-box');
  const cropInfo = $('#crop-info');
  const pageNumInput = $('#page-num');
  const pageTotal = $('#page-total');
  const scopeSel = $('#scope');
  const prevBtn = $('#prev-page');
  const nextBtn = $('#next-page');
  const clearBtn = $('#crop-clear');

  let queue = null;
  let previewPdf = null;
  let previewKey = '';
  let curPage = 1;
  let previewToken = 0;

  let cropAll = null;                 /* {x, y, w, h} 0~1 비율 (모든 페이지 공통) */
  const cropsByPage = new Map();      /* 페이지 번호 → {x, y, w, h} */

  function cloneRect(r) {
    return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
  }

  function currentRect() {
    if (scopeSel && scopeSel.value === 'current') return cropsByPage.get(curPage) || null;
    return cropAll;
  }

  function setCurrentRect(rect) {
    if (scopeSel && scopeSel.value === 'current') {
      if (rect) cropsByPage.set(curPage, rect);
      else cropsByPage.delete(curPage);
    } else {
      cropAll = rect;
    }
  }

  function pct(n) { return Math.round(n * 1000) / 10; }

  function updateInfo() {
    if (!cropInfo) return;
    const r = currentRect();
    if (!r) { cropInfo.textContent = ''; return; }
    cropInfo.textContent = t('pdftool.crop.info', {
      left: pct(r.x), top: pct(r.y), w: pct(r.w), h: pct(r.h)
    });
  }

  function placeBox(rect) {
    if (!cropBox) return;
    if (!rect) {
      cropBox.hidden = true;
      updateInfo();
      return;
    }
    cropBox.hidden = false;
    cropBox.style.left = (rect.x * 100) + '%';
    cropBox.style.top = (rect.y * 100) + '%';
    cropBox.style.width = (rect.w * 100) + '%';
    cropBox.style.height = (rect.h * 100) + '%';
    updateInfo();
  }

  function drawBox() { placeBox(currentRect()); }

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
      showNote(t('pdftool.crop.preview.none'));
      placeBox(null);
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
      if (pageTotal) pageTotal.textContent = '/ ' + previewPdf.numPages;
      const pg = await P.renderPage(previewPdf, curPage, 1.6);
      if (token !== previewToken) return;
      previewCanvas.width = pg.canvas.width;
      previewCanvas.height = pg.canvas.height;
      previewCanvas.getContext('2d').drawImage(pg.canvas, 0, 0);
      previewWrap.hidden = false;
      if (previewNote) previewNote.hidden = true;
      drawBox();
    } catch (e) {
      previewWrap.hidden = true;
      showNote((e && e.message) ? e.message : String(e));
      placeBox(null);
    }
  }

  /* ── 미리보기 위 드래그: 새 영역 · 이동 · 모서리 크기 조절 ── */
  if (stage) {
    let mode = null;      /* 'new' | 'move' | 'resize' */
    let start = null;
    let orig = null;
    let handle = '';
    let temp = null;

    const clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };
    const norm = function (e) {
      const r = stage.getBoundingClientRect();
      return {
        x: clamp01((e.clientX - r.left) / Math.max(1, r.width)),
        y: clamp01((e.clientY - r.top) / Math.max(1, r.height))
      };
    };

    stage.addEventListener('pointerdown', function (e) {
      if (!previewPdf) return;
      if (e.target && e.target.closest && e.target.closest('.crop-handle')) {
        mode = 'resize';
        handle = e.target.closest('.crop-handle').dataset.h || '';
        orig = cloneRect(currentRect());
        if (!orig) return;
      } else if (e.target && e.target.closest && e.target.closest('#crop-box') && currentRect()) {
        mode = 'move';
        start = norm(e);
        orig = cloneRect(currentRect());
      } else {
        mode = 'new';
        start = norm(e);
        orig = null;
      }
      e.preventDefault();
      try { stage.setPointerCapture(e.pointerId); } catch (err) { }
      temp = mode === 'new' ? { x: start.x, y: start.y, w: 0, h: 0 } : cloneRect(orig);
      placeBox(temp);
    });

    stage.addEventListener('pointermove', function (e) {
      if (!mode) return;
      e.preventDefault();
      const p = norm(e);
      if (mode === 'new') {
        temp = {
          x: Math.min(start.x, p.x),
          y: Math.min(start.y, p.y),
          w: Math.abs(p.x - start.x),
          h: Math.abs(p.y - start.y)
        };
      } else if (mode === 'move' && orig) {
        temp = {
          x: Math.max(0, Math.min(1 - orig.w, orig.x + (p.x - start.x))),
          y: Math.max(0, Math.min(1 - orig.h, orig.y + (p.y - start.y))),
          w: orig.w, h: orig.h
        };
      } else if (mode === 'resize' && orig) {
        let l = orig.x, tp = orig.y, r = orig.x + orig.w, b = orig.y + orig.h;
        if (handle.indexOf('w') >= 0) l = Math.max(0, Math.min(r - 0.01, p.x));
        if (handle.indexOf('e') >= 0) r = Math.min(1, Math.max(l + 0.01, p.x));
        if (handle.indexOf('n') >= 0) tp = Math.max(0, Math.min(b - 0.01, p.y));
        if (handle.indexOf('s') >= 0) b = Math.min(1, Math.max(tp + 0.01, p.y));
        temp = { x: l, y: tp, w: r - l, h: b - tp };
      }
      placeBox(temp);
    });

    const finish = function () {
      if (!mode) return;
      const m = mode;
      mode = null;
      if (temp && temp.w >= 0.01 && temp.h >= 0.01) {
        setCurrentRect({ x: temp.x, y: temp.y, w: temp.w, h: temp.h });
      }
      temp = null;
      orig = null;
      start = null;
      handle = '';
      drawBox();
      if (m === 'new' && !currentRect()) updateInfo();
    };
    stage.addEventListener('pointerup', finish);
    stage.addEventListener('pointercancel', finish);
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { curPage--; renderPreview(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { curPage++; renderPreview(); });
  if (pageNumInput) {
    pageNumInput.addEventListener('change', function () {
      curPage = parseInt(pageNumInput.value, 10) || 1;
      renderPreview();
    });
  }
  if (scopeSel) {
    scopeSel.addEventListener('change', function () {
      drawBox();
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      if (scopeSel && scopeSel.value === 'current') cropsByPage.delete(curPage);
      else cropAll = null;
      drawBox();
      I.toast(t('pdftool.crop.cleared'));
    });
  }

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
    zipName: 'filefeather-pdf-cropped.zip',
    onChange: function () { curPage = 1; renderPreview(); },
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const scope = scopeSel ? scopeSel.value : 'all';
      if (scope === 'all' ? !cropAll : !cropsByPage.size) throw new Error(t('pdftool.crop.need'));
      const doc = await P.loadDoc(item.file);
      const pdf = await P.openJs(item.file);
      let applied = 0;
      let skipped = 0;
      try {
        const pages = doc.getPages();
        for (let i = 0; i < pages.length; i++) {
          const rect = scope === 'all' ? cropAll : cropsByPage.get(i + 1);
          if (!rect) continue;
          const jsPage = await pdf.getPage(i + 1);
          const vp = jsPage.getViewport({ scale: 1 });
          /* pdf.js convertToPdfPoint 는 [x, y] 배열을 돌려준다 */
          const p1 = vp.convertToPdfPoint(rect.x * vp.width, rect.y * vp.height);
          const p2 = vp.convertToPdfPoint((rect.x + rect.w) * vp.width, (rect.y + rect.h) * vp.height);
          const x = Math.min(p1[0], p2[0]);
          const y = Math.min(p1[1], p2[1]);
          const w = Math.abs(p2[0] - p1[0]);
          const h = Math.abs(p2[1] - p1[1]);
          if (w < 1 || h < 1) { skipped++; continue; }
          pages[i].setMediaBox(x, y, w, h);
          pages[i].setCropBox(x, y, w, h);
          applied++;
        }
      } finally {
        try { pdf.destroy(); } catch (e) { }
      }
      if (!applied) throw new Error(t('pdftool.crop.need'));
      const blob = await P.saveBlob(doc);
      const scopeLabel = t(scope === 'all' ? 'pdftool.crop.scopeAll' : 'pdftool.crop.scopeCurrent');
      let note = t('pdftool.crop.note', { pages: applied, scope: scopeLabel });
      if (skipped) note += ' · ' + t('pdftool.crop.skipped', { count: skipped });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });

  renderPreview();
})();
