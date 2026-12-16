/* 이미지 회전·뒤집기 — 사진마다 각도·반전 상태를 두고, 고른 사진을 미리 보여 준다.
   '모두에게 적용'이 켜져 있으면 컨트롤이 모든 사진에 적용된다. */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const $$ = I.$$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    selectedId: 0,
    applyAll: true,
    type: 'keep',
    runToken: 0,
    previewId: 0,
    previewImg: null
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    ops: $('#ops'),
    applyAll: $('#apply-all'),
    resetTransform: $('#reset-transform'),
    format: $('#format'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    preview: $('#preview'),
    previewWrap: $('#preview-wrap'),
    previewNote: $('#preview-note'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumState: $('#sum-state'),
    zip: $('#zip'),
    progress: $('#progress')
  };

  if (!I.supportsType('image/webp')) {
    const opt = els.format.querySelector('option[value="image/webp"]');
    if (opt) opt.disabled = true;
  }

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — 결과·ZIP 순서도 이 배열을 따른다 */
  let sort = null;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function hasTransform(item) {
    return !!(item.rot || item.fx || item.fy);
  }

  function stateText(item) {
    const parts = [];
    if (item.rot) parts.push(t('rotate.state.deg', { deg: item.rot }));
    if (item.fx) parts.push(t('rotate.state.flipX'));
    if (item.fy) parts.push(t('rotate.state.flipY'));
    return parts.length ? parts.join(' · ') : t('rotate.state.original');
  }

  function selectedItem() {
    let found = null;
    state.items.forEach(function (x) { if (x.id === state.selectedId) found = x; });
    return found;
  }

  /* 회전·반전을 적용한 캔버스를 만든다. maxW/maxH 를 주면 그 안에 맞춰 줄인다. */
  function transformCanvas(img, item, maxW, maxH) {
    const swap = item.rot % 180 !== 0;
    const w = swap ? img.height : img.width;
    const h = swap ? img.width : img.height;
    let s = 1;
    if (maxW && maxH) s = Math.min(1, maxW / w, maxH / h);
    const c = I.makeCanvas(w * s, h * s);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(item.rot * Math.PI / 180);
    ctx.scale((item.fx ? -1 : 1) * s, (item.fy ? -1 : 1) * s);
    ctx.drawImage(img.src, -img.width / 2, -img.height / 2, img.width, img.height);
    ctx.restore();
    return c;
  }

  function makeThumb(img, item) {
    const c = transformCanvas(img, item, 88, 88);
    return c.toDataURL('image/png');
  }

  function mountRow(item) {
    const row = el('div', 'row is-pick');
    row.dataset.id = String(item.id);

    const thumb = el('img', 'thumb');
    thumb.alt = '';
    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', t('rotate.state.original'));
    meta.appendChild(name);
    meta.appendChild(sub);

    const actions = el('div', 'actions');
    const dl = el('button', 'btn btn-ghost btn-sm', t('common.btn.download'));
    dl.type = 'button';
    dl.disabled = true;
    const del = el('button', 'btn btn-ghost btn-sm', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', t('common.btn.removeAria', { name: item.name }));
    actions.appendChild(dl);
    actions.appendChild(del);

    row.appendChild(thumb);
    row.appendChild(meta);
    row.appendChild(actions);
    els.rows.appendChild(row);
    item.el = { row: row, thumb: thumb, sub: sub, dl: dl };

    row.addEventListener('click', function (e) {
      if (e.target === del || e.target === dl) return;
      state.selectedId = item.id;
      markSelected();
      refreshPreview();
    });
    del.addEventListener('click', function () {
      state.items = state.items.filter(function (x) { return x !== item; });
      row.remove();
      if (state.selectedId === item.id) {
        state.selectedId = state.items.length ? state.items[0].id : 0;
        markSelected();
        refreshPreview();
      }
      refresh();
      scheduleRun();
    });
    dl.addEventListener('click', function () {
      if (item.blob) I.downloadBlob(item.blob, item.outName);
    });

    if (els.empty) els.empty.hidden = true;
  }

  function markSelected() {
    state.items.forEach(function (x) {
      if (!x.el) return;
      x.el.row.classList.toggle('is-sel', x.id === state.selectedId);
    });
  }

  function updateRow(item) {
    if (!item.el) return;
    if (item.thumbSrc) item.el.thumb.src = item.thumbSrc;
    const sub = item.el.sub;
    sub.textContent = '';
    if (item.status === 'error') {
      sub.appendChild(el('span', null, t('common.row.failed', { error: item.error || t('common.error.unknown') })));
      item.el.dl.disabled = true;
      return;
    }
    sub.appendChild(el('span', null, stateText(item)));
    if (!item.blob || item.status === 'working') {
      sub.appendChild(el('span', null, t('common.working.short')));
      item.el.dl.disabled = true;
      return;
    }
    sub.appendChild(el('span', null, item.w + '×' + item.h + ' → ' + item.outW + '×' + item.outH));
    sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' → ' + I.formatBytes(item.outSize)));
    item.el.dl.disabled = false;
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!state.items.length) {
      els.summary.hidden = true;
      if (els.empty) els.empty.hidden = false;
      if (sort) sort.setCount(0);
      els.zip.disabled = true;
      return;
    }
    if (els.empty) els.empty.hidden = true;
    els.summary.hidden = false;
    const changed = state.items.filter(hasTransform).length;
    els.sumCount.textContent = String(done.length);
    els.sumState.textContent = t('rotate.summary.changed', { count: changed });
    els.zip.disabled = done.length === 0;
    els.zip.textContent = done.length > 1 ? t('common.zipAll', { count: done.length }) : t('rotate.zip');
    if (sort) sort.setCount(state.items.length);
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  function drawPreviewCanvas(img, item) {
    const c = transformCanvas(img, item, 780, 360);
    const out = els.preview;
    out.width = c.width;
    out.height = c.height;
    const ctx = out.getContext('2d');
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(c, 0, 0);
    els.previewWrap.hidden = false;
  }

  async function refreshPreview() {
    const item = selectedItem();
    if (!item) {
      els.previewWrap.hidden = true;
      els.previewNote.textContent = t('rotate.preview.none');
      return;
    }
    els.previewNote.textContent = item.name + ' · ' + stateText(item);
    if (state.previewImg && state.previewId === item.id && state.previewKey === stateText(item)) {
      drawPreviewCanvas(state.previewImg, item);
      return;
    }
    try {
      if (state.previewImg) {
        state.previewImg.release();
        state.previewImg = null;
      }
      const img = await I.decodeImage(item.file);
      if (!state.items.some(function (x) { return x === item; })) { img.release(); return; }
      state.previewImg = img;
      state.previewId = item.id;
      state.previewKey = stateText(item);
      drawPreviewCanvas(img, item);
    } catch (e) {
      els.previewWrap.hidden = true;
      els.previewNote.textContent = t('rotate.openFail');
    }
  }

  async function rotateOne(item) {
    const raw = state.type === 'keep'
      ? (I.supportsType(item.file.type) ? item.file.type : 'image/png')
      : state.type;
    const outType = I.supportsType(raw) ? raw : 'image/jpeg';
    const img = await I.decodeImage(item.file);
    try {
      item.w = img.width;
      item.h = img.height;
      item.thumbSrc = makeThumb(img, item);
      const swap = item.rot % 180 !== 0;
      item.outW = swap ? img.height : img.width;
      item.outH = swap ? img.width : img.height;
      const canvas = transformCanvas(img, item, null, null);
      if (outType === 'image/jpeg') {
        const flat = I.makeCanvas(canvas.width, canvas.height);
        const fctx = flat.getContext('2d');
        fctx.fillStyle = '#ffffff';
        fctx.fillRect(0, 0, flat.width, flat.height);
        fctx.drawImage(canvas, 0, 0);
        const blob = await I.canvasToBlob(flat, outType, 0.92);
        return { blob: blob, name: I.fileNameFor(item.name, outType) };
      }
      const blob = await I.canvasToBlob(canvas, outType, outType === 'image/png' ? undefined : 0.92);
      return { blob: blob, name: I.fileNameFor(item.name, outType) };
    } finally {
      img.release();
    }
  }

  function startRun() {
    const token = ++state.runToken;
    const list = state.items.slice();
    if (!list.length) { showProgress(false); refresh(); return; }
    showProgress(true, 0);
    let done = 0;
    const selectedAtStart = state.selectedId;
    (async function loop() {
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (token !== state.runToken) return;
        if (state.items.indexOf(item) < 0) { done++; continue; }
        item.status = 'working';
        updateRow(item);
        try {
          const out = await rotateOne(item);
          if (token !== state.runToken) return;
          item.blob = out.blob;
          item.outName = out.name;
          item.outSize = out.blob.size;
          item.status = 'done';
        } catch (err) {
          if (token !== state.runToken) return;
          item.status = 'error';
          item.error = err && err.message ? err.message : String(err);
        }
        done++;
        updateRow(item);
        showProgress(true, done / list.length);
        refresh();
      }
      if (token === state.runToken) {
        showProgress(false);
        refresh();
        markSelected();
        if (selectedAtStart === state.selectedId) {
          /* 미리보기는 지금 고른 사진 기준으로 다시 그린다 */
          state.previewKey = '';
          refreshPreview();
        }
      }
    })();
  }

  let timer = null;
  function scheduleRun() {
    clearTimeout(timer);
    timer = setTimeout(startRun, 220);
  }

  function targetItems() {
    if (state.applyAll) return state.items.slice();
    const item = selectedItem();
    return item ? [item] : [];
  }

  function applyOp(op) {
    const targets = targetItems();
    if (!targets.length) {
      I.toast(t('rotate.needPhoto'), true);
      return;
    }
    targets.forEach(function (item) {
      if (op === 'left') item.rot = (item.rot + 270) % 360;
      else if (op === 'right') item.rot = (item.rot + 90) % 360;
      else if (op === '180') item.rot = (item.rot + 180) % 360;
      else if (op === 'flipX') item.fx = !item.fx;
      else if (op === 'flipY') item.fy = !item.fy;
    });
    targets.forEach(updateRow);
    state.previewKey = '';
    refreshPreview();
    refresh();
    scheduleRun();
  }

  function addFiles(files) {
    files.forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = {
        id: ++state.seq, file: file, name: file.name, origSize: file.size,
        rot: 0, fx: false, fy: false, status: 'waiting', thumbSrc: null
      };
      state.items.push(item);
      mountRow(item);
      if (!state.selectedId) state.selectedId = item.id;
    });
    markSelected();
    refresh();
    refreshPreview();
    if (sort) sort.apply();
    scheduleRun();
  }

  sort = I.setupSortBar(els.rows, function (mode) {
    state.items = I.sortItems(state.items, mode);
    I.reorderRows(state.items);
    markSelected();
    refresh();
  });

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    I.toast(t('common.handoff.started', { count: files.length }));
  });

  $$('.chip[data-op]', els.ops).forEach(function (btn) {
    btn.addEventListener('click', function () { applyOp(btn.dataset.op); });
  });

  els.applyAll.addEventListener('change', function () {
    state.applyAll = els.applyAll.checked;
    els.applyAll.closest('.check').classList.toggle('is-on', state.applyAll);
  });

  els.resetTransform.addEventListener('click', function () {
    const targets = targetItems();
    if (!targets.length) return;
    targets.forEach(function (item) { item.rot = 0; item.fx = false; item.fy = false; updateRow(item); });
    state.previewKey = '';
    refreshPreview();
    refresh();
    scheduleRun();
    I.toast(t('rotate.reset'));
  });

  els.format.addEventListener('change', function () {
    state.type = els.format.value;
    scheduleRun();
  });

  els.reset.addEventListener('click', function () {
    state.runToken++;
    state.items.forEach(function (item) { if (item.el) item.el.row.remove(); });
    state.items = [];
    state.selectedId = 0;
    if (state.previewImg) { state.previewImg.release(); state.previewImg = null; }
    els.previewWrap.hidden = true;
    els.previewNote.textContent = t('rotate.preview.none');
    showProgress(false);
    refresh();
  });

  els.zip.addEventListener('click', async function () {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!done.length) return;
    if (done.length === 1) { I.downloadBlob(done[0].blob, done[0].outName); return; }
    els.zip.disabled = true;
    const original = els.zip.textContent;
    els.zip.textContent = t('common.zip.making');
    try {
      const used = {};
      const entries = done.map(function (x) {
        return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob };
      });
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'filefeather-rotated.zip');
      I.toast(t('common.zip.created'));
    } catch (err) {
      I.toast(t('common.zip.failed'), true);
    } finally {
      els.zip.textContent = original;
      els.zip.disabled = false;
    }
  });

  els.previewWrap.hidden = true;
  els.previewNote.textContent = t('rotate.preview.none');
  refresh();
})();
