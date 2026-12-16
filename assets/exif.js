/* EXIF 메타데이터 제거 — 올린 파일에 무엇이 들어 있는지 먼저 읽어 보여 주고,
   Canvas로 다시 인코딩한 결과를 같은 판독기로 재스캔해 '0건'을 확인한다. */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    type: 'keep',
    runToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    format: $('#format'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumClean: $('#sum-clean'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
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

  function tag(text, kind) {
    return el('span', 'tag' + (kind ? ' is-' + kind : ''), text);
  }

  /* readMeta() 결과를 사람이 읽는 항목 이름으로 바꾼다 */
  const META_FIELDS = [
    ['gps', 'exif.meta.gps'],
    ['camera', 'exif.meta.camera'],
    ['datetime', 'exif.meta.datetime'],
    ['orientation', 'exif.meta.orientation'],
    ['xmp', 'exif.meta.xmp'],
    ['iptc', 'exif.meta.iptc'],
    ['comment', 'exif.meta.comment']
  ];

  function metaLabels(meta) {
    const out = [];
    if (!meta) return out;
    if (meta.exif) out.push(t('exif.meta.exif'));
    META_FIELDS.forEach(function (pair) {
      if (meta[pair[0]]) out.push(t(pair[1]));
    });
    if (meta.tagCount > 0) out.push(t('exif.meta.tags', { count: meta.tagCount }));
    return out;
  }

  function makeThumb(img) {
    const size = 88;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  function mountRow(item) {
    const row = el('div', 'row');
    row.dataset.id = String(item.id);

    const thumb = el('img', 'thumb');
    thumb.alt = '';
    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', t('exif.meta.reading'));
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

    if (item.status === 'reading' || !item.before) {
      sub.appendChild(el('span', null, t('exif.meta.reading')));
      item.el.dl.disabled = true;
      return;
    }

    sub.appendChild(el('span', null, t('exif.row.before')));
    if (!item.labels.length) {
      sub.appendChild(tag(t('exif.meta.none'), 'ok'));
    } else {
      item.labels.forEach(function (label) { sub.appendChild(tag(label, 'warn')); });
    }

    if (!item.blob || item.status === 'working') {
      sub.appendChild(el('span', null, t('common.working.short')));
      item.el.dl.disabled = true;
      return;
    }

    sub.appendChild(el('span', null, '→'));
    if (item.clean) {
      sub.appendChild(tag(t('exif.row.clean'), 'ok'));
    } else {
      sub.appendChild(tag(t('exif.row.left', { list: item.afterLabels.join(', ') || t('exif.meta.tags', { count: item.afterTags || 0 }) }), 'warn'));
    }
    sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' → ' + I.formatBytes(item.outSize)));
    if (item.outName && item.outName !== item.name) sub.appendChild(el('span', null, '· ' + item.outName));
    item.el.dl.disabled = false;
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
    let before = 0, after = 0, clean = 0;
    done.forEach(function (x) {
      before += x.origSize;
      after += x.outSize;
      if (x.clean) clean++;
    });
    els.sumCount.textContent = String(done.length);
    els.sumClean.textContent = clean + '/' + done.length;
    els.sumBefore.textContent = I.formatBytes(before);
    els.sumAfter.textContent = I.formatBytes(after);
    els.zip.disabled = done.length === 0;
    els.zip.textContent = done.length > 1 ? t('common.zipAll', { count: done.length }) : t('exif.zip');
    if (sort) sort.setCount(state.items.length);
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  async function cleanOne(item) {
    const raw = state.type === 'keep'
      ? (I.supportsType(item.file.type) ? item.file.type : 'image/png')
      : state.type;
    const outType = I.supportsType(raw) ? raw : 'image/jpeg';

    const img = await I.decodeImage(item.file);
    try {
      if (!item.thumbSrc) item.thumbSrc = makeThumb(img);
      item.w = img.width;
      item.h = img.height;
      const canvas = I.drawImageToCanvas(img, img.width, img.height, {
        background: outType === 'image/jpeg' ? '#ffffff' : null
      });
      const blob = await I.canvasToBlob(canvas, outType, outType === 'image/png' ? undefined : 0.92);
      const after = await I.readMeta(blob);
      return {
        blob: blob,
        name: I.fileNameFor(item.name, outType),
        after: after,
        clean: !I.metaLeaks(after)
      };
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
    (async function loop() {
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (token !== state.runToken) return;
        if (state.items.indexOf(item) < 0) { done++; continue; }
        item.status = 'working';
        updateRow(item);
        try {
          const out = await cleanOne(item);
          if (token !== state.runToken) return;
          item.blob = out.blob;
          item.outName = out.name;
          item.outSize = out.blob.size;
          item.clean = out.clean;
          item.afterLabels = metaLabels(out.after);
          item.afterTags = out.after.tagCount;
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
    })();
  }

  let timer = null;
  function scheduleRun() {
    clearTimeout(timer);
    timer = setTimeout(startRun, 280);
  }

  async function readItemMeta(item) {
    item.status = 'reading';
    updateRow(item);
    try {
      item.before = await I.readMeta(item.file);
      item.labels = metaLabels(item.before);
    } catch (e) {
      item.before = null;
      item.labels = [];
    }
    item.status = 'waiting';
    updateRow(item);
  }

  function addFiles(files) {
    const added = [];
    files.forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = {
        id: ++state.seq, file: file, name: file.name, origSize: file.size,
        status: 'reading', thumbSrc: null, labels: [], before: null,
        clean: false, afterLabels: [], afterTags: 0
      };
      state.items.push(item);
      mountRow(item);
      added.push(readItemMeta(item));
    });
    refresh();
    if (sort) sort.apply();
    Promise.all(added).then(scheduleRun);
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

  els.format.addEventListener('change', function () {
    state.type = els.format.value;
    scheduleRun();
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
    const original = els.zip.textContent;
    els.zip.textContent = t('common.zip.making');
    try {
      const used = {};
      const entries = done.map(function (x) {
        return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob };
      });
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'filefeather-exif-clean.zip');
      I.toast(t('common.zip.created'));
    } catch (err) {
      I.toast(t('common.zip.failed'), true);
    } finally {
      els.zip.textContent = original;
      els.zip.disabled = false;
    }
  });

  refresh();
})();
