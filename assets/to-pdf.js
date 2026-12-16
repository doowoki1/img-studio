/* 사진 → PDF (브라우저에서 표준 PDF 1.4 직접 생성) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const A4 = { w: 595.28, h: 841.89 };
  const MARGIN = 28.35;          /* 10mm */
  const MAX_SIDE = 2400;         /* PDF에 넣을 사진의 긴 변 픽셀 */

  const state = {
    items: [],
    seq: 0,
    result: null,
    busy: false
  };

  const els = {
    drop: $('#drop'),
    pageSize: $('#page-size'),
    margin: $('#margin'),
    autoRotate: $('#auto-rotate'),
    reset: $('#reset'),
    clearAll: $('#clear-all'),
    list: $('#order-list'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumPages: $('#sum-pages'),
    sumSize: $('#sum-size'),
    make: $('#make'),
    progress: $('#progress'),
    result: $('#result'),
    resultName: $('#result-name'),
    resultMeta: $('#result-meta'),
    resultDl: $('#result-dl')
  };

  function num(v) {
    return String(Math.round(v * 100) / 100);
  }

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — PDF 페이지 순서도 이 배열을 따른다 */
  let sort = null;

  function asciiBytes(str) {
    const b = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i) & 0xff;
    return b;
  }

  /* pages: [{ jpeg: Uint8Array, iw, ih, pw, ph, dw, dh, dx, dy }] */
  function buildPdf(pages) {
    const parts = [];
    let len = 0;
    function push(bytes) { parts.push(bytes); len += bytes.length; }
    function pushStr(str) { push(asciiBytes(str)); }
    const offsets = {};
    function startObj(n) { offsets[n] = len; pushStr(n + ' 0 obj\n'); }

    pushStr('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

    const kids = [];
    for (let i = 0; i < pages.length; i++) kids.push((3 + 3 * i) + ' 0 R');

    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    startObj(2);
    pushStr('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages.length + ' >>\nendobj\n');

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pageNum = 3 + 3 * i;
      const contentNum = 4 + 3 * i;
      const imgNum = 5 + 3 * i;

      startObj(pageNum);
      pushStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(p.pw) + ' ' + num(p.ph) + '] ' +
        '/Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> /ProcSet [/PDF /ImageC] >> ' +
        '/Contents ' + contentNum + ' 0 R >>\nendobj\n');

      const cs = 'q\n' + num(p.dw) + ' 0 0 ' + num(p.dh) + ' ' + num(p.dx) + ' ' + num(p.dy) + ' cm\n/Im0 Do\nQ\n';
      startObj(contentNum);
      pushStr('<< /Length ' + cs.length + ' >>\nstream\n');
      pushStr(cs);
      pushStr('endstream\nendobj\n');

      startObj(imgNum);
      pushStr('<< /Type /XObject /Subtype /Image /Width ' + p.iw + ' /Height ' + p.ih +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n');
      push(p.jpeg);
      pushStr('\nendstream\nendobj\n');
    }

    const total = 2 + 3 * pages.length;
    const xrefStart = len;
    let xref = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (let n = 1; n <= total; n++) {
      const off = String(offsets[n] || 0);
      xref += ('0000000000'.slice(off.length) + off) + ' 00000 n \n';
    }
    pushStr(xref);
    pushStr('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF\n');

    return new Blob(parts, { type: 'application/pdf' });
  }

  function layout(imgW, imgH, mode, margin, rotate) {
    let pw, ph;
    if (mode === 'a4l') { pw = A4.h; ph = A4.w; }
    else if (mode === 'fit') {
      pw = imgW * 0.75;
      ph = imgH * 0.75;
    } else { pw = A4.w; ph = A4.h; }
    const maxBox = 1400;
    if (mode === 'fit') {
      const k = Math.min(1, maxBox / Math.max(pw, ph));
      pw *= k; ph *= k;
    }
    const m = margin === 'normal' ? MARGIN : 0;
    const boxW = Math.max(1, pw - m * 2);
    const boxH = Math.max(1, ph - m * 2);
    const s = Math.min(boxW / imgW, boxH / imgH);
    const dw = imgW * s;
    const dh = imgH * s;
    return {
      pw: pw, ph: ph,
      dw: dw, dh: dh,
      dx: (pw - dw) / 2,
      dy: (ph - dh) / 2
    };
  }

  async function pageFromItem(item, opts) {
    const img = await I.decodeImage(item.file);
    try {
      const cap = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const cw = Math.max(1, Math.round(img.width * cap));
      const ch = Math.max(1, Math.round(img.height * cap));
      const landscapePage = opts.mode === 'a4l';
      const rotate = opts.autoRotate && landscapePage && ch > cw;

      const canvas = I.makeCanvas(rotate ? ch : cw, rotate ? cw : ch);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (rotate) {
        ctx.translate(canvas.width, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.drawImage(img.src, 0, 0, cw, ch);

      const blob = await I.canvasToBlob(canvas, 'image/jpeg', 0.9);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const iw = canvas.width;
      const ih = canvas.height;
      canvas.width = canvas.height = 0;

      const box = layout(iw, ih, opts.mode, opts.margin, rotate);
      box.jpeg = bytes;
      box.iw = iw;
      box.ih = ih;
      return box;
    } finally {
      img.release();
    }
  }

  /* ── 목록 ──────────────────────────────────────── */
  function thumbEl(item) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    if (item.thumb) img.src = item.thumb;
    return img;
  }

  function render() {
    if (!els.list) return;
    const scrollY = window.scrollY;
    els.list.textContent = '';
    if (!state.items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = t('pdf.empty');
      els.list.appendChild(empty);
      els.summary.hidden = true;
      if (sort) sort.setCount(0);
      return;
    }
    if (sort) sort.setCount(state.items.length);
    state.items.forEach(function (item, index) {
      const row = document.createElement('div');
      row.className = 'order-item';
      const seq = document.createElement('span');
      seq.className = 'num';
      seq.textContent = String(index + 1);
      const img = thumbEl(item);
      const meta = document.createElement('div');
      meta.className = 'meta';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = item.name;
      name.title = item.name;
      const sub = document.createElement('div');
      sub.className = 'sub';
      sub.textContent = (item.width ? item.width + '×' + item.height + ' · ' : '') + I.formatBytes(item.size);
      meta.appendChild(name);
      meta.appendChild(sub);

      const mv = document.createElement('div');
      mv.className = 'mv';
      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'icon-btn';
      up.textContent = '↑';
      up.setAttribute('aria-label', t('pdf.moveUp', { name: item.name }));
      up.disabled = index === 0;
      const down = document.createElement('button');
      down.type = 'button';
      down.className = 'icon-btn';
      down.textContent = '↓';
      down.setAttribute('aria-label', t('pdf.moveDown', { name: item.name }));
      down.disabled = index === state.items.length - 1;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.textContent = '✕';
      del.setAttribute('aria-label', t('pdf.removeAria', { name: item.name }));
      mv.appendChild(up);
      mv.appendChild(down);
      mv.appendChild(del);

      up.addEventListener('click', function () {
        if (index === 0) return;
        const arr = state.items;
        const tmp = arr[index - 1];
        arr[index - 1] = arr[index];
        arr[index] = tmp;
        invalidateResult();
        render();
      });
      down.addEventListener('click', function () {
        if (index === state.items.length - 1) return;
        const arr = state.items;
        const tmp = arr[index + 1];
        arr[index + 1] = arr[index];
        arr[index] = tmp;
        invalidateResult();
        render();
      });
      del.addEventListener('click', function () {
        state.items.splice(index, 1);
        invalidateResult();
        render();
      });

      row.appendChild(seq);
      row.appendChild(img);
      row.appendChild(meta);
      row.appendChild(mv);
      els.list.appendChild(row);
    });

    els.summary.hidden = false;
    els.sumCount.textContent = String(state.items.length);
    els.sumPages.textContent = String(state.items.length);
    const bytes = state.items.reduce(function (n, x) { return n + (x.size || 0); }, 0);
    els.sumSize.textContent = t('pdf.sumSize', { size: I.formatBytes(bytes) });
    els.make.disabled = state.busy;
    if (scrollY) window.scrollTo(0, scrollY);
  }

  function invalidateResult() {
    if (!state.result) return;
    state.result = null;
    els.result.hidden = true;
  }

  function showProgress(show, ratio) {
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  async function makeThumb(item) {
    try {
      const img = await I.decodeImage(item.file);
      try {
        const size = 96;
        const c = I.makeCanvas(size, size);
        const ctx = c.getContext('2d');
        const s = Math.min(img.width, img.height) || 1;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, size, size);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        item.width = img.width;
        item.height = img.height;
        item.thumb = c.toDataURL('image/jpeg', 0.8);
      } finally {
        img.release();
      }
    } catch (e) { /* 썸네일 실패는 무시 */ }
  }

  async function addFiles(files) {
    const list = Array.prototype.slice.call(files || []).filter(function (f) {
      if (I.isHeic(f)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return false; }
      return true;
    });
    if (!list.length) return;
    const start = state.items.length;
    list.forEach(function (file) {
      state.items.push({
        id: ++state.seq,
        file: file,
        name: file.name,
        zipPath: file.imfZipPath || '',
        size: file.size,
        thumb: ''
      });
    });
    invalidateResult();
    render();
    for (let i = start; i < state.items.length; i++) {
      await makeThumb(state.items[i]);
      if (i === state.items.length - 1 || (i - start) % 3 === 2) render();
    }
    render();
    if (sort) sort.apply();
  }

  sort = I.setupSortBar(els.list, function (mode) {
    state.items = I.sortItems(state.items, mode);
    invalidateResult();
    render();
  });

  async function generate() {
    if (state.busy || !state.items.length) return;
    state.busy = true;
    els.make.disabled = true;
    const label = els.make.textContent;
    els.make.textContent = t('pdf.making');
    showProgress(true, 0);
    const opts = {
      mode: els.pageSize.value,
      margin: els.margin.value,
      autoRotate: !!els.autoRotate.checked
    };
    const items = state.items.slice();
    try {
      const pages = [];
      for (let i = 0; i < items.length; i++) {
        pages.push(await pageFromItem(items[i], opts));
        showProgress(true, (i + 1) / items.length * 0.85);
      }
      const blob = buildPdf(pages);
      const base = I.baseName(items[0].name) || 'photos';
      const name = base + (items.length > 1 ? t('pdf.nameSuffix', { n: items.length - 1 }) : '') + '.pdf';
      state.result = { blob: blob, name: name };
      els.result.hidden = false;
      els.resultName.textContent = name;
      els.resultMeta.textContent = t('pdf.resultMeta', { pages: pages.length, size: I.formatBytes(blob.size) });
      showProgress(true, 1);
      I.downloadBlob(blob, name);
      I.toast(t('pdf.done', { pages: pages.length, size: I.formatBytes(blob.size) }));
    } catch (err) {
      I.toast(t('pdf.fail', { error: (err && err.message) ? err.message : err }), true);
      state.result = null;
      els.result.hidden = true;
    } finally {
      showProgress(false);
      state.busy = false;
      els.make.disabled = false;
      els.make.textContent = label;
    }
  }

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    I.toast(t('common.handoff.started', { count: files.length }));
  });

  els.make.addEventListener('click', generate);

  els.resultDl.addEventListener('click', function () {
    if (state.result) I.downloadBlob(state.result.blob, state.result.name);
  });

  function clearAll() {
    state.items = [];
    state.result = null;
    els.result.hidden = true;
    render();
  }

  els.reset.addEventListener('click', clearAll);
  els.clearAll.addEventListener('click', clearAll);
  els.pageSize.addEventListener('change', function () {
    invalidateResult();
    if (state.result === null && els.result) els.result.hidden = true;
  });
  els.margin.addEventListener('change', invalidateResult);
  els.autoRotate.addEventListener('change', invalidateResult);

  render();
})();
