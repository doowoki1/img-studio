/* 이미지 압축 */
(function () {
  'use strict';
  const I = window.IMS;
  const $ = I.$;

  const state = {
    items: [],
    seq: 0,
    quality: 0.8,
    type: 'keep',
    runToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    quality: $('#quality'),
    qualityVal: $('#quality-val'),
    qualityNote: $('#quality-note'),
    format: $('#format'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
    sumSave: $('#sum-save'),
    zip: $('#zip'),
    progress: $('#progress'),
    notice: $('#notice')
  };

  if (!I.supportsType('image/webp')) {
    const opt = els.format.querySelector('option[value="image/webp"]');
    if (opt) opt.disabled = true;
  }

  function pickType(file) {
    if (file.type === 'image/png') return 'image/png';
    if (file.type === 'image/webp') return 'image/webp';
    if (file.type === 'image/jpeg') return 'image/jpeg';
    return 'image/png';
  }

  const QUALITY_NOTES = [
    [95, '95% 이상: 인쇄·원본 보관용. 용량 감소는 작습니다.'],
    [85, '85%: 화질 손실이 거의 없습니다. 보관용으로 좋습니다.'],
    [75, '75%: 웹·앱 업로드에 충분한 품질입니다.'],
    [60, '60%: 눈에 띄게 가벼워집니다. 썸네일·미리보기에 적합.'],
    [0, '50% 이하: 용량은 크게 줄지만 화질 저하가 보일 수 있습니다.']
  ];

  function qualityNote(q) {
    const pct = Math.round(q * 100);
    for (const [limit, text] of QUALITY_NOTES) if (pct >= limit) return text;
    return '';
  }

  function makeThumb(img) {
    const size = 96;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    const s = Math.min(img.width, img.height);
    const sx = (img.width - s) / 2;
    const sy = (img.height - s) / 2;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.src, sx, sy, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.75);
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function mountRow(item) {
    const row = el('div', 'row');
    row.dataset.id = String(item.id);

    const thumb = el('img', 'thumb');
    thumb.alt = '';
    thumb.loading = 'lazy';

    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', '준비 중…');
    meta.appendChild(name);
    meta.appendChild(sub);

    const actions = el('div', 'actions');
    const dl = el('button', 'btn btn-ghost btn-sm', '다운로드');
    dl.type = 'button';
    dl.disabled = true;
    const del = el('button', 'btn btn-ghost btn-sm', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', item.name + ' 목록에서 빼기');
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
      sub.appendChild(el('span', null, '처리할 수 없습니다: ' + (item.error || '알 수 없는 오류')));
      item.el.dl.disabled = true;
      return;
    }
    if (item.status === 'working' || !item.blob) {
      sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' · 처리 중…'));
      item.el.dl.disabled = true;
      return;
    }

    sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' → ' + I.formatBytes(item.outSize)));

    if (item.kept) {
      const badge = el('span', 'save', '이미 최적 (원본 유지)');
      sub.appendChild(badge);
    } else {
      const pct = I.formatPercent(item.origSize, item.outSize);
      if (pct >= 0) sub.appendChild(el('span', 'save', pct + '% 감소'));
      else sub.appendChild(el('span', 'grow', Math.abs(pct) + '% 증가 · 다른 형식을 권장'));
    }

    if (item.outName && item.outName !== item.name) {
      sub.appendChild(el('span', null, '· ' + item.outName));
    }

    item.el.dl.disabled = false;
    item.el.dl.textContent = item.kept ? '원본 받기' : '다운로드';
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done'; });
    if (!state.items.length) {
      els.summary.hidden = true;
      if (els.empty) els.empty.hidden = false;
      return;
    }
    if (els.empty) els.empty.hidden = true;
    els.summary.hidden = false;
    let before = 0, after = 0;
    done.forEach(function (x) { before += x.origSize; after += x.outSize; });
    els.sumCount.textContent = String(done.length);
    els.sumBefore.textContent = I.formatBytes(before);
    els.sumAfter.textContent = I.formatBytes(after);
    const pct = before ? Math.round((1 - after / before) * 100) : 0;
    els.sumSave.textContent = pct > 0 ? pct + '% 감소' : '감소 없음';
    els.zip.disabled = done.length === 0;
    els.zip.textContent = done.length > 1 ? 'ZIP으로 모두 받기 (' + done.length + ')' : '결과 받기';
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  async function compressOne(item) {
    const target = state.type === 'keep' ? pickType(item.file) : state.type;
    const type = I.supportsType(target) ? target : 'image/jpeg';
    const img = await I.decodeImage(item.file);
    try {
      if (!item.thumbSrc) item.thumbSrc = makeThumb(img);
      const canvas = I.drawImageToCanvas(img, img.width, img.height, {
        background: type === 'image/jpeg' ? '#ffffff' : null
      });
      const quality = (type === 'image/jpeg' || type === 'image/webp') ? state.quality : undefined;
      const blob = await I.canvasToBlob(canvas, type, quality);

      if (blob.size >= item.file.size && item.file.type === type) {
        return { blob: item.file, name: item.name, type: item.file.type, kept: true };
      }
      return {
        blob: blob,
        name: I.baseName(item.name) + '-compressed.' + I.mimeExt(type),
        type: type,
        kept: false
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
        const out = await compressOne(item);
        if (token !== state.runToken) return;
        item.blob = out.blob;
        item.outName = out.name;
        item.outSize = out.blob.size;
        item.outType = out.type;
        item.kept = out.kept;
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
    }
  }

  let timer = null;
  function scheduleRun() {
    clearTimeout(timer);
    timer = setTimeout(run, 160);
  }

  I.setupDropzone(els.drop, function (files) {
    files.forEach(function (file) {
      const item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        origSize: file.size,
        status: 'waiting',
        thumbSrc: null
      };
      state.items.push(item);
      mountRow(item);
    });
    refresh();
    scheduleRun();
  });

  els.quality.addEventListener('input', function () {
    state.quality = Math.round(parseInt(els.quality.value, 10)) / 100;
    els.qualityVal.textContent = Math.round(state.quality * 100) + '%';
    els.qualityNote.textContent = qualityNote(state.quality);
    scheduleRun();
  });

  els.format.addEventListener('change', function () {
    state.type = els.format.value;
    scheduleRun();
  });

  els.reset.addEventListener('click', function () {
    state.items.forEach(function (item) {
      item.blob = null;
      if (item.el) item.el.row.remove();
    });
    state.items = [];
    state.runToken++;
    refresh();
  });

  els.zip.addEventListener('click', async function () {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!done.length) return;
    if (done.length === 1) {
      I.downloadBlob(done[0].blob, done[0].outName);
      return;
    }
    els.zip.disabled = true;
    const original = els.zip.textContent;
    els.zip.textContent = 'ZIP 만드는 중…';
    try {
      const used = {};
      const entries = done.map(function (x) {
        return { name: I.uniqueName(x.outName, used), blob: x.blob };
      });
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'img-studio-compressed.zip');
      I.toast('ZIP 파일을 만들었습니다.');
    } catch (err) {
      I.toast('ZIP을 만들지 못했습니다: ' + (err && err.message ? err.message : err), true);
    } finally {
      els.zip.textContent = original;
      els.zip.disabled = false;
    }
  });

  els.qualityVal.textContent = '80%';
  els.qualityNote.textContent = qualityNote(0.8);
  refresh();
})();
