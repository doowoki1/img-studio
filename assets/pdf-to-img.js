/* PDF → 이미지 — pdf.js 를 assets/vendor 에서 직접 불러 브라우저 안에서만 페이지를 그린다. */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const PDF_MIN = 1;
  const THUMB_W = 168;

  const state = {
    pdf: null,
    name: '',
    numPages: 0,
    pages: [],
    scale: 1,
    type: 'image/jpeg',
    docToken: 0,
    loading: false
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    format: $('#format'),
    scaleChips: $('#scale-chips'),
    selectAll: $('#select-all'),
    selectNone: $('#select-none'),
    range: $('#range'),
    applyRange: $('#apply-range'),
    info: $('#pdf-info'),
    grid: $('#page-grid'),
    empty: $('#pages-empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumTotal: $('#sum-total'),
    zip: $('#zip'),
    reset: $('#reset'),
    progress: $('#progress')
  };

  if (window.pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js?v=19';
  }

  if (!I.supportsType('image/webp')) {
    const opt = els.format.querySelector('option[value="image/webp"]');
    if (opt) opt.disabled = true;
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  function selectedPages() {
    return state.pages.filter(function (p) { return p.selected; });
  }

  function outName(num) {
    const base = I.baseName(state.name || 'pdf');
    const ext = I.mimeExt(state.type);
    return base + '-p' + String(num).padStart(2, '0') + '.' + ext;
  }

  function refresh() {
    const total = state.numPages;
    const picked = selectedPages().length;
    if (!total) {
      els.summary.hidden = true;
      els.info.hidden = true;
      return;
    }
    els.info.hidden = false;
    els.info.textContent = t('pdf.pages', { count: total });
    els.summary.hidden = false;
    els.sumCount.textContent = String(picked);
    els.sumTotal.textContent = String(total);
    els.zip.disabled = picked === 0;
    els.zip.textContent = t('pdf.zip', { count: picked });
  }

  function setRangeText(selected) {
    const nums = selected.map(function (p) { return p.num; }).sort(function (a, b) { return a - b; });
    els.range.value = nums.length === state.numPages ? '' : nums.join(', ');
  }

  function applySelection(selectedNums, fromRange) {
    const set = {};
    selectedNums.forEach(function (n) { set[n] = 1; });
    state.pages.forEach(function (p) {
      p.selected = !!set[p.num];
      if (p.el) {
        p.el.card.classList.toggle('is-off', !p.selected);
        p.el.check.checked = p.selected;
      }
    });
    if (!fromRange) setRangeText(selectedPages());
    refresh();
  }

  function parseRange(text, max) {
    const out = [];
    const seen = {};
    String(text || '').split(/[,，\s]+/).forEach(function (part) {
      if (!part) return;
      const m = part.match(/^(\d+)\s*(?:[-~]\s*(\d+))?$/);
      if (!m) return;
      let a = parseInt(m[1], 10);
      let b = m[2] ? parseInt(m[2], 10) : a;
      if (!m[2]) b = a;
      if (a > b) { const tmp = a; a = b; b = tmp; }
      for (let n = a; n <= b; n++) {
        if (n >= 1 && n <= max && !seen[n]) { seen[n] = 1; out.push(n); }
      }
    });
    return out;
  }

  function mountPage(page) {
    const card = el('div', 'page-card');
    const head = el('div', 'pc-head');
    const label = el('label', 'check');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = true;
    check.addEventListener('change', function () {
      page.selected = check.checked;
      card.classList.toggle('is-off', !page.selected);
      setRangeText(selectedPages());
      refresh();
    });
    label.appendChild(check);
    label.appendChild(document.createTextNode(t('pdf.page', { n: page.num })));
    head.appendChild(label);
    card.appendChild(head);

    const img = el('img');
    img.alt = t('pdf.page', { n: page.num });
    img.src = page.thumb || '';
    card.appendChild(img);

    const actions = el('div', 'pc-actions');
    const save = el('button', 'btn btn-ghost btn-sm', t('pdf.save'));
    save.type = 'button';
    save.addEventListener('click', function () { saveOne(page, save); });
    actions.appendChild(save);
    card.appendChild(actions);

    els.grid.appendChild(card);
    page.el = { card: card, check: check, save: save, img: img };
  }

  async function renderPage(page, scale) {
    const p = await state.pdf.getPage(page.num);
    const viewport = p.getViewport({ scale: scale });
    const canvas = I.makeCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await p.render({ canvasContext: ctx, viewport: viewport, background: '#ffffff' }).promise;
    return canvas;
  }

  async function pageBlob(page) {
    const canvas = await renderPage(page, state.scale);
    const type = I.supportsType(state.type) ? state.type : 'image/jpeg';
    return I.canvasToBlob(canvas, type, type === 'image/png' ? undefined : 0.92);
  }

  async function saveOne(page, btn) {
    const original = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = t('common.working.short'); }
    try {
      const blob = await pageBlob(page);
      I.downloadBlob(blob, outName(page.num));
      I.toast(t('pdf.done', { count: 1 }));
    } catch (err) {
      I.toast(t('pdf.renderFail'), true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = original; }
    }
  }

  async function loadPdf(file) {
    if (!window.pdfjsLib) {
      I.toast(t('pdf.error.lib'), true);
      return;
    }
    if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') {
      I.toast(t('pdf.error.type'), true);
      return;
    }
    if (state.loading) return;
    state.loading = true;
    const token = ++state.docToken;
    els.grid.textContent = '';
    els.empty.hidden = false;
    els.empty.textContent = t('pdf.loading');
    els.info.hidden = true;
    els.summary.hidden = true;
    showProgress(true, 0.05);

    if (state.pdf) {
      try { await state.pdf.destroy(); } catch (e) { }
      state.pdf = null;
    }

    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      /* isEvalSupported:false — CVE-2024-4367(악성 PDF → 임의 JS 실행) 완화 */
      const pdf = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
      if (token !== state.docToken) { try { pdf.destroy(); } catch (e) { } return; }
      state.pdf = pdf;
      state.name = file.name || 'document.pdf';
      state.numPages = pdf.numPages;
      state.pages = [];
      els.empty.hidden = true;

      for (let n = 1; n <= pdf.numPages; n++) {
        if (token !== state.docToken) return;
        const page = { num: n, selected: true, thumb: '', el: null };
        state.pages.push(page);
        mountPage(page);
        showProgress(true, 0.1 + 0.85 * (n / pdf.numPages));
      }
      refresh();

      /* 썸네일은 카드가 먼저 보인 뒤 차례로 채운다 */
      for (let i = 0; i < state.pages.length; i++) {
        if (token !== state.docToken) return;
        const page = state.pages[i];
        try {
          const first = await state.pdf.getPage(page.num);
          const base = first.getViewport({ scale: 1 });
          const thumbScale = Math.min(1.4, THUMB_W / base.width);
          const canvas = await renderPage(page, thumbScale);
          page.thumb = canvas.toDataURL('image/jpeg', 0.82);
          if (page.el) page.el.img.src = page.thumb;
        } catch (e) { /* 한 페이지 실패는 건너뛴다 */ }
      }
      refresh();
    } catch (err) {
      const name = err && err.name ? err.name : '';
      I.toast(name === 'PasswordException' ? t('pdf.error.password') : t('pdf.error.load'), true);
      if (token === state.docToken) {
        state.numPages = 0;
        state.pages = [];
        els.grid.textContent = '';
        els.empty.hidden = false;
        els.empty.textContent = t('pdf.preview.none');
        refresh();
      }
    } finally {
      if (token === state.docToken) {
        state.loading = false;
        showProgress(false);
      }
    }
  }

  /* 드롭존: PDF만 받는다 */
  function setupDrop() {
    const zone = els.drop;
    const input = els.input;
    zone.addEventListener('click', function (e) {
      if (e.target === input) return;
      if (input) input.click();
    });
    zone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (input) input.click(); }
    });
    if (input) {
      input.addEventListener('change', function () {
        const files = Array.prototype.slice.call(input.files || []);
        if (files.length > 1) I.toast(t('pdf.one'), false, 5000);
        if (files[0]) loadPdf(files[0]);
        input.value = '';
      });
    }
    ['dragenter', 'dragover'].forEach(function (type) {
      zone.addEventListener(type, function (e) {
        e.preventDefault(); e.stopPropagation(); zone.classList.add('is-drag');
      });
    });
    ['dragleave', 'dragend'].forEach(function (type) {
      zone.addEventListener(type, function (e) {
        e.preventDefault(); zone.classList.remove('is-drag');
      });
    });
    zone.addEventListener('drop', function (e) {
      e.preventDefault(); e.stopPropagation(); zone.classList.remove('is-drag');
      const files = e.dataTransfer && e.dataTransfer.files ? Array.prototype.slice.call(e.dataTransfer.files) : [];
      const pdf = files.filter(function (f) { return /\.pdf$/i.test(f.name || '') || f.type === 'application/pdf'; })[0];
      if (!pdf) { I.toast(t('pdf.error.type'), true); return; }
      if (files.length > 1) I.toast(t('pdf.one'), false, 5000);
      loadPdf(pdf);
    });
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });
  }

  setupDrop();

  Array.prototype.slice.call(els.scaleChips.querySelectorAll('.chip')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.scale = parseFloat(btn.dataset.scale) || 1;
      Array.prototype.slice.call(els.scaleChips.querySelectorAll('.chip')).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });

  els.selectAll.addEventListener('click', function () {
    if (!state.numPages) return;
    const all = [];
    for (let n = 1; n <= state.numPages; n++) all.push(n);
    applySelection(all, false);
  });

  els.selectNone.addEventListener('click', function () {
    if (!state.numPages) return;
    applySelection([], false);
  });

  els.applyRange.addEventListener('click', function () {
    if (!state.numPages) { I.toast(t('pdf.error.noPdf'), true); return; }
    const nums = parseRange(els.range.value, state.numPages);
    if (!nums.length) { I.toast(t('pdf.range.invalid'), true); return; }
    applySelection(nums, true);
    I.toast(t('pdf.range.applied', { count: nums.length }));
  });

  els.range.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); els.applyRange.click(); }
  });

  els.format.addEventListener('change', function () {
    state.type = els.format.value;
  });

  els.reset.addEventListener('click', function () {
    state.docToken++;
    if (state.pdf) { try { state.pdf.destroy(); } catch (e) { } }
    state.pdf = null;
    state.numPages = 0;
    state.pages = [];
    state.name = '';
    els.grid.textContent = '';
    els.empty.hidden = false;
    els.empty.textContent = t('pdf.preview.none');
    els.range.value = '';
    showProgress(false);
    refresh();
  });

  els.zip.addEventListener('click', async function () {
    const picked = selectedPages();
    if (!picked.length) { I.toast(t('pdf.range.none'), true); return; }
    els.zip.disabled = true;
    const original = els.zip.textContent;
    els.zip.textContent = t('common.zip.making');
    showProgress(true, 0);
    try {
      const used = {};
      const entries = [];
      for (let i = 0; i < picked.length; i++) {
        const page = picked[i];
        const blob = await pageBlob(page);
        entries.push({ name: I.uniqueName(outName(page.num), used), blob: blob });
        showProgress(true, (i + 1) / picked.length);
      }
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'imgfeather-pdf-pages.zip');
      I.toast(t('pdf.done', { count: entries.length }));
    } catch (err) {
      I.toast(t('common.zip.failedDetail', { error: err && err.message ? err.message : t('common.error.unknown') }), true);
    } finally {
      showProgress(false);
      els.zip.textContent = original;
      els.zip.disabled = false;
      refresh();
    }
  });

  els.empty.textContent = t('pdf.preview.none');
  refresh();
})();
