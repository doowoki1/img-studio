/* FileFeather — 제출용 파이프라인
   1) 리사이즈(긴 변 최대) → 2) 목표 용량 압축(품질 이진 탐색) → 3) EXIF 메타데이터 제거
   Canvas 재인코딩만으로 결과를 만들기 때문에 메타데이터는 파일에 남지 않는다.
   처리 후 결과 파일을 다시 검사해 남은 흔적이 0건인지 화면에 표시한다. */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const PRESETS = {
    doc: { maxPx: 1200, mode: 'target', targetKb: 200 },
    shop: { maxPx: 1000, mode: 'target', targetKb: 500 },
    web: { maxPx: 1600, mode: 'target', targetKb: 100 },
    custom: null
  };

  const state = {
    items: [],
    seq: 0,
    preset: 'doc',
    mode: 'target',
    quality: 0.82,
    targetKb: 200,
    allowResize: true,
    maxPx: 1200,
    type: 'image/jpeg',
    runToken: 0
  };

  const els = {
    presets: $('#presets'),
    maxPx: $('#max-px'),
    maxPxVal: $('#max-px-val'),
    maxFlag: $('#max-flag'),
    maxPresets: $('#max-presets'),
    segBtns: I.$$('.seg-btn'),
    modeQuality: $('#mode-quality'),
    modeTarget: $('#mode-target'),
    quality: $('#quality'),
    qualityVal: $('#quality-val'),
    qualityNote: $('#quality-note'),
    targetPresets: $('#target-presets'),
    targetKb: $('#target-kb'),
    targetVal: $('#target-val'),
    targetNote: $('#target-note'),
    targetFlag: $('#target-flag'),
    allowResize: $('#allow-resize'),
    format: $('#format'),
    reset: $('#reset'),
    drop: $('#drop'),
    progress: $('#progress'),
    notice: $('#notice'),
    kpi: $('#kpi'),
    kpiBefore: $('#kpi-before'),
    kpiAfter: $('#kpi-after'),
    kpiSave: $('#kpi-save'),
    kpiExif: $('#kpi-exif'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
    sumSave: $('#sum-save'),
    zip: $('#zip'),
    rows: $('#rows'),
    empty: $('#empty')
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

  function targetLabel(kb) {
    return kb >= 1024 && kb % 1024 === 0 ? (kb / 1024) + 'MB' : Math.round(kb) + 'KB';
  }

  function qualityNote(q) {
    const pct = Math.round(q * 100);
    let key = 'pipeline.q60';
    if (pct >= 95) key = 'pipeline.q95';
    else if (pct >= 85) key = 'pipeline.q85';
    else if (pct >= 75) key = 'pipeline.q75';
    return t('pipeline.qualityNote', { pct: pct, note: t(key) });
  }

  function makeThumb(img) {
    const size = 96;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  /* ── 설정 UI ─────────────────────────────────────── */
  function setPreset(name, opts) {
    const keep = opts && opts.keepValues;
    state.preset = name;
    const p = PRESETS[name];
    if (p && !keep) {
      state.maxPx = p.maxPx;
      state.mode = p.mode;
      state.targetKb = p.targetKb;
    }
    syncUi();
    if (!keep) scheduleRun();
  }

  function setMode(mode) {
    state.mode = mode === 'quality' ? 'quality' : 'target';
    state.preset = 'custom';
    syncUi();
    scheduleRun();
  }

  function setMaxPx(px) {
    state.maxPx = Math.max(0, Math.min(8000, Math.round(px)));
    state.preset = 'custom';
    syncUi();
    scheduleRun();
  }

  function setTargetKb(kb) {
    state.targetKb = Math.min(40960, Math.max(10, Math.round(kb)));
    state.preset = 'custom';
    syncUi();
    scheduleRun();
  }

  function syncUi() {
    /* 프리셋 */
    if (els.presets) {
      I.$$('.preset', els.presets).forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.preset === state.preset ? 'true' : 'false');
      });
    }
    /* 리사이즈 */
    if (els.maxPxVal) els.maxPxVal.textContent = state.maxPx > 0 ? state.maxPx + ' px' : t('pipeline.resize.original');
    if (els.maxFlag) els.maxFlag.textContent = state.maxPx > 0 ? state.maxPx + 'px' : t('pipeline.resize.originalShort');
    if (els.maxPx) {
      els.maxPx.value = String(state.maxPx > 0 ? state.maxPx : 4000);
      els.maxPx.disabled = state.maxPx === 0;
    }
    if (els.maxPresets) {
      I.$$('.chip', els.maxPresets).forEach(function (chip) {
        chip.setAttribute('aria-pressed', Number(chip.dataset.px) === state.maxPx ? 'true' : 'false');
      });
    }
    /* 압축 방식 */
    els.segBtns.forEach(function (b) {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    els.modeQuality.hidden = state.mode !== 'quality';
    els.modeTarget.hidden = state.mode !== 'target';
    /* 목표 용량 */
    if (els.targetVal) els.targetVal.textContent = targetLabel(state.targetKb);
    if (els.targetFlag) els.targetFlag.textContent = state.mode === 'target' ? targetLabel(state.targetKb) : Math.round(state.quality * 100) + '%';
    if (els.targetKb && els.targetKb.value !== String(state.targetKb)) els.targetKb.value = String(state.targetKb);
    if (els.targetPresets) {
      I.$$('.chip', els.targetPresets).forEach(function (chip) {
        chip.setAttribute('aria-pressed', Number(chip.dataset.kb) === state.targetKb ? 'true' : 'false');
      });
    }
    if (els.targetNote) {
      els.targetNote.textContent = t('pipeline.target.note', { target: targetLabel(state.targetKb) });
    }
    /* 품질 */
    if (els.quality) els.quality.value = String(Math.round(state.quality * 100));
    if (els.qualityVal) els.qualityVal.textContent = Math.round(state.quality * 100) + '%';
    if (els.qualityNote) els.qualityNote.textContent = qualityNote(state.quality);
  }

  /* ── 결과 행 ─────────────────────────────────────── */
  function metaLabel(m) {
    if (!m) return '';
    const parts = [];
    if (m.gps) parts.push(t('pipeline.meta.gps'));
    if (m.camera) parts.push(t('pipeline.meta.camera'));
    if (m.datetime) parts.push(t('pipeline.meta.datetime'));
    if (m.xmp) parts.push(t('pipeline.meta.xmp'));
    if (m.iptc) parts.push(t('pipeline.meta.iptc'));
    if (m.comment) parts.push(t('pipeline.meta.comment'));
    if (!parts.length && m.exif) parts.push(t('pipeline.meta.exif'));
    return parts.join(' · ');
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
    const sub = el('div', 'sub', t('common.row.preparing'));
    const sub2 = el('div', 'sub meta-line');
    meta.appendChild(name);
    meta.appendChild(sub);
    meta.appendChild(sub2);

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

    item.el = { row: row, thumb: thumb, sub: sub, sub2: sub2, dl: dl };

    del.addEventListener('click', function () {
      state.items = state.items.filter(function (x) { return x !== item; });
      if (item.thumbSrc) item.thumbSrc = null;
      row.remove();
      refresh();
    });
    dl.addEventListener('click', function () {
      if (item.blob) I.downloadBlob(item.blob, item.outName);
    });

    if (els.empty) els.empty.hidden = true;
  }

  function badge(cls, text) {
    return el('span', 'tag ' + cls, text);
  }

  function updateRow(item) {
    if (!item.el) return;
    if (item.thumbSrc && !item.el.thumb.src) item.el.thumb.src = item.thumbSrc;
    const sub = item.el.sub;
    const sub2 = item.el.sub2;
    sub.textContent = '';
    sub2.textContent = '';

    if (item.status === 'error') {
      sub.appendChild(el('span', null, t('common.row.failed', { error: item.error || t('common.error.unknown') })));
      item.el.dl.disabled = true;
      return;
    }
    if (item.status === 'working' || !item.blob) {
      sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' · ' + t('common.working.short')));
      item.el.dl.disabled = true;
      return;
    }

    /* 1줄: 크기 비교 + 목표 달성 + 감소율 */
    sub.appendChild(el('span', null, I.formatBytes(item.origSize) + ' → ' + I.formatBytes(item.outSize)));
    if (item.targetBytes) {
      const met = item.outSize <= item.targetBytes;
      sub.appendChild(badge(met ? 'tag-ok' : 'tag-warn',
        met ? t('pipeline.row.targetMet', { size: I.formatBytes(item.targetBytes) }) : t('pipeline.row.targetOver')));
    }
    const pct = I.formatPercent(item.origSize, item.outSize);
    if (pct >= 0) sub.appendChild(el('span', 'save', t('common.percent.decrease', { pct: pct })));
    else sub.appendChild(el('span', 'grow', t('common.percent.increase', { pct: Math.abs(pct) })));

    /* 2줄: 해상도 + 메타데이터 전후 */
    if (item.width && item.height) {
      sub2.appendChild(el('span', null,
        t('pipeline.row.dims', { w: item.width, h: item.height }) +
        (item.srcW ? ' (' + item.srcW + '×' + item.srcH + ')' : '')));
    }
    if (item.metaAfter && I.metaLeaks(item.metaAfter)) {
      sub2.appendChild(badge('tag-warn', t('pipeline.meta.afterLeft', { list: metaLabel(item.metaAfter) })));
    } else {
      sub2.appendChild(badge('tag-ok', t('pipeline.meta.afterClean')));
    }
    const beforeLabel = metaLabel(item.metaBefore);
    if (beforeLabel) {
      sub2.appendChild(el('span', null, t('pipeline.meta.before', { list: beforeLabel })));
    } else {
      sub2.appendChild(badge('tag-muted', t('pipeline.meta.none')));
    }

    item.el.dl.disabled = false;
    item.el.dl.textContent = t('common.btn.download');
  }

  /* ── 처리 ─────────────────────────────────────────── */
  function encodeAt(canvas, type, q) {
    const quality = (type === 'image/jpeg' || type === 'image/webp') ? q : undefined;
    return I.canvasToBlob(canvas, type, quality);
  }

  /* 목표 이하이면서 가장 높은 품질을 이진 탐색 */
  async function searchQuality(canvas, type, targetBytes) {
    let lo = 0.1;
    let hi = 0.96;
    let best = null;
    const first = await encodeAt(canvas, type, 0.82);
    if (first.size <= targetBytes) { best = { blob: first, q: 0.82 }; lo = 0.82; }
    else hi = 0.82;
    for (let i = 0; i < 6; i++) {
      const q = Math.round(((lo + hi) / 2) * 100) / 100;
      if (q <= lo || q >= hi) break;
      const blob = await encodeAt(canvas, type, q);
      if (blob.size <= targetBytes) { best = { blob: blob, q: q }; lo = q; }
      else hi = q;
      if (best && targetBytes - best.blob.size < targetBytes * 0.025) break;
    }
    if (best) return best;
    /* 아주 낮은 품질에서도 안 되면 마지막으로 한 번 더 시도 */
    const floor = await encodeAt(canvas, type, lo);
    if (floor.size <= targetBytes) return { blob: floor, q: lo };
    return null;
  }

  async function processItem(item) {
    const img = await I.decodeImage(item.file);
    try {
      item.srcW = img.width;
      item.srcH = img.height;
      if (!item.thumbSrc) item.thumbSrc = makeThumb(img);
      item.metaBefore = await I.readMeta(item.file);

      const longSide = Math.max(img.width, img.height);
      const baseScale = (state.maxPx > 0 && longSide > state.maxPx) ? state.maxPx / longSide : 1;
      const baseW = Math.max(1, Math.round(img.width * baseScale));
      const baseH = Math.max(1, Math.round(img.height * baseScale));

      const type = I.supportsType(state.type) ? state.type : 'image/jpeg';
      const tunable = type !== 'image/png';
      const target = state.mode === 'target' ? Math.round(state.targetKb * 1024) : 0;
      const steps = (state.mode === 'target' && state.allowResize)
        ? [1, 0.85, 0.72, 0.6, 0.5, 0.4, 0.3, 0.22]
        : [1];

      let out = null;
      for (let s = 0; s < steps.length; s++) {
        const scale = steps[s];
        const w = Math.max(1, Math.round(baseW * scale));
        const h = Math.max(1, Math.round(baseH * scale));
        const canvas = I.drawImageToCanvas(img, w, h, {
          background: type === 'image/jpeg' ? '#ffffff' : null
        });
        if (state.mode === 'target') {
          let hit = null;
          if (tunable) {
            hit = await searchQuality(canvas, type, target);
          } else {
            const blob = await encodeAt(canvas, type);
            if (blob.size <= target) hit = { blob: blob, q: 1 };
          }
          if (hit) { out = { blob: hit.blob, w: w, h: h, q: hit.q }; break; }
        } else {
          const blob = await encodeAt(canvas, type, state.quality);
          out = { blob: blob, w: w, h: h, q: state.quality };
          break;
        }
      }
      if (!out) throw new Error(t('pipeline.error.target', { target: targetLabel(state.targetKb) }));

      item.blob = out.blob;
      item.outSize = out.blob.size;
      item.width = out.w;
      item.height = out.h;
      item.outName = I.fileNameFor(item.name, type);
      item.targetBytes = target;
      item.metaAfter = await I.readMeta(out.blob);
      return true;
    } finally {
      img.release();
    }
  }

  async function run() {
    const token = ++state.runToken;
    const list = state.items.slice();
    if (!list.length) { showProgress(false); refresh(); return; }

    showProgress(true, 0);
    /* 새 설정으로 다시 돌 때, 처리 전 줄에 이전 결과가 남아 보이지 않도록 먼저 비운다 */
    list.forEach(function (it) {
      it.status = 'working';
      it.blob = null;
      it.metaAfter = null;
      updateRow(it);
    });
    refresh();
    let done = 0;
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      item.status = 'working';
      item.blob = null;
      updateRow(item);
      try {
        await processItem(item);
        if (token !== state.runToken) return;
        item.status = 'done';
        item.error = '';
      } catch (err) {
        if (token !== state.runToken) return;
        item.status = 'error';
        item.error = (err && err.message) ? err.message : String(err);
        failed++;
      }
      done++;
      updateRow(item);
      showProgress(true, done / list.length);
      refresh();
    }
    if (token === state.runToken) {
      showProgress(false);
      refresh();
      if (failed) showNotice(t('pipeline.notice.failed', { count: failed }));
      else hideNotice();
    }
  }

  let timer = null;
  function scheduleRun() {
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  function showNotice(text) {
    if (!els.notice) return;
    els.notice.textContent = text;
    els.notice.hidden = false;
  }
  function hideNotice() {
    if (els.notice) els.notice.hidden = true;
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!state.items.length) {
      if (els.summary) els.summary.hidden = true;
      if (els.kpi) els.kpi.hidden = true;
      if (els.empty) els.empty.hidden = false;
      if (sort) sort.setCount(0);
      return;
    }
    if (els.empty) els.empty.hidden = true;
    if (sort) sort.setCount(state.items.length);

    let before = 0;
    let after = 0;
    let cleaned = 0;
    done.forEach(function (x) {
      before += x.origSize;
      after += x.outSize;
      if (!I.metaLeaks(x.metaAfter)) cleaned++;
    });

    if (els.kpi) {
      els.kpi.hidden = false;
      els.kpiBefore.textContent = I.formatBytes(before);
      els.kpiAfter.textContent = I.formatBytes(after);
      const pct = before ? Math.round((1 - after / before) * 100) : 0;
      els.kpiSave.textContent = pct > 0 ? t('common.percent.decrease', { pct: pct }) : t('pipeline.sum.noSave');
      els.kpiExif.textContent = t('pipeline.kpi.exif', { n: cleaned, total: done.length });
    }

    if (els.summary) {
      els.summary.hidden = false;
      els.sumCount.textContent = String(done.length);
      els.sumBefore.textContent = I.formatBytes(before);
      els.sumAfter.textContent = I.formatBytes(after);
      const pct = before ? Math.round((1 - after / before) * 100) : 0;
      els.sumSave.textContent = pct > 0 ? t('common.percent.decrease', { pct: pct }) : t('pipeline.sum.noSave');
      els.zip.disabled = done.length === 0;
      els.zip.textContent = done.length > 1 ? t('common.zipAll', { count: done.length }) : t('common.zipOne');
    }
  }

  /* ── 파일 받기 ───────────────────────────────────── */
  function addFiles(files) {
    files.forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        zipPath: file.imfZipPath || '',
        origSize: file.size,
        status: 'waiting',
        thumbSrc: null,
        blob: null,
        metaBefore: null,
        metaAfter: null
      };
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

  /* ── 이벤트 ──────────────────────────────────────── */
  if (els.presets) {
    I.$$('.preset', els.presets).forEach(function (b) {
      b.addEventListener('click', function () {
        const name = b.dataset.preset;
        if (name === 'custom') { state.preset = 'custom'; syncUi(); return; }
        setPreset(name);
        I.toast(t('pipeline.toast.preset', { name: b.querySelector('strong').textContent }));
      });
    });
  }

  if (els.maxPresets) {
    I.$$('.chip', els.maxPresets).forEach(function (chip) {
      chip.addEventListener('click', function () { setMaxPx(Number(chip.dataset.px)); });
    });
  }

  if (els.maxPx) {
    els.maxPx.addEventListener('input', function () {
      const v = parseInt(els.maxPx.value, 10);
      if (isFinite(v) && v > 0) setMaxPx(v);
    });
  }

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
        state.preset = 'custom';
        syncUi();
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

  if (els.quality) {
    els.quality.addEventListener('input', function () {
      state.quality = Math.round(parseInt(els.quality.value, 10)) / 100;
      state.preset = 'custom';
      syncUi();
      scheduleRun();
    });
  }

  if (els.format) {
    els.format.addEventListener('change', function () {
      state.type = els.format.value;
      scheduleRun();
    });
  }

  if (els.reset) {
    els.reset.addEventListener('click', function () {
      state.items.forEach(function (item) { if (item.el) item.el.row.remove(); });
      state.items = [];
      state.runToken++;
      hideNotice();
      refresh();
    });
  }

  if (els.zip) {
    els.zip.addEventListener('click', async function () {
      const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
      if (!done.length) return;
      if (done.length === 1) {
        I.downloadBlob(done[0].blob, done[0].outName);
        return;
      }
      els.zip.disabled = true;
      const original = els.zip.textContent;
      els.zip.textContent = t('common.zip.making');
      try {
        const used = {};
        const entries = done.map(function (x) {
          return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob };
        });
        const zipBlob = await I.buildZip(entries);
        I.downloadBlob(zipBlob, 'filefeather-submit.zip');
        I.toast(t('common.zip.created'));
      } catch (err) {
        I.toast(t('common.zip.failedDetail', { error: err && err.message ? err.message : err }), true);
      } finally {
        els.zip.textContent = original;
        els.zip.disabled = false;
      }
    });
  }

  syncUi();
  refresh();
})();
