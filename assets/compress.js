/* 이미지 압축 */
(function () {
  'use strict';
  const I = window.IMS;
  const $ = I.$;

  const state = {
    items: [],
    seq: 0,
    mode: 'quality',
    quality: 0.8,
    targetKb: 100,
    allowResize: true,
    type: 'keep',
    runToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    quality: $('#quality'),
    qualityVal: $('#quality-val'),
    qualityNote: $('#quality-note'),
    modeQuality: $('#mode-quality'),
    modeTarget: $('#mode-target'),
    segBtns: I.$$('.seg-btn'),
    targetPresets: $('#target-presets'),
    targetKb: $('#target-kb'),
    targetVal: $('#target-val'),
    targetNote: $('#target-note'),
    allowResize: $('#allow-resize'),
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
    notice: $('#notice'),
    compare: $('#compare'),
    cmpTitle: $('#cmp-title'),
    cmpGrid: $('#cmp-grid'),
    cmpOrig: $('#cmp-orig'),
    cmpOut: $('#cmp-out'),
    cmpOrigMeta: $('#cmp-orig-meta'),
    cmpOutMeta: $('#cmp-out-meta'),
    cmpZoom: $('#cmp-zoom'),
    cmpDl: $('#cmp-dl'),
    cmpClose: $('#cmp-close'),
    cmpClose2: $('#cmp-close2')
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

  /* 구간별 안내는 숫자를 고정하지 않고 실제 선택 퍼센트를 앞에 붙인다 */
  const QUALITY_NOTES = [
    [95, '인쇄·원본 보관에 좋습니다. 용량 감소는 작습니다.'],
    [85, '화질 손실이 거의 없습니다. 보관용으로 좋습니다.'],
    [75, '웹·앱 업로드에 충분한 품질입니다. 대부분 눈으로 구분하기 어렵습니다.'],
    [60, '눈에 띄게 가벼워집니다. 썸네일·미리보기에 적합합니다.'],
    [0, '용량은 크게 줄지만 화질 저하가 보일 수 있습니다. 아래 비교로 확인하세요.']
  ];

  function qualityNote(q) {
    const pct = Math.round(q * 100);
    for (let i = 0; i < QUALITY_NOTES.length; i++) {
      if (pct >= QUALITY_NOTES[i][0]) return pct + '% — ' + QUALITY_NOTES[i][1];
    }
    return '';
  }

  function makeThumb(img) {
    const size = 96;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height);
    const sx = (img.width - s) / 2;
    const sy = (img.height - s) / 2;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.src, sx, sy, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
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
    thumb.style.cursor = 'zoom-in';
    thumb.title = '원본과 비교';
    thumb.addEventListener('click', function () {
      if (item.blob) openCompare(item);
    });

    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', '준비 중…');
    meta.appendChild(name);
    meta.appendChild(sub);

    const actions = el('div', 'actions');
    const cmp = el('button', 'btn btn-ghost btn-sm', '비교');
    cmp.type = 'button';
    cmp.disabled = true;
    cmp.title = '원본과 압축 결과를 나란히 비교';
    const dl = el('button', 'btn btn-ghost btn-sm', '다운로드');
    dl.type = 'button';
    dl.disabled = true;
    const del = el('button', 'btn btn-ghost btn-sm', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', item.name + ' 목록에서 빼기');
    actions.appendChild(cmp);
    actions.appendChild(dl);
    actions.appendChild(del);

    row.appendChild(thumb);
    row.appendChild(meta);
    row.appendChild(actions);
    els.rows.appendChild(row);

    item.el = { row: row, thumb: thumb, sub: sub, dl: dl, cmp: cmp };

    del.addEventListener('click', function () {
      state.items = state.items.filter(function (x) { return x !== item; });
      row.remove();
      refresh();
    });

    cmp.addEventListener('click', function () {
      if (item.blob) openCompare(item);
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
      item.el.cmp.disabled = true;
      return;
    }
    if (item.status === 'working' || !item.blob) {
      sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' · 처리 중…'));
      item.el.dl.disabled = true;
      item.el.cmp.disabled = true;
      return;
    }

    sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' → ' + I.formatBytes(item.outSize)));

    if (item.kept) {
      sub.appendChild(el('span', 'save', item.targetBytes ? '이미 목표 이하 (원본 유지)' : '이미 최적 (원본 유지)'));
    } else if (item.targetBytes) {
      const met = item.outSize <= item.targetBytes;
      sub.appendChild(el('span', met ? 'save' : 'grow',
        met ? '목표 ' + I.formatBytes(item.targetBytes) + ' 이하' : '목표 초과 — 목표를 올리거나 해상도 줄이기를 켜 주세요'));
    } else {
      const pct = I.formatPercent(item.origSize, item.outSize);
      if (pct >= 0) sub.appendChild(el('span', 'save', pct + '% 감소'));
      else sub.appendChild(el('span', 'grow', Math.abs(pct) + '% 증가 · 다른 형식을 권장'));
    }

    if (item.targetBytes && item.detail) {
      sub.appendChild(el('span', null, '· ' + item.detail));
    }

    if (item.outName && item.outName !== item.name) {
      sub.appendChild(el('span', null, '· ' + item.outName));
    }

    item.el.dl.disabled = false;
    item.el.dl.textContent = item.kept ? '원본 받기' : '다운로드';
    item.el.cmp.disabled = false;
  }

  /* ── 원본 · 결과 비교 모달 ──────────────────────── */
  const compare = { item: null, urlOrig: '', urlOut: '' };

  function openCompare(item) {
    if (!item || !item.blob) return;
    closeCompare(true);
    compare.item = item;
    try { compare.urlOrig = URL.createObjectURL(item.file); } catch (e) { compare.urlOrig = ''; }
    try { compare.urlOut = URL.createObjectURL(item.blob); } catch (e) { compare.urlOut = ''; }
    els.cmpOrig.src = compare.urlOrig;
    els.cmpOut.src = compare.urlOut;
    els.cmpTitle.textContent = item.name + ' — 원본 · 압축 결과 비교';
    els.cmpOrigMeta.textContent = I.formatBytes(item.origSize) +
      (item.width ? ' · ' + item.width + '×' + item.height : '');
    if (item.kept) {
      els.cmpOutMeta.textContent = '원본 그대로 (이미 최적)';
    } else {
      const pct = I.formatPercent(item.origSize, item.outSize);
      els.cmpOutMeta.textContent = I.formatBytes(item.outSize) + ' · ' +
        (pct >= 0 ? pct + '% 감소' : Math.abs(pct) + '% 증가');
    }
    els.cmpZoom.checked = false;
    els.cmpGrid.classList.remove('is-zoom');
    els.cmpDl.disabled = false;
    els.compare.hidden = false;
    document.body.style.overflow = 'hidden';
    try { els.cmpClose.focus(); } catch (e) { }
  }

  function closeCompare(keepBody) {
    if (!els.compare || els.compare.hidden) {
      if (!keepBody) return;
    }
    els.compare.hidden = true;
    if (!keepBody) document.body.style.overflow = '';
    els.cmpOrig.removeAttribute('src');
    els.cmpOut.removeAttribute('src');
    if (compare.urlOrig) { try { URL.revokeObjectURL(compare.urlOrig); } catch (e) { } compare.urlOrig = ''; }
    if (compare.urlOut) { try { URL.revokeObjectURL(compare.urlOut); } catch (e) { } compare.urlOut = ''; }
    compare.item = null;
  }

  if (els.compare) {
    els.cmpClose.addEventListener('click', function () { closeCompare(); });
    els.cmpClose2.addEventListener('click', function () { closeCompare(); });
    els.compare.addEventListener('click', function (e) {
      if (e.target === els.compare) closeCompare();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !els.compare.hidden) closeCompare();
    });
    els.cmpZoom.addEventListener('change', function () {
      els.cmpGrid.classList.toggle('is-zoom', els.cmpZoom.checked);
    });
    els.cmpDl.addEventListener('click', function () {
      if (compare.item && compare.item.blob) I.downloadBlob(compare.item.blob, compare.item.outName);
    });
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
      item.width = img.width;
      item.height = img.height;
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

  /* ── 목표 용량 모드 ────────────────────────────── */
  function targetLabel(kb) {
    return kb >= 1024 && kb % 1024 === 0 ? (kb / 1024) + 'MB' : Math.round(kb) + 'KB';
  }

  function targetTypeFor(item) {
    if (state.type !== 'keep') return state.type;
    const src = String(item.file.type || '').toLowerCase();
    if (src === 'image/jpeg' || src === 'image/webp') return src;
    if (I.supportsType('image/webp')) return 'image/webp';
    return 'image/jpeg';
  }

  function encodeAt(canvas, type, q) {
    const quality = (type === 'image/jpeg' || type === 'image/webp') ? q : undefined;
    return I.canvasToBlob(canvas, type, quality);
  }

  /* 품질을 이진 탐색해 목표 이하이면서 가장 높은 품질을 찾는다 */
  async function searchQuality(canvas, type, targetBytes, hint) {
    let lo = 0.12;
    let hi = 0.98;
    let best = null;
    const first = await encodeAt(canvas, type, hint);
    if (first.size <= targetBytes) { best = { blob: first, q: hint }; lo = hint; }
    else { hi = hint; }
    for (let i = 0; i < 5; i++) {
      const q = Math.round(((lo + hi) / 2) * 100) / 100;
      if (q <= lo || q >= hi) break;
      const blob = await encodeAt(canvas, type, q);
      if (blob.size <= targetBytes) { best = { blob: blob, q: q }; lo = q; }
      else hi = q;
      if (best && targetBytes - best.blob.size < targetBytes * 0.03) break;
    }
    return best;
  }

  async function compressToTarget(item) {
    const targetBytes = Math.round(state.targetKb * 1024);
    const img = await I.decodeImage(item.file);
    try {
      item.width = img.width;
      item.height = img.height;
      if (!item.thumbSrc) item.thumbSrc = makeThumb(img);

      /* 이미 목표보다 작으면 원본을 그대로 준다 */
      if (item.file.size <= targetBytes) {
        return {
          blob: item.file, name: item.name, type: item.file.type, kept: true, targetBytes: targetBytes,
          detail: '원본 ' + I.formatBytes(item.file.size) + ' ≤ 목표 ' + targetLabel(state.targetKb)
        };
      }

      const type = targetTypeFor(item);
      const tunable = type !== 'image/png';
      const scales = state.allowResize ? [1, 0.8, 0.62, 0.48, 0.36, 0.27, 0.2, 0.14] : [1];

      for (let s = 0; s < scales.length; s++) {
        const scale = scales[s];
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = I.drawImageToCanvas(img, w, h, {
          background: type === 'image/jpeg' ? '#ffffff' : null
        });
        let hit = null;
        if (tunable) {
          hit = await searchQuality(canvas, type, targetBytes, 0.82);
        } else {
          const blob = await encodeAt(canvas, type);
          if (blob.size <= targetBytes) hit = { blob: blob, q: 1 };
        }
        if (hit) {
          const resized = scale < 1;
          const detail = tunable
            ? '품질 ' + Math.round(hit.q * 100) + '%' + (resized ? ' · ' + w + '×' + h : '')
            : (resized ? w + '×' + h : '무손실');
          return {
            blob: hit.blob,
            name: I.baseName(item.name) + '-' + targetLabel(state.targetKb).toLowerCase() + '.' + I.mimeExt(type),
            type: type,
            kept: false,
            targetBytes: targetBytes,
            detail: detail
          };
        }
      }
      throw new Error(targetLabel(state.targetKb) + '까지 줄이지 못했습니다. 해상도 줄이기를 켜거나 목표를 올려 주세요.');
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
        const out = state.mode === 'target' ? await compressToTarget(item) : await compressOne(item);
        if (token !== state.runToken) return;
        item.blob = out.blob;
        item.outName = out.name;
        item.outSize = out.blob.size;
        item.outType = out.type;
        item.kept = out.kept;
        item.targetBytes = out.targetBytes || 0;
        item.detail = out.detail || '';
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

  function addFiles(files) {
    files.forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        zipPath: file.imsZipPath || '',
        origSize: file.size,
        status: 'waiting',
        thumbSrc: null
      };
      state.items.push(item);
      mountRow(item);
    });
    refresh();
    scheduleRun();
  }

  /* ── 압축 방식 전환 ──────────────────────────── */
  function setMode(mode) {
    state.mode = mode === 'target' ? 'target' : 'quality';
    els.segBtns.forEach(function (b) {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    els.modeQuality.hidden = state.mode !== 'quality';
    els.modeTarget.hidden = state.mode !== 'target';
    state.items.forEach(function (item) {
      item.targetBytes = 0;
      item.detail = '';
      item.kept = false;
    });
    scheduleRun();
  }

  function setTargetKb(kb) {
    const v = Math.min(40960, Math.max(10, Math.round(kb)));
    state.targetKb = v;
    if (els.targetKb.value !== String(v)) els.targetKb.value = String(v);
    els.targetVal.textContent = targetLabel(v);
    if (els.targetNote) {
      els.targetNote.textContent = '품질을 자동으로 조절해 결과가 ' + targetLabel(v) +
        ' 이하가 되도록 맞춥니다. 목표를 지키기 위해 해상도를 줄인 경우 결과 목록에 표시됩니다.';
    }
    if (els.targetPresets) {
      I.$$('.chip', els.targetPresets).forEach(function (chip) {
        chip.setAttribute('aria-pressed', Number(chip.dataset.kb) === v ? 'true' : 'false');
      });
    }
    scheduleRun();
  }

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    I.toast('넘겨받은 사진 ' + files.length + '장으로 바로 시작합니다.');
  });

  els.segBtns.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });

  if (els.targetPresets) {
    I.$$('.chip', els.targetPresets).forEach(function (chip) {
      chip.addEventListener('click', function () { setTargetKb(Number(chip.dataset.kb)); });
    });
  }

  if (els.targetKb) {
    els.targetKb.addEventListener('change', function () {
      const v = parseFloat(els.targetKb.value);
      setTargetKb(isFinite(v) && v > 0 ? v : state.targetKb);
    });
    els.targetKb.addEventListener('input', function () {
      const v = parseFloat(els.targetKb.value);
      if (isFinite(v) && v >= 10) {
        state.targetKb = Math.round(v);
        els.targetVal.textContent = targetLabel(state.targetKb);
        if (els.targetPresets) {
          I.$$('.chip', els.targetPresets).forEach(function (chip) {
            chip.setAttribute('aria-pressed', Number(chip.dataset.kb) === state.targetKb ? 'true' : 'false');
          });
        }
        scheduleRun();
      }
    });
  }

  if (els.allowResize) {
    els.allowResize.addEventListener('change', function () {
      state.allowResize = !!els.allowResize.checked;
      scheduleRun();
    });
  }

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
        return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob };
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
