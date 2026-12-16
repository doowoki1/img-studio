/* 흰 배경 제거 · 도장·서명 투명화 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    selId: 0,
    runToken: 0
  };

  const els = {
    drop: $('#drop'),
    tolerance: $('#tolerance'),
    toleranceVal: $('#tolerance-val'),
    feather: $('#feather'),
    featherVal: $('#feather-val'),
    tone: $('#tone'),
    edgeOnly: $('#edge-only'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
    zip: $('#zip'),
    progress: $('#progress'),
    previewPanel: $('#preview-panel'),
    previewImg: $('#preview-img'),
    previewTitle: $('#preview-title'),
    previewMeta: $('#preview-meta')
  };

  let sort = null;

  function params() {
    return {
      tol: Number(els.tolerance.value) / 100,
      feather: Number(els.feather.value) / 100,
      tone: els.tone.value,
      edgeOnly: !!els.edgeOnly.checked
    };
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ── 픽셀 처리 ─────────────────────────────────── */
  function whiteness(d, o) {
    const dr = 255 - d[o];
    const dg = 255 - d[o + 1];
    const db = 255 - d[o + 2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function alphaFactor(dist, tol, soft) {
    if (dist <= tol) return 0;
    if (dist < soft) return (dist - tol) / (soft - tol || 1);
    return 1;
  }

  function eraseBackground(canvas, p) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const n = w * h;
    const tol = p.tol * 120;            /* 0 → 0, 1 → 120 (거리) */
    const soft = tol + p.feather * 80;  /* 페더링 폭 */

    if (p.edgeOnly) {
      const reach = new Uint8Array(n);
      const stack = new Int32Array(n);
      let sp = 0;
      const limit = Math.max(soft, tol);
      function push(idx) {
        if (reach[idx]) return;
        if (whiteness(d, idx * 4) <= limit) { reach[idx] = 1; stack[sp++] = idx; }
      }
      for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
      while (sp > 0) {
        const idx = stack[--sp];
        const x = idx % w;
        if (x > 0) push(idx - 1);
        if (x < w - 1) push(idx + 1);
        if (idx >= w) push(idx - w);
        if (idx < n - w) push(idx + w);
      }
      for (let i = 0; i < n; i++) {
        if (!reach[i]) continue;
        const a = alphaFactor(whiteness(d, i * 4), tol, limit);
        if (a < 1) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * a);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        const a = alphaFactor(whiteness(d, o), tol, soft);
        if (a < 1) d[o + 3] = Math.round(d[o + 3] * a);
      }
    }

    if (p.tone === 'red') {
      for (let o = 0; o < d.length; o += 4) {
        if (!d[o + 3]) continue;
        const r = d[o], g = d[o + 1], b = d[o + 2];
        if (r > 70 && r - Math.max(g, b) > 10) {
          d[o] = Math.min(255, Math.round(r * 1.04 + 6));
          d[o + 1] = Math.round(g * 0.72);
          d[o + 2] = Math.round(b * 0.72);
          if (d[o + 3] < 235) d[o + 3] = Math.min(255, Math.round(d[o + 3] * 1.15));
        }
      }
    } else if (p.tone === 'black') {
      for (let o = 0; o < d.length; o += 4) {
        if (!d[o + 3]) continue;
        const r = d[o], g = d[o + 1], b = d[o + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max < 215 && max - min < 50) {
          d[o] = Math.round(r * 0.78);
          d[o + 1] = Math.round(g * 0.78);
          d[o + 2] = Math.round(b * 0.78);
          if (d[o + 3] < 225) d[o + 3] = Math.min(255, Math.round(d[o + 3] * 1.2));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  function previewOf(canvas) {
    const max = 1000;
    const scale = Math.min(1, max / Math.max(canvas.width, canvas.height));
    const w = Math.max(1, Math.round(canvas.width * scale));
    const h = Math.max(1, Math.round(canvas.height * scale));
    const c = I.makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, w, h);
    return c.toDataURL('image/png');
  }

  function thumbOf(canvas) {
    const size = 96;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(canvas.width, canvas.height) || 1;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, (canvas.width - s) / 2, (canvas.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  /* ── 목록 ──────────────────────────────────────── */
  function mountRow(item) {
    const row = el('div', 'row');
    row.dataset.id = String(item.id);
    const thumb = el('img', 'thumb');
    thumb.alt = '';
    thumb.loading = 'lazy';
    thumb.style.cursor = 'pointer';
    thumb.title = t('white.preview');
    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', t('common.row.preparing'));
    meta.appendChild(name);
    meta.appendChild(sub);
    const actions = el('div', 'actions');
    const view = el('button', 'btn btn-ghost btn-sm', t('white.preview'));
    view.type = 'button';
    view.disabled = true;
    const dl = el('button', 'btn btn-ghost btn-sm', t('common.btn.download'));
    dl.type = 'button';
    dl.disabled = true;
    const del = el('button', 'btn btn-ghost btn-sm', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', t('common.btn.removeAria', { name: item.name }));
    actions.appendChild(view);
    actions.appendChild(dl);
    actions.appendChild(del);
    row.appendChild(thumb);
    row.appendChild(meta);
    row.appendChild(actions);
    els.rows.appendChild(row);
    item.el = { row: row, thumb: thumb, sub: sub, dl: dl, view: view };

    function select() {
      if (!item.blob || !item.previewUrl) return;
      state.selId = item.id;
      els.previewPanel.hidden = false;
      els.previewImg.src = item.previewUrl;
      els.previewTitle.textContent = item.name;
      els.previewMeta.textContent = t('white.previewMeta', { size: I.formatBytes(item.blob.size) });
      I.$$('.row', els.rows).forEach(function (r) {
        r.style.borderColor = r === row ? 'var(--brand)' : '';
        r.style.boxShadow = r === row ? '0 0 0 3px var(--brand-soft)' : '';
      });
    }

    thumb.addEventListener('click', select);
    view.addEventListener('click', select);
    dl.addEventListener('click', function () {
      if (item.blob) I.downloadBlob(item.blob, item.outName);
    });
    del.addEventListener('click', function () {
      state.items = state.items.filter(function (x) { return x !== item; });
      row.remove();
      if (state.selId === item.id) {
        state.selId = 0;
        els.previewPanel.hidden = true;
      }
      refresh();
    });
    if (els.empty) els.empty.hidden = true;
  }

  function updateRow(item) {
    if (!item.el) return;
    const sub = item.el.sub;
    sub.textContent = '';
    if (item.status === 'error') {
      sub.appendChild(el('span', null, t('common.row.failed', { error: item.error || t('common.error.unknown') })));
      return;
    }
    if (item.status === 'working' || !item.blob) {
      sub.appendChild(el('span', null, I.formatBytes(item.size) + ' · ' + t('common.working.short')));
      return;
    }
    sub.appendChild(el('span', null, t('white.result', { before: I.formatBytes(item.size), after: I.formatBytes(item.blob.size) })));
    sub.appendChild(el('span', 'save', t('white.transparent')));
    if (item.cleared != null) sub.appendChild(el('span', null, t('white.cleared', { pct: item.cleared })));
    if (item.outName && item.outName !== item.name) sub.appendChild(el('span', null, '· ' + item.outName));
    item.el.dl.disabled = false;
    item.el.view.disabled = false;
    if (item.thumbUrl) item.el.thumb.src = item.thumbUrl;
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!state.items.length) {
      els.summary.hidden = true;
      els.previewPanel.hidden = true;
      if (els.empty) els.empty.hidden = false;
      if (sort) sort.setCount(0);
    } else {
      if (els.empty) els.empty.hidden = true;
      els.summary.hidden = false;
      let before = 0, after = 0;
      done.forEach(function (x) { before += x.size; after += x.blob.size; });
      els.sumCount.textContent = String(done.length);
      els.sumBefore.textContent = I.formatBytes(before);
      els.sumAfter.textContent = I.formatBytes(after);
      els.zip.disabled = !done.length;
      els.zip.textContent = done.length > 1 ? t('common.zipAll', { count: done.length }) : t('common.zipOne');
      if (sort) sort.setCount(state.items.length);
    }
    if (!state.selId && done.length) {
      state.selId = done[0].id;
      const first = done[0];
      if (first.previewUrl) {
        els.previewPanel.hidden = false;
        els.previewImg.src = first.previewUrl;
        els.previewTitle.textContent = first.name;
        els.previewMeta.textContent = t('white.previewMeta', { size: I.formatBytes(first.blob.size) });
        if (first.el && first.el.row) {
          first.el.row.style.borderColor = 'var(--brand)';
          first.el.row.style.boxShadow = '0 0 0 3px var(--brand-soft)';
        }
      }
    }
  }

  function showProgress(show, ratio) {
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  /* ── 처리 ──────────────────────────────────────── */
  async function processOne(item, p) {
    const img = await I.decodeImage(item.file);
    let canvas;
    try {
      canvas = I.drawImageToCanvas(img, img.width, img.height);
    } finally {
      img.release();
    }
    eraseBackground(canvas, p);
    const previewUrl = previewOf(canvas);
    const thumbUrl = thumbOf(canvas);
    const blob = await I.canvasToBlob(canvas, 'image/png');
    canvas.width = canvas.height = 0;
    return {
      blob: blob,
      previewUrl: previewUrl,
      thumbUrl: thumbUrl,
      outName: I.fileNameFor(item.name, 'image/png')
    };
  }

  async function run() {
    const token = ++state.runToken;
    const list = state.items.slice();
    if (!list.length) { showProgress(false); refresh(); return; }
    const p = params();
    showProgress(true, 0);
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      item.status = 'working';
      item.blob = null;
      item.previewUrl = '';
      updateRow(item);
      try {
        const out = await processOne(item, p);
        if (token !== state.runToken) return;
        item.blob = out.blob;
        item.previewUrl = out.previewUrl;
        item.thumbUrl = out.thumbUrl;
        item.outName = out.outName;
        item.status = 'done';
      } catch (err) {
        if (token !== state.runToken) return;
        item.status = 'error';
        item.error = (err && err.message) ? err.message : String(err);
      }
      updateRow(item);
      showProgress(true, (i + 1) / list.length);
      state.selId = 0;
      refresh();
    }
    if (token === state.runToken) { showProgress(false); refresh(); }
  }

  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(run, 220);
  }

  function addFiles(files) {
    Array.prototype.slice.call(files || []).forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        zipPath: file.imfZipPath || '',
        size: file.size,
        status: 'waiting',
        blob: null
      };
      state.items.push(item);
      mountRow(item);
    });
    refresh();
    if (sort) sort.apply();
    schedule();
  }

  sort = I.setupSortBar(els.rows, function (mode) {
    state.items = I.sortItems(state.items, mode);
    I.reorderRows(state.items);
    refresh();
  });

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    I.toast(t('common.handoff.started', { count: files.length }));
  });

  function syncLabels() {
    els.toleranceVal.textContent = els.tolerance.value;
    els.featherVal.textContent = els.feather.value;
  }

  els.tolerance.addEventListener('input', function () { syncLabels(); schedule(); });
  els.feather.addEventListener('input', function () { syncLabels(); schedule(); });
  els.tone.addEventListener('change', schedule);
  els.edgeOnly.addEventListener('change', schedule);

  els.reset.addEventListener('click', function () {
    state.runToken++;
    state.items.forEach(function (item) { if (item.el) item.el.row.remove(); });
    state.items = [];
    state.selId = 0;
    showProgress(false);
    refresh();
  });

  els.zip.addEventListener('click', async function () {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!done.length) return;
    if (done.length === 1) { I.downloadBlob(done[0].blob, done[0].outName); return; }
    els.zip.disabled = true;
    const before = els.zip.textContent;
    els.zip.textContent = t('common.zip.making');
    try {
      const used = {};
      const entries = done.map(function (x) {
        return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob };
      });
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'filefeather-transparent.zip');
      I.toast(t('common.zip.created'));
    } catch (err) {
      I.toast(t('common.zip.failedDetail', { error: (err && err.message) ? err.message : err }), true);
    } finally {
      els.zip.textContent = before;
      els.zip.disabled = false;
    }
  });

  syncLabels();
  refresh();
})();
