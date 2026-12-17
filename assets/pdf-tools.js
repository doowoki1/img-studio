/* ImgFeather — PDF 도구 공통 도우미 (로컬 pdf-lib · pdf.js · fflate 사용)
   파일은 브라우저 안에서만 처리하고, 결과 파일 이름은 원본 이름을 유지한다(형식이 바뀔 때만 확장자 교체). */
(function () {
  'use strict';

  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const VERSION = '19';
  const PDF_RE = /\.pdf$/i;
  const IMG_RE = /\.(jpe?g|png|webp)$/i;
  const TEXT_RE = /\.(txt|csv|md|markdown|tsv)$/i;

  function hasPdfLib() { return !!(window.PDFLib && window.PDFLib.PDFDocument); }
  function hasPdfJs() { return !!window.pdfjsLib; }

  function ensureWorker() {
    if (window.pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js?v=' + VERSION;
    }
  }

  function errLoad() {
    return new Error(t('pdftool.error.load'));
  }

  async function readBytes(fileOrBytes) {
    if (fileOrBytes instanceof Blob) return new Uint8Array(await fileOrBytes.arrayBuffer());
    if (fileOrBytes instanceof ArrayBuffer) return new Uint8Array(fileOrBytes.slice(0));
    if (ArrayBuffer.isView(fileOrBytes)) return new Uint8Array(fileOrBytes.buffer.slice(fileOrBytes.byteOffset, fileOrBytes.byteOffset + fileOrBytes.byteLength));
    return fileOrBytes;
  }

  async function loadDoc(fileOrBytes) {
    if (!hasPdfLib()) throw new Error(t('pdftool.error.lib'));
    const bytes = await readBytes(fileOrBytes);
    try {
      return await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    } catch (e) {
      throw errLoad();
    }
  }

  async function saveBlob(doc, extra) {
    const opts = { useObjectStreams: true };
    if (extra) Object.keys(extra).forEach(function (k) { opts[k] = extra[k]; });
    try {
      const bytes = await doc.save(opts);
      return new Blob([bytes], { type: 'application/pdf' });
    } catch (e) {
      throw new Error(t('pdftool.error.save'));
    }
  }

  async function openJs(fileOrBytes) {
    if (!hasPdfJs()) throw new Error(t('pdftool.error.pdfjs'));
    ensureWorker();
    const bytes = await readBytes(fileOrBytes);
    try {
      /* isEvalSupported:false — CVE-2024-4367(악성 PDF → 임의 JS 실행) 완화 */
      return await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
    } catch (e) {
      throw errLoad();
    }
  }

  async function renderPage(pdf, num, scale) {
    const page = await pdf.getPage(num);
    const vp1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: scale || 1 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return { canvas: canvas, page: page, viewport: vp, wPt: vp1.width, hPt: vp1.height };
  }

  function canvasBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error(t('pdftool.error.canvas')));
      }, type || 'image/jpeg', quality == null ? 0.92 : quality);
    });
  }

  /* "1-3, 5" → 0-based 페이지 번호 목록 (정렬·중복 제거) */
  function parsePages(str, total) {
    const set = {};
    String(str || '').split(',').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      const m = part.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (m) {
        let a = parseInt(m[1], 10), b = parseInt(m[2], 10);
        if (a > b) { const tmp = a; a = b; b = tmp; }
        for (let i = a; i <= b; i++) if (i >= 1 && i <= total) set[i - 1] = 1;
      } else if (/^\d+$/.test(part)) {
        const n = parseInt(part, 10);
        if (n >= 1 && n <= total) set[n - 1] = 1;
      }
    });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }

  /* 원본 파일명 유지 — 형식이 바뀔 때만 확장자 교체 */
  function outName(original, newExt) {
    const name = String(original || 'file');
    const ext = String(newExt || '').replace(/^\./, '').toLowerCase();
    const cur = I.extName(name);
    const norm = function (v) { return v === 'jpeg' ? 'jpg' : v; };
    if (!ext || !cur || norm(cur) === norm(ext)) {
      if (!ext || !cur) return name;
      if (norm(cur) === norm(ext)) {
        /* 확장자가 다르게 적힌 경우(jpg ↔ jpeg)는 원본 이름 그대로 둔다 */
        return name;
      }
    }
    return I.baseName(name) + '.' + ext;
  }

  function uniqueResults(items) {
    const used = {};
    return items.map(function (r) {
      let name = r.name;
      if (r.zipPath) {
        const dir = r.zipPath.slice(0, r.zipPath.lastIndexOf('/') + 1);
        name = I.uniqueName(dir + r.name, used);
      } else {
        name = I.uniqueName(name, used);
      }
      return { name: name, blob: r.blob, note: r.note };
    });
  }

  function downloadSingle(blob, name) {
    I.downloadBlob(blob, name);
  }

  async function downloadResults(items, zipName) {
    const list = (items || []).filter(function (r) { return r && r.blob; });
    if (!list.length) throw new Error(t('pdftool.error.noResult'));
    if (list.length === 1) {
      downloadSingle(list[0].blob, list[0].name);
      return;
    }
    const entries = uniqueResults(list).map(function (r) { return { name: r.name, blob: r.blob }; });
    const zipBlob = await I.buildZip(entries);
    I.downloadBlob(zipBlob, zipName || 'imgfeather-files.zip');
  }

  function guessMime(name) {
    if (PDF_RE.test(name)) return 'application/pdf';
    if (/\.csv$/i.test(name)) return 'text/csv';
    if (/\.(txt|md|markdown|tsv)$/i.test(name)) return 'text/plain';
    return I.guessImageMime(name) || '';
  }

  function zipEntryIgnored(path) {
    if (!path || path.charAt(path.length - 1) === '/') return true;
    const parts = path.split('/');
    if (parts[0] === '__MACOSX') return true;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p) continue;
      if (p.charAt(0) === '.') return true;
      if (p.slice(0, 2) === '._') return true;
      if (/^(thumbs\.db|desktop\.ini)$/i.test(p)) return true;
    }
    return false;
  }

  /* 입력(파일·ZIP) → PDF(필요하면 이미지) File 목록으로 펼친다. ZIP 안의 폴더 경로는 imfZipPath 로 보존. */
  async function expandInput(fileList, opts) {
    opts = opts || {};
    const wantPdf = opts.pdf !== false;
    const wantImg = !!opts.images;
    const wantText = !!opts.text;
    const out = [];
    const list = Array.prototype.slice.call(fileList || []);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (!f) continue;
      if (I.isZip(f)) {
        const lib = window.fflate;
        if (!lib || typeof lib.unzipSync !== 'function') {
          I.toast(t('common.error.zipLib'), true);
          continue;
        }
        let entries;
        try {
          entries = I.unzipLimited(lib, new Uint8Array(await f.arrayBuffer()));
        } catch (e) {
          I.toast(t('common.error.zipUnzip'), true);
          continue;
        }
        const found = [];
        Object.keys(entries).forEach(function (path) {
          if (zipEntryIgnored(path)) return;
          const nm = path.split('/').pop();
          const ok = (wantPdf && PDF_RE.test(nm)) || (wantImg && IMG_RE.test(nm)) || (wantText && TEXT_RE.test(nm));
          if (!ok) return;
          const data = entries[path];
          if (!data || !data.length) return;
          try {
            const file = new File([data], nm, { type: guessMime(nm) || 'application/octet-stream' });
            try { file.imfZipPath = path; } catch (e) { }
            found.push(file);
          } catch (e) { }
        });
        found.sort(function (a, b) {
          return String(a.imfZipPath || a.name).localeCompare(String(b.imfZipPath || b.name), I.lang, { numeric: true });
        });
        if (!found.length) I.toast(t('pdftool.zip.emptyPdf'), true);
        else found.forEach(function (x) { out.push(x); });
      } else {
        const nm = f.name || '';
        const isPdf = PDF_RE.test(nm) || f.type === 'application/pdf';
        const isImg = IMG_RE.test(nm) || /^image\/(jpeg|png|webp)$/i.test(f.type || '');
        const isText = TEXT_RE.test(nm) || /^text\/(plain|csv|markdown)/i.test(f.type || '');
        if (wantPdf && isPdf) out.push(f);
        else if (wantImg && isImg) out.push(f);
        else if (wantText && isText) out.push(f);
        else if (wantImg && I.isHeic(f)) I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION);
        else I.toast(t(wantText ? 'pdftool.error.onlyText' : (wantImg ? 'pdftool.error.onlyPdfImg' : 'pdftool.error.onlyPdf')), true);
      }
    }
    return out;
  }

  function safeBase(name) {
    return String(I.baseName(name || 'file')).replace(/[\\/:*?"<>|]+/g, '_') || 'file';
  }

  /* ── 여러 PDF를 다루는 공통 목록/처리 UI ───────────────────────── */
  function createQueue(opts) {
    const els = {
      drop: opts.drop || $('#drop'),
      input: opts.input || $('#file-input'),
      rows: opts.rows || $('#rows'),
      empty: opts.empty || $('#empty'),
      summary: opts.summary || $('#summary'),
      count: opts.count || $('#sum-count'),
      unit: opts.unit || $('#sum-unit'),
      status: opts.status || $('#queue-status'),
      progress: opts.progress || $('#progress'),
      runBtn: opts.runBtn || $('#run'),
      zipBtn: opts.zipBtn || $('#zip-all'),
      resetBtn: opts.resetBtn || $('#reset')
    };
    const q = { items: [], seq: 0, busy: false, sort: null };
    const emptyEl = els.empty || null;
    if (emptyEl && emptyEl.parentNode) emptyEl.parentNode.removeChild(emptyEl);

    function setMessage(msg, isError) {
      if (!els.status) return;
      els.status.textContent = msg || '';
      els.status.classList.toggle('is-error', !!isError);
    }

    function setProgress(show, ratio) {
      if (!els.progress) return;
      els.progress.hidden = !show;
      const bar = els.progress.querySelector('i');
      if (bar) bar.style.width = Math.max(0, Math.min(100, Math.round((ratio || 0) * 100))) + '%';
    }

    function doneResults() {
      const out = [];
      q.items.forEach(function (it) {
        if (it.status === 'done') it.results.forEach(function (r) { out.push(r); });
      });
      return out;
    }

    function updateWorkingNote(item, text) {
      item.workNote = text || '';
      if (!els.rows) return;
      const row = els.rows.querySelector('.row[data-id="' + item.id + '"]');
      if (!row) return;
      const span = row.querySelector('.work-note');
      if (span) span.textContent = item.workNote || t('pdftool.busy');
    }

    function rowEl(item, index) {
      const row = document.createElement('div');
      row.className = 'row';
      row.dataset.id = String(item.id);

      const thumb = document.createElement('div');
      thumb.className = 'thumb doc';
      thumb.textContent = PDF_RE.test(item.name) ? 'PDF' : (IMG_RE.test(item.name) ? 'IMG' : ((I.extName(item.name) || 'file').slice(0, 4).toUpperCase()));
      row.appendChild(thumb);

      const meta = document.createElement('div');
      meta.className = 'meta';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = item.name;
      name.title = item.name;
      meta.appendChild(name);

      const sub = document.createElement('div');
      sub.className = 'sub';
      const size = document.createElement('span');
      size.textContent = I.formatBytes(item.size || 0);
      sub.appendChild(size);

      if (item.status === 'working') {
        const w = document.createElement('span');
        w.className = 'work-note';
        w.textContent = item.workNote || t('pdftool.busy');
        sub.appendChild(w);
      } else if (item.status === 'done') {
        if (item.note) {
          const n = document.createElement('span');
          n.className = 'note-txt';
          n.textContent = '✓ ' + item.note;
          sub.appendChild(n);
        }
        if (item.results.length > 1) {
          const c = document.createElement('span');
          c.className = 'note-txt';
          c.textContent = t('pdftool.resultCount', { count: item.results.length });
          sub.appendChild(c);
        }
      } else if (item.status === 'error') {
        const er = document.createElement('span');
        er.className = 'err';
        er.textContent = t('pdftool.fail') + ': ' + item.error;
        sub.appendChild(er);
      }
      meta.appendChild(sub);
      row.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'actions';

      if (item.status === 'done' && item.results.length) {
        const dl = document.createElement('button');
        dl.type = 'button';
        dl.className = 'btn btn-ghost btn-sm';
        dl.textContent = item.results.length === 1 ? t('common.btn.download') : t('pdftool.perZip', { count: item.results.length });
        dl.addEventListener('click', async function () {
          if (item.results.length === 1) {
            downloadSingle(item.results[0].blob, item.results[0].name);
            return;
          }
          try {
            const entries = uniqueResults(item.results).map(function (r) { return { name: r.name, blob: r.blob }; });
            const zipBlob = await I.buildZip(entries);
            I.downloadBlob(zipBlob, 'imgfeather-' + safeBase(item.name) + '.zip');
          } catch (e) {
            I.toast(t('common.zip.failedDetail', { error: e && e.message ? e.message : e }), true);
          }
        });
        actions.appendChild(dl);
      }

      if (opts.reorder) {
        const up = document.createElement('button');
        up.type = 'button';
        up.className = 'icon-btn';
        up.textContent = '↑';
        up.disabled = item.status === 'working' || index === 0;
        up.setAttribute('aria-label', t('pdf.moveUp', { name: item.name }));
        up.addEventListener('click', function () {
          if (index === 0) return;
          const arr = q.items;
          const tmp = arr[index - 1]; arr[index - 1] = arr[index]; arr[index] = tmp;
          render();
          if (opts.onChange) opts.onChange(q);
        });
        const down = document.createElement('button');
        down.type = 'button';
        down.className = 'icon-btn';
        down.textContent = '↓';
        down.disabled = item.status === 'working' || index === q.items.length - 1;
        down.setAttribute('aria-label', t('pdf.moveDown', { name: item.name }));
        down.addEventListener('click', function () {
          if (index === q.items.length - 1) return;
          const arr = q.items;
          const tmp = arr[index + 1]; arr[index + 1] = arr[index]; arr[index] = tmp;
          render();
          if (opts.onChange) opts.onChange(q);
        });
        actions.appendChild(up);
        actions.appendChild(down);
      }

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'icon-btn';
      rm.textContent = '✕';
      rm.disabled = item.status === 'working';
      rm.setAttribute('aria-label', t('pdf.removeAria', { name: item.name }));
      rm.addEventListener('click', function () {
        const at = q.items.indexOf(item);
        if (at >= 0) q.items.splice(at, 1);
        render();
        if (opts.onChange) opts.onChange(q);
      });
      actions.appendChild(rm);

      row.appendChild(actions);
      return row;
    }

    function render() {
      if (!els.rows) return;
      while (els.rows.firstChild) els.rows.removeChild(els.rows.firstChild);
      if (!q.items.length) {
        if (emptyEl) els.rows.appendChild(emptyEl);
        if (els.summary) els.summary.hidden = true;
        if (els.runBtn) els.runBtn.disabled = true;
        if (els.zipBtn) { els.zipBtn.hidden = true; els.zipBtn.disabled = true; }
        if (q.sort) q.sort.setCount(0);
        return;
      }
      if (q.sort) q.sort.setCount(q.items.length);
      q.items.forEach(function (item, index) {
        els.rows.appendChild(rowEl(item, index));
      });
      if (els.summary) els.summary.hidden = false;
      if (els.count) els.count.textContent = String(q.items.length);
      if (els.unit) els.unit.textContent = opts.unitLabel || t('pdftool.unitPdf');
      if (els.runBtn) els.runBtn.disabled = q.busy || !q.items.length;
      const results = doneResults();
      if (els.zipBtn) {
        els.zipBtn.hidden = results.length === 0;
        els.zipBtn.disabled = q.busy || results.length === 0;
        els.zipBtn.textContent = t('pdftool.zipAll', { count: results.length });
      }
    }

    async function addFiles(fileList) {
      if (q.busy) return [];
      setMessage(t('pdftool.reading'));
      let files = [];
      try {
        files = await expandInput(fileList, { pdf: opts.acceptPdf !== false, images: !!opts.acceptImages, text: !!opts.acceptText });
      } catch (e) {
        setMessage((e && e.message) || String(e), true);
        return [];
      }
      if (!files.length) { setMessage(''); return []; }
      files.forEach(function (f) {
        q.items.push({
          id: ++q.seq, file: f, name: f.name || 'file', size: f.size || 0,
          zipPath: f.imfZipPath || '', status: 'idle', results: [], error: '', note: '', workNote: ''
        });
      });
      setMessage(t('pdftool.added', { count: files.length }));
      I.adviseMemory(files);
      render();
      if (q.sort) q.sort.apply();
      if (opts.onChange) opts.onChange(q);
      return files;
    }

    function clear() {
      if (q.busy) return;
      q.items = [];
      setMessage('');
      setProgress(false, 0);
      render();
      if (opts.onChange) opts.onChange(q);
    }

    async function zipAll() {
      const results = doneResults();
      if (!results.length) return;
      if (results.length === 1) {
        downloadSingle(results[0].blob, results[0].name);
        return;
      }
      if (els.zipBtn) {
        els.zipBtn.disabled = true;
        var originalText = els.zipBtn.textContent;
        els.zipBtn.textContent = t('common.zip.making');
      }
      try {
        const entries = uniqueResults(results).map(function (r) { return { name: r.name, blob: r.blob }; });
        const zipBlob = await I.buildZip(entries);
        I.downloadBlob(zipBlob, opts.zipName || 'imgfeather-files.zip');
        I.toast(t('common.zip.created'));
      } catch (e) {
        I.toast(t('common.zip.failedDetail', { error: e && e.message ? e.message : e }), true);
      } finally {
        if (els.zipBtn) {
          els.zipBtn.textContent = originalText;
          els.zipBtn.disabled = false;
        }
        render();
      }
    }

    const helpers = {
      pdf: api,
      setProgress: function (ratio) { setProgress(true, ratio); },
      hideProgress: function () { setProgress(false, 0); },
      setMessage: setMessage,
      setNote: updateWorkingNote
    };

    async function run() {
      if (q.busy || !q.items.length) return;
      if (typeof opts.onRun === 'function' && typeof opts.process !== 'function') {
        q.busy = true;
        render();
        try {
          await opts.onRun(q, helpers);
        } catch (e) {
          console.error(e);
          setMessage((e && e.message) || String(e), true);
          I.toast((e && e.message) || String(e), true);
        } finally {
          q.busy = false;
          setProgress(false, 0);
          render();
        }
        return;
      }
      if (typeof opts.process !== 'function') return;
      q.busy = true;
      q.items.forEach(function (it) {
        it.status = 'idle'; it.results = []; it.error = ''; it.note = ''; it.workNote = '';
      });
      render();
      setMessage(t('pdftool.working'));
      setProgress(true, 0);
      let totalResults = 0, failed = 0;
      for (let i = 0; i < q.items.length; i++) {
        const item = q.items[i];
        item.status = 'working';
        render();
        helpers.setProgress(i / q.items.length);
        try {
          let res = await opts.process(item, helpers, i, q.items.length);
          res = (res || []).filter(function (r) { return r && r.blob; });
          if (!res.length) throw new Error(t('pdftool.error.noResult'));
          res.forEach(function (r) {
            if (!r.name) r.name = item.name;
            if (!r.zipPath) r.zipPath = item.zipPath || '';
          });
          item.results = res;
          if (!item.note) item.note = res[0].note || '';
          item.status = 'done';
          totalResults += res.length;
          helpers.setProgress((i + 1) / q.items.length);
        } catch (e) {
          console.error(e);
          item.status = 'error';
          item.error = (e && e.message) ? e.message : String(e);
          failed++;
        }
        render();
      }
      q.busy = false;
      setProgress(false, 0);
      render();
      if (totalResults === 1) {
        let only = null;
        q.items.forEach(function (it) {
          if (!only && it.results.length === 1) only = it.results[0];
        });
        if (only) downloadSingle(only.blob, only.name);
        setMessage(t('pdftool.doneOne', { name: only ? only.name : '' }));
        I.toast(t('pdftool.doneOne', { name: only ? only.name : '' }));
      } else if (totalResults > 1) {
        setMessage(t('pdftool.done', { count: totalResults }));
        I.toast(t('pdftool.done', { count: totalResults }));
      } else if (failed) {
        setMessage(t('pdftool.allFailed'), true);
      }
    }

    if (opts.sortable !== false && els.rows) {
      q.sort = I.setupSortBar(els.rows, function (mode) {
        q.items = I.sortItems(q.items, mode);
        render();
        if (opts.onChange) opts.onChange(q);
      });
    }

    /* 드롭존 연결 */
    const zone = els.drop;
    const input = els.input;
    if (zone && input) {
      zone.addEventListener('click', function (e) {
        if (e.target === input) return;
        input.click();
      });
      zone.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
      });
      input.addEventListener('change', function () {
        addFiles(input.files);
        input.value = '';
      });
      ['dragenter', 'dragover'].forEach(function (type) {
        zone.addEventListener(type, function (e) {
          e.preventDefault(); e.stopPropagation(); zone.classList.add('is-drag');
        });
      });
      ['dragleave', 'dragend'].forEach(function (type) {
        zone.addEventListener(type, function (e) {
          e.preventDefault(); e.stopPropagation(); zone.classList.remove('is-drag');
        });
      });
      zone.addEventListener('drop', function (e) {
        e.preventDefault(); e.stopPropagation(); zone.classList.remove('is-drag');
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
      if (!window.__ffDropGuard) {
        window.__ffDropGuard = true;
        window.addEventListener('dragover', function (e) { e.preventDefault(); });
        window.addEventListener('drop', function (e) { e.preventDefault(); });
      }
    }

    if (els.runBtn) els.runBtn.addEventListener('click', run);
    if (els.zipBtn) els.zipBtn.addEventListener('click', zipAll);
    if (els.resetBtn) els.resetBtn.addEventListener('click', clear);

    q.addFiles = addFiles;
    q.addFilesList = addFiles;
    q.clear = clear;
    q.render = render;
    q.run = run;
    q.zipAll = zipAll;
    q.setMessage = setMessage;
    q.setProgress = setProgress;
    q.helpers = helpers;

    render();
    return q;
  }

  const api = {
    VERSION: VERSION,
    hasPdfLib: hasPdfLib,
    hasPdfJs: hasPdfJs,
    ensureWorker: ensureWorker,
    loadDoc: loadDoc,
    saveBlob: saveBlob,
    openJs: openJs,
    renderPage: renderPage,
    canvasBlob: canvasBlob,
    parsePages: parsePages,
    outName: outName,
    downloadSingle: downloadSingle,
    downloadResults: downloadResults,
    expandInput: expandInput,
    safeBase: safeBase,
    createQueue: createQueue
  };

  window.IMF.pdf = api;
})();
