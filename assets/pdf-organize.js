/* FileFeather — PDF 페이지 정리·추출 (썸네일 그리드 · 끌어서 순서 변경 · 복제 · 삭제 · 선택 추출) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  const grid = $('#org-grid');
  const fileInfo = $('#org-file');
  const selInfo = $('#org-sel-info');
  const extractBtn = $('#org-extract');
  const resetEdits = $('#org-reset');
  const rowsEl = $('#rows');

  let queue = null;
  let activeId = 0;
  let dragIdx = -1;
  let thumbToken = 0;

  function activeItem() {
    if (!queue || !queue.items.length) return null;
    let it = null;
    queue.items.forEach(function (x) { if (x.id === activeId) it = x; });
    if (!it) {
      it = queue.items[0];
      activeId = it.id;
    }
    return it;
  }

  function markActiveRows() {
    if (!rowsEl) return;
    Array.prototype.slice.call(rowsEl.querySelectorAll('.row')).forEach(function (row) {
      const id = Number(row.dataset.id);
      row.classList.toggle('is-sel', !!id && id === activeId);
      row.classList.add('is-pick');
    });
  }

  function columnCount() {
    if (!grid) return 1;
    let cs;
    try { cs = window.getComputedStyle(grid); } catch (e) { return 1; }
    const cols = String(cs.gridTemplateColumns || '').split(' ').filter(function (s) { return s && s !== 'none'; });
    return Math.max(1, cols.length);
  }

  function selCount(item) {
    if (!item || !item.org || !item.org.entries) return 0;
    let n = 0;
    item.org.entries.forEach(function (e) { if (e.sel) n++; });
    return n;
  }

  function refreshSelInfo(item) {
    const n = selCount(item);
    if (selInfo) {
      selInfo.textContent = n ? t('pdftool.organize.selected', { n: n }) : t('pdftool.organize.selectedNone');
    }
    if (extractBtn) extractBtn.disabled = !n || !!(queue && queue.busy);
  }

  function paintThumb(item, src) {
    if (!grid) return;
    const url = item.org && item.org.thumbs ? item.org.thumbs[src] : '';
    if (!url) return;
    Array.prototype.slice.call(grid.querySelectorAll('.org-thumb[data-src="' + src + '"]')).forEach(function (btn) {
      const ph = btn.querySelector('.org-ph');
      if (ph) ph.remove();
      let img = btn.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        btn.appendChild(img);
      }
      if (img.getAttribute('src') !== url) img.src = url;
    });
  }

  function renderThumbs(item, pdf) {
    const state = item.org;
    const token = ++thumbToken;
    (async function () {
      try {
        for (let i = 0; i < state.total; i++) {
          if (token !== thumbToken) break;
          if (state.thumbs[i]) continue;
          try {
            const page = await pdf.getPage(i + 1);
            const vp = page.getViewport({ scale: 1 });
            const scale = 300 / Math.max(1, Math.max(vp.width, vp.height));
            const pg = await P.renderPage(pdf, i + 1, scale);
            state.thumbs[i] = pg.canvas.toDataURL('image/jpeg', 0.82);
            pg.canvas.width = 0;
            pg.canvas.height = 0;
            if (activeItem() === item) paintThumb(item, i);
          } catch (e) {
            /* 한 페이지 썸네일을 못 만들어도 편집은 계속한다 */
          }
        }
      } finally {
        try { pdf.destroy(); } catch (e) { }
      }
    })();
  }

  async function loadState(item) {
    if (item.org && item.org.ready) return item.org;
    if (item.org && item.org.loading) return item.org;
    const key = item.name + '|' + item.size;
    if (!item.org || item.org.key !== key) {
      item.org = { key: key, total: 0, entries: [], thumbs: {}, ready: false, loading: false, failed: '' };
    }
    item.org.loading = true;
    try {
      const pdf = await P.openJs(item.file);
      item.org.total = pdf.numPages;
      item.org.entries = [];
      for (let i = 0; i < pdf.numPages; i++) item.org.entries.push({ src: i, sel: false });
      item.org.ready = true;
      item.org.loading = false;
      if (activeItem() === item) renderGrid();
      renderThumbs(item, pdf);
    } catch (e) {
      item.org.loading = false;
      item.org.failed = (e && e.message) ? e.message : String(e);
      if (activeItem() === item) renderGrid();
    }
    return item.org;
  }

  function makeBtn(cls, label, aria, disabled) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    if (aria) { b.setAttribute('aria-label', aria); b.title = aria; }
    if (disabled) b.disabled = true;
    return b;
  }

  function moveEntry(item, from, to) {
    const arr = item.org.entries;
    if (from < 0 || from >= arr.length) return;
    if (to < 0 || to >= arr.length || to === from) return;
    const moved = arr.splice(from, 1)[0];
    arr.splice(to, 0, moved);
    renderGrid();
  }

  function renderGrid() {
    if (!grid) return;
    const item = activeItem();
    markActiveRows();
    while (grid.firstChild) grid.removeChild(grid.firstChild);
    if (!item) {
      if (fileInfo) fileInfo.textContent = t('pdftool.organize.previewNone');
      refreshSelInfo(null);
      return;
    }
    if (!item.org || (!item.org.ready && !item.org.loading && !item.org.failed)) loadState(item);
    if (fileInfo) {
      if (item.org && item.org.ready) {
        const many = queue && queue.items.length > 1;
        fileInfo.textContent = t(many ? 'pdftool.organize.fileInfoMulti' : 'pdftool.organize.fileInfo',
          { name: item.name, total: item.org.total });
      } else {
        fileInfo.textContent = item.name + ' · ' + t('pdftool.organize.loading');
      }
    }
    refreshSelInfo(item);
    if (!item.org || !item.org.ready) {
      if (item.org && item.org.failed) {
        const p = document.createElement('p');
        p.className = 'note';
        p.style.color = '#b91c1c';
        p.textContent = t('pdftool.organize.loadFail') + ' ' + item.org.failed;
        grid.appendChild(p);
      }
      return;
    }
    const state = item.org;
    const cols = columnCount();

    state.entries.forEach(function (entry, idx) {
      const card = document.createElement('div');
      card.className = 'org-card' + (entry.sel ? ' is-sel' : '');
      card.dataset.idx = String(idx);
      card.draggable = !(queue && queue.busy);

      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'org-thumb';
      thumb.dataset.src = String(entry.src);
      thumb.setAttribute('aria-pressed', entry.sel ? 'true' : 'false');
      thumb.setAttribute('aria-label', t('pdftool.organize.thumbAria', { pos: idx + 1, orig: entry.src + 1 }));
      if (state.thumbs[entry.src]) {
        const img = document.createElement('img');
        img.alt = '';
        img.src = state.thumbs[entry.src];
        thumb.appendChild(img);
      } else {
        const ph = document.createElement('span');
        ph.className = 'org-ph';
        ph.textContent = String(entry.src + 1);
        thumb.appendChild(ph);
      }
      const pos = document.createElement('span');
      pos.className = 'org-pos';
      pos.textContent = String(idx + 1);
      thumb.appendChild(pos);
      const orig = document.createElement('span');
      orig.className = 'org-orig';
      orig.textContent = t('pdftool.organize.pageOrig', { n: entry.src + 1 });
      thumb.appendChild(orig);
      if (entry.sel) {
        const mark = document.createElement('span');
        mark.className = 'org-selmark';
        mark.textContent = '✓ ' + t('pdftool.organize.sel');
        thumb.appendChild(mark);
      }
      thumb.addEventListener('click', function () {
        if (queue && queue.busy) return;
        entry.sel = !entry.sel;
        renderGrid();
      });
      card.appendChild(thumb);

      const pick = document.createElement('label');
      pick.className = 'org-pick';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!entry.sel;
      cb.addEventListener('change', function () {
        entry.sel = cb.checked;
        renderGrid();
      });
      pick.appendChild(cb);
      pick.appendChild(document.createTextNode(t('pdftool.organize.sel')));
      card.appendChild(pick);

      const row1 = document.createElement('div');
      row1.className = 'org-actions';
      const busy = !!(queue && queue.busy);
      const bLeft = makeBtn('icon-btn', '←', t('pdftool.organize.moveLeft'), busy || idx === 0);
      const bRight = makeBtn('icon-btn', '→', t('pdftool.organize.moveRight'), busy || idx === state.entries.length - 1);
      const bUp = makeBtn('icon-btn', '↑', t('pdftool.organize.moveUp'), busy || idx - cols < 0);
      const bDown = makeBtn('icon-btn', '↓', t('pdftool.organize.moveDown'), busy || idx + cols >= state.entries.length);
      bLeft.addEventListener('click', function () { moveEntry(item, idx, idx - 1); });
      bRight.addEventListener('click', function () { moveEntry(item, idx, idx + 1); });
      bUp.addEventListener('click', function () { moveEntry(item, idx, idx - cols); });
      bDown.addEventListener('click', function () { moveEntry(item, idx, idx + cols); });
      row1.appendChild(bLeft); row1.appendChild(bRight); row1.appendChild(bUp); row1.appendChild(bDown);
      card.appendChild(row1);

      const row2 = document.createElement('div');
      row2.className = 'org-actions2';
      const dup = makeBtn('btn btn-ghost btn-sm', t('pdftool.organize.dup'), t('pdftool.organize.dupAria', { n: entry.src + 1 }), busy);
      dup.addEventListener('click', function () {
        state.entries.splice(idx + 1, 0, { src: entry.src, sel: false });
        renderGrid();
      });
      const del = makeBtn('btn btn-ghost btn-sm danger', t('pdftool.organize.del'), t('pdftool.organize.delAria', { n: entry.src + 1 }), busy);
      del.addEventListener('click', function () {
        if (state.entries.length <= 1) { I.toast(t('pdftool.organize.needOne'), true); return; }
        state.entries.splice(idx, 1);
        renderGrid();
      });
      row2.appendChild(dup); row2.appendChild(del);
      card.appendChild(row2);

      card.addEventListener('dragstart', function (e) {
        if (busy) { e.preventDefault(); return; }
        dragIdx = idx;
        card.classList.add('is-drag');
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(idx));
        } catch (err) { }
      });
      card.addEventListener('dragend', function () {
        dragIdx = -1;
        Array.prototype.slice.call(grid.querySelectorAll('.org-card')).forEach(function (c) {
          c.classList.remove('is-drag'); c.classList.remove('is-over');
        });
      });
      card.addEventListener('dragover', function (e) {
        if (dragIdx < 0) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = 'move'; } catch (err) { }
        card.classList.add('is-over');
      });
      card.addEventListener('dragleave', function () { card.classList.remove('is-over'); });
      card.addEventListener('drop', function (e) {
        e.preventDefault();
        card.classList.remove('is-over');
        if (dragIdx < 0 || dragIdx === idx) return;
        const from = dragIdx;
        dragIdx = -1;
        moveEntry(item, from, idx);
      });

      grid.appendChild(card);
    });
  }

  async function extractSelected() {
    const item = activeItem();
    if (!item || !item.org || !item.org.ready || !selCount(item)) {
      I.toast(t('pdftool.organize.selectedNone'), true);
      return;
    }
    if (!P.hasPdfLib()) { I.toast(t('pdftool.error.lib'), true); return; }
    const picked = item.org.entries.filter(function (e) { return e.sel; });
    if (extractBtn) extractBtn.disabled = true;
    try {
      const src = await P.loadDoc(item.file);
      const out = await PDFLib.PDFDocument.create();
      const copied = await out.copyPages(src, picked.map(function (e) { return e.src; }));
      copied.forEach(function (p) { out.addPage(p); });
      const blob = await P.saveBlob(out);
      const name = I.baseName(item.name) + '-' + t('pdftool.organize.extractSuffix') + '.pdf';
      P.downloadSingle(blob, name);
      I.toast(t('pdftool.organize.extractNote', { count: picked.length, name: name }));
    } catch (e) {
      console.error(e);
      I.toast(t('pdftool.organize.extractFail', { error: (e && e.message) ? e.message : String(e) }), true);
    }
    refreshSelInfo(item);
  }

  if (extractBtn) extractBtn.addEventListener('click', extractSelected);

  if (resetEdits) {
    resetEdits.addEventListener('click', function () {
      const item = activeItem();
      if (!item || !item.org || !item.org.ready) return;
      item.org.entries = [];
      for (let i = 0; i < item.org.total; i++) item.org.entries.push({ src: i, sel: false });
      renderGrid();
      I.toast(t('pdftool.organize.resetDone'));
    });
  }

  if (rowsEl) {
    rowsEl.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      const row = e.target && e.target.closest ? e.target.closest('.row') : null;
      if (!row) return;
      const id = Number(row.dataset.id);
      if (id && id !== activeId) {
        activeId = id;
        renderGrid();
        const item = activeItem();
        if (item) loadState(item);
      }
    });
  }

  queue = P.createQueue({
    drop: $('#drop'),
    input: $('#file-input'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    count: $('#sum-count'),
    unit: $('#sum-unit'),
    status: $('#queue-status'),
    progress: $('#progress'),
    runBtn: $('#run'),
    zipBtn: $('#zip-all'),
    resetBtn: $('#reset'),
    acceptPdf: true,
    acceptImages: false,
    sortable: true,
    zipName: 'filefeather-organized.zip',
    onChange: function (q) {
      if (!q.items.length) {
        activeId = 0;
        renderGrid();
        return;
      }
      if (!q.items.some(function (x) { return x.id === activeId; })) {
        activeId = q.items[0].id;
      }
      renderGrid();
      const item = activeItem();
      if (item && !item.org) loadState(item);
    },
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      if (!item.org) await loadState(item);
      if (!item.org || !item.org.ready) throw new Error(item.org && item.org.failed ? item.org.failed : t('pdftool.organize.loadFail'));
      const entries = item.org.entries;
      if (!entries.length) throw new Error(t('pdftool.organize.needOne'));
      const src = await P.loadDoc(item.file);
      const out = await PDFLib.PDFDocument.create();
      const copied = await out.copyPages(src, entries.map(function (e) { return e.src; }));
      copied.forEach(function (p) { out.addPage(p); });
      const blob = await P.saveBlob(out);
      const note = t('pdftool.organize.note', { pages: entries.length, total: item.org.total });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });

  if (!queue.items.length) renderGrid();
})();
