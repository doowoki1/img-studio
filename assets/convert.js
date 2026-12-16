/* 이미지 포맷 변환 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const $$ = I.$$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    type: 'image/jpeg',
    quality: 0.9,
    bg: '#ffffff',
    runToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    typeChips: $('#type-chips'),
    qualityField: $('#quality-field'),
    quality: $('#quality'),
    qualityVal: $('#quality-val'),
    bgField: $('#bg-field'),
    bg: $('#bg'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
    zip: $('#zip'),
    progress: $('#progress')
  };

  $$('.chip', els.typeChips).forEach(function (chip) {
    if (!I.supportsType(chip.dataset.type)) {
      chip.disabled = true;
      chip.title = t('convert.unsupported');
    }
  });

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — 결과·ZIP 순서도 이 배열을 따른다 */
  let sort = null;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function makeThumb(img) {
    const size = 96;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  function syncControls() {
    els.qualityField.hidden = state.type === 'image/png';
    els.bgField.hidden = state.type !== 'image/jpeg';
  }

  function mountRow(item) {
    const row = el('div', 'row');
    row.dataset.id = String(item.id);
    const thumb = el('img', 'thumb');
    thumb.alt = '';
    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', t('common.row.preparing'));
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

    del.addEventListener('click', function () {
      state.items = state.items.filter(function (x) { return x !== item; });
      row.remove();
      refresh();
    });
    dl.addEventListener('click', function () {
      if (item.blob) I.downloadBlob(item.blob, item.outName);
    });
    if (els.empty) els.empty.hidden = true;
  }

  function typeLabel(mime) {
    return I.mimeExt(mime).toUpperCase();
  }

  function updateRow(item) {
    if (!item.el) return;
    if (item.thumbSrc) item.el.thumb.src = item.thumbSrc;
    const sub = item.el.sub;
    sub.textContent = '';
    if (item.status === 'error') {
      sub.appendChild(el('span', null, t('common.row.failedConvert', { error: item.error || t('common.error.unknown') })));
      item.el.dl.disabled = true;
      return;
    }
    if (!item.blob || item.status === 'working') {
      sub.appendChild(el('span', null, t('convert.working', { type: typeLabel(item.file.type) })));
      item.el.dl.disabled = true;
      return;
    }
    sub.appendChild(el('span', null, t('convert.result', {
      from: typeLabel(item.file.type),
      to: typeLabel(item.outType),
      before: I.formatBytes(item.origSize),
      after: I.formatBytes(item.outSize)
    })));
    if (item.outName && item.outName !== item.name) sub.appendChild(el('span', null, '· ' + item.outName));
    item.el.dl.disabled = false;
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done'; });
    if (!state.items.length) {
      els.summary.hidden = true;
      if (els.empty) els.empty.hidden = false;
      if (sort) sort.setCount(0);
      return;
    }
    if (els.empty) els.empty.hidden = true;
    els.summary.hidden = false;
    let before = 0, after = 0;
    done.forEach(function (x) { before += x.origSize; after += x.outSize; });
    els.sumCount.textContent = String(done.length);
    els.sumBefore.textContent = I.formatBytes(before);
    els.sumAfter.textContent = I.formatBytes(after);
    els.zip.disabled = done.length === 0;
    els.zip.textContent = done.length > 1 ? t('common.zipAll', { count: done.length }) : t('common.zipOne');
    if (sort) sort.setCount(state.items.length);
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  async function convertOne(item) {
    const target = I.supportsType(state.type) ? state.type : 'image/jpeg';
    const img = await I.decodeImage(item.file);
    try {
      if (!item.thumbSrc) item.thumbSrc = makeThumb(img);
      const canvas = I.drawImageToCanvas(img, img.width, img.height, {
        background: target === 'image/jpeg' ? state.bg : null
      });
      const quality = target === 'image/png' ? undefined : state.quality;
      const blob = await I.canvasToBlob(canvas, target, quality);
      return {
        blob: blob,
        type: target,
        name: I.fileNameFor(item.name, target)
      };
    } finally {
      img.release();
    }
  }

  async function run() {
    const token = ++state.runToken;
    const list = state.items.slice();
    if (!list.length) { showProgress(false); refresh(); return; }
    showProgress(true, 0);
    let done = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      item.status = 'working';
      updateRow(item);
      try {
        const out = await convertOne(item);
        if (token !== state.runToken) return;
        item.blob = out.blob;
        item.outType = out.type;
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
    if (token === state.runToken) { showProgress(false); refresh(); }
  }

  let timer = null;
  function scheduleRun() {
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  }

  function addFiles(files) {
    files.forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = { id: ++state.seq, file: file, name: file.name, origSize: file.size, status: 'waiting', thumbSrc: null };
      state.items.push(item);
      mountRow(item);
    });
    refresh();
    if (sort) sort.apply();
    scheduleRun();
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

  $$('.chip', els.typeChips).forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (chip.disabled) return;
      state.type = chip.dataset.type;
      $$('.chip', els.typeChips).forEach(function (c) {
        c.setAttribute('aria-pressed', String(c === chip));
      });
      syncControls();
      scheduleRun();
    });
  });

  els.quality.addEventListener('input', function () {
    state.quality = parseInt(els.quality.value, 10) / 100;
    els.qualityVal.textContent = els.quality.value + '%';
    scheduleRun();
  });

  els.bg.addEventListener('input', function () {
    state.bg = els.bg.value;
    scheduleRun();
  });

  els.reset.addEventListener('click', function () {
    state.runToken++;
    state.items.forEach(function (item) { if (item.el) item.el.row.remove(); });
    state.items = [];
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
      const entries = done.map(function (x) { return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob }; });
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'filefeather-converted.zip');
      I.toast(t('common.zip.created'));
    } catch (err) {
      I.toast(t('common.zip.failed'), true);
    } finally {
      els.zip.textContent = original;
      els.zip.disabled = false;
    }
  });

  syncControls();
  refresh();
})();
