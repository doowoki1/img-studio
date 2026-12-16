/* HEIC → JPG / PNG 변환 (heic2any 로컬 번들) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    type: 'image/jpeg',
    quality: 0.9,
    runToken: 0,
    engineTried: false
  };

  const els = {
    drop: $('#drop'),
    type: $('#type'),
    quality: $('#quality'),
    qualityVal: $('#quality-val'),
    qualityField: $('#quality-field'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
    zip: $('#zip'),
    progress: $('#progress'),
    notice: $('#notice'),
    engineNote: $('#engine-note')
  };

  function engineReady() {
    return typeof window.heic2any === 'function';
  }

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — 결과·ZIP 순서도 이 배열을 따른다 */
  let sort = null;

  function showNotice(text) {
    if (!els.notice) return;
    els.notice.hidden = !text;
    els.notice.textContent = text || '';
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function outNameFor(item) {
    return I.fileNameFor(item.name, state.type);
  }

  function reencode(file, type) {
    return I.decodeImage(file).then(function (img) {
      try {
        const canvas = I.drawImageToCanvas(img, img.width, img.height, {
          background: type === 'image/jpeg' ? '#ffffff' : null
        });
        return I.canvasToBlob(canvas, type, type === 'image/jpeg' ? state.quality : undefined);
      } finally {
        img.release();
      }
    });
  }

  function thumbFrom(blob) {
    return new Promise(function (resolve) {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = function () {
        const size = 96;
        const c = I.makeCanvas(size, size);
        const ctx = c.getContext('2d');
        const s = Math.min(img.naturalWidth, img.naturalHeight) || 1;
        const sx = (img.naturalWidth - s) / 2;
        const sy = (img.naturalHeight - s) / 2;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve('');
      };
      img.src = url;
    });
  }

  async function convertOne(item) {
    if (item.isHeic) {
      if (!engineReady()) {
        throw new Error(t('heic.engineError'));
      }
      let out;
      try {
        out = await window.heic2any({
          blob: item.file,
          toType: state.type,
          quality: state.quality,
          multiple: false
        });
      } catch (err) {
        const msg = (err && (err.message || err.code)) ? (err.message || err.code) : String(err);
        throw new Error(t('heic.readFail', { error: msg }));
      }
      const blob = Array.isArray(out) ? out[0] : out;
      if (!blob || !blob.size) throw new Error(t('heic.emptyResult'));
      if (blob.type === state.type) return blob;
      return reencode(blob, state.type);
    }
    return reencode(item.file, state.type);
  }

  function mountRow(item) {
    const row = el('div', 'row');
    const thumb = el('img', 'thumb');
    thumb.alt = '';
    thumb.loading = 'lazy';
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
      if (item.thumbUrl) { try { URL.revokeObjectURL(item.thumbUrl); } catch (e) { } }
      row.remove();
      refresh();
    });
    dl.addEventListener('click', function () {
      if (item.blob) I.downloadBlob(item.blob, item.outName);
    });
    if (els.empty) els.empty.hidden = true;
  }

  function updateRow(item) {
    if (!item.el) return;
    const sub = item.el.sub;
    sub.textContent = '';
    if (item.status === 'error') {
      sub.appendChild(el('span', null, t('common.row.failedConvert', { error: item.error || t('common.error.unknown') })));
      item.el.dl.disabled = true;
      return;
    }
    if (item.status === 'working' || !item.blob) {
      sub.appendChild(el('span', null, t('heic.working', { size: I.formatBytes(item.size) })));
      item.el.dl.disabled = true;
      return;
    }
    sub.appendChild(el('span', null, I.formatBytes(item.size) + ' → ' + I.formatBytes(item.blob.size)));
    sub.appendChild(el('span', item.blob.size <= item.size ? 'save' : 'grow',
      item.blob.size <= item.size
        ? t('common.percent.decrease', { pct: I.formatPercent(item.size, item.blob.size) })
        : t('heic.sizeIncrease')));
    if (item.outName && item.outName !== item.name) sub.appendChild(el('span', null, '· ' + item.outName));
    item.el.dl.disabled = false;
    item.el.dl.textContent = t('common.btn.download');
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!state.items.length) {
      els.summary.hidden = true;
      if (els.empty) els.empty.hidden = false;
      if (sort) sort.setCount(0);
      return;
    }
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

  function showProgress(show, ratio) {
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  async function run() {
    const token = ++state.runToken;
    const list = state.items.slice();
    if (!list.length) { showProgress(false); refresh(); return; }
    showProgress(true, 0);
    if (list.some(function (x) { return x.isHeic; }) && !engineReady()) {
      showNotice(t('heic.notice'));
    }
    let done = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      item.status = 'working';
      updateRow(item);
      try {
        const blob = await convertOne(item);
        if (token !== state.runToken) return;
        item.blob = blob;
        item.outName = outNameFor(item);
        item.status = 'done';
        const thumb = await thumbFrom(blob);
        if (thumb && item.el) item.el.thumb.src = thumb;
      } catch (err) {
        if (token !== state.runToken) return;
        item.status = 'error';
        item.error = (err && err.message) ? err.message : String(err);
      }
      done++;
      updateRow(item);
      showProgress(true, done / list.length);
      refresh();
    }
    if (token === state.runToken) { showProgress(false); refresh(); }
  }

  async function addFiles(files) {
    const list = Array.prototype.slice.call(files || []);
    let added = 0;
    let heicCount = 0;
    list.forEach(function (file) {
      const isHeic = I.isHeic(file);
      if (isHeic) heicCount++;
      const item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        size: file.size,
        zipPath: file.imfZipPath || '',
        isHeic: isHeic,
        status: 'waiting',
        blob: null
      };
      state.items.push(item);
      mountRow(item);
      added++;
    });
    if (!added) return;
    if (heicCount && !engineReady()) {
      showNotice(t('heic.notice'));
    } else if (heicCount) {
      showNotice('');
    }
    refresh();
    if (sort) sort.apply();
    run();
  }

  sort = I.setupSortBar(els.rows, function (mode) {
    state.items = I.sortItems(state.items, mode);
    I.reorderRows(state.items);
    refresh();
  });

  I.setupDropzone(els.drop, addFiles, { allowHeic: true, zipToast: false });
  I.enablePaste(addFiles);
  I.consumeHandoff(addFiles);

  els.type.addEventListener('change', function () {
    state.type = els.type.value;
    els.qualityField.hidden = state.type !== 'image/jpeg';
    state.items.forEach(function (item) { item.blob = null; item.status = 'waiting'; });
    run();
  });

  els.quality.addEventListener('input', function () {
    state.quality = Math.round(parseInt(els.quality.value, 10)) / 100;
    els.qualityVal.textContent = Math.round(state.quality * 100) + '%';
  });
  els.quality.addEventListener('change', function () {
    state.items.forEach(function (item) { item.blob = null; item.status = 'waiting'; });
    run();
  });

  els.reset.addEventListener('click', function () {
    state.runToken++;
    state.items.forEach(function (item) { if (item.el) item.el.row.remove(); });
    state.items = [];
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
      I.downloadBlob(zipBlob, 'filefeather-heic-jpg.zip');
      I.toast(t('common.zip.created'));
    } catch (err) {
      I.toast(t('common.zip.failedDetail', { error: (err && err.message) ? err.message : err }), true);
    } finally {
      els.zip.textContent = before;
      els.zip.disabled = false;
    }
  });

  if (els.engineNote) {
    els.engineNote.textContent = engineReady()
      ? t('heic.engineReady')
      : t('heic.engineLoading');
  }

  refresh();
})();
