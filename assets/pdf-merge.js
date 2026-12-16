/* FileFeather — PDF 합치기 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  const resultPanel = $('#merge-result');
  const resultName = $('#merge-result-name');
  const resultMeta = $('#merge-result-meta');
  const resultDl = $('#merge-result-dl');
  let lastResult = null;

  function hideResult() {
    lastResult = null;
    if (resultPanel) resultPanel.hidden = true;
  }

  function showResult(blob, name, note) {
    lastResult = { blob: blob, name: name };
    if (!resultPanel) return;
    resultPanel.hidden = false;
    if (resultName) resultName.textContent = name;
    if (resultMeta) resultMeta.textContent = note + ' · ' + I.formatBytes(blob.size);
  }

  const q = P.createQueue({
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
    zipBtn: null,
    resetBtn: $('#reset'),
    acceptPdf: true,
    acceptImages: false,
    reorder: true,
    sortable: true,
    onChange: function () { hideResult(); },
    onRun: async function (queue, helpers) {
      if (queue.items.length < 2) throw new Error(t('pdftool.merge.need'));
      helpers.setMessage(t('pdftool.working'));
      helpers.setProgress(0);
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const out = await PDFLib.PDFDocument.create();
      let pages = 0;
      for (let i = 0; i < queue.items.length; i++) {
        const item = queue.items[i];
        helpers.setNote(item, t('pdftool.busy'));
        const src = await P.loadDoc(item.file);
        const copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach(function (p) { out.addPage(p); });
        item.note = t('pdftool.pagesCount', { count: copied.length });
        pages += copied.length;
        helpers.setProgress((i + 1) / queue.items.length);
        queue.render();
      }
      const blob = await P.saveBlob(out);
      const name = 'filefeather-merged.pdf';
      const note = t('pdftool.merge.done', { files: queue.items.length, pages: pages });
      queue.items.forEach(function (it) { it.status = 'done'; it.workNote = ''; });
      showResult(blob, name, note);
      P.downloadSingle(blob, name);
      helpers.setMessage(note);
      I.toast(note);
    }
  });

  if (resultDl) {
    resultDl.addEventListener('click', function () {
      if (lastResult) P.downloadSingle(lastResult.blob, lastResult.name);
    });
  }
})();
