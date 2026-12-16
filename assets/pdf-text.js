/* FileFeather — PDF 텍스트 추출 (페이지 구분 txt) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;
  const outEl = $('#text-out');
  const copyBtn = $('#copy-btn');
  const markersEl = $('#markers');

  let previews = [];

  function setPreview(text) {
    if (outEl) outEl.value = text;
  }

  function pageText(items) {
    const lines = [];
    let cur = '';
    let lastY = null;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!('str' in it)) continue;
      const y = Math.round(it.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        if (cur.trim()) lines.push(cur.trimEnd());
        cur = '';
      } else if (cur && !cur.endsWith(' ') && it.str && !it.str.startsWith(' ')) {
        cur += ' ';
      }
      cur += it.str;
      if (it.hasEOL) {
        if (cur.trim()) lines.push(cur.trimEnd());
        cur = '';
        lastY = null;
      } else {
        lastY = y;
      }
    }
    if (cur.trim()) lines.push(cur.trimEnd());
    return lines.join('\n');
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async function () {
      const v = outEl ? outEl.value : '';
      if (!v) { I.toast(t('pdftool.text.needRun'), true); return; }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(v);
        else throw new Error('no clipboard');
      } catch (e) {
        try { outEl.select(); document.execCommand('copy'); } catch (e2) { }
      }
      I.toast(t('pdftool.text.copied'));
    });
  }

  P.createQueue({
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
    zipName: 'filefeather-text.zip',
    onChange: function (queue) {
      if (queue.busy) return;
      previews = [];
      setPreview('');
    },
    process: async function (item) {
      const markers = !markersEl || !!markersEl.checked;
      const pdf = await P.openJs(item.file);
      const parts = [];
      let chars = 0;
      let total = 0;
      try {
        total = pdf.numPages;
        for (let i = 1; i <= total; i++) {
          const page = await pdf.getPage(i);
          const tc = await page.getTextContent();
          const text = pageText(tc.items || []);
          chars += text.trim().length;
          parts.push(markers ? ('--- ' + t('pdftool.pageMarker', { n: i }) + ' ---\n' + text) : text);
        }
      } finally {
        try { pdf.destroy(); } catch (e) { }
      }
      const full = parts.join('\n\n');
      if (!full.replace(/---[^\n]*---/g, '').trim()) throw new Error(t('pdftool.text.empty'));
      previews.push(full);
      setPreview(previews.join('\n\n'));
      const note = t('pdftool.text.note', { pages: total, chars: chars });
      item.note = note;
      return [{
        name: P.outName(item.name, 'txt'),
        blob: new Blob(['\ufeff' + full], { type: 'text/plain;charset=utf-8' }),
        note: note
      }];
    }
  });
})();
