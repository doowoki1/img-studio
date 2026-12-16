/* 첫 화면: 사진을 올리고 도구를 고르면 IndexedDB로 넘겨 바로 시작 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;

  const SHOW_MAX = 8;

  const state = {
    files: []
  };

  const els = {
    drop: $('#home-drop'),
    input: $('#home-input'),
    files: $('#home-files'),
    meta: $('#home-meta'),
    count: $('#home-count'),
    size: $('#home-size'),
    clear: $('#home-clear'),
    choose: $('#home-choose'),
    opts: $('#home-opts')
  };

  function totalSize() {
    let n = 0;
    state.files.forEach(function (f) { n += f.size || 0; });
    return n;
  }

  function revoke(file) {
    if (file && file._url) {
      try { URL.revokeObjectURL(file._url); } catch (e) { }
      file._url = '';
    }
  }

  function chip(file, index) {
    const wrap = document.createElement('span');
    wrap.className = 'qfile';

    const img = document.createElement('img');
    img.alt = '';
    if (!file._url) {
      try { file._url = URL.createObjectURL(file); } catch (e) { file._url = ''; }
    }
    if (file._url) img.src = file._url;

    const label = document.createElement('span');
    label.textContent = file.name || t('home.photoName', { n: index + 1 });

    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '✕';
    x.setAttribute('aria-label', t('common.btn.removeAria', { name: file.name || t('home.photo') }));
    x.addEventListener('click', function () {
      const at = state.files.indexOf(file);
      if (at >= 0) state.files.splice(at, 1);
      revoke(file);
      render();
    });

    wrap.appendChild(img);
    wrap.appendChild(label);
    wrap.appendChild(x);
    return wrap;
  }

  function render() {
    if (els.files) {
      els.files.textContent = '';
      els.files.hidden = state.files.length === 0;
      state.files.slice(0, SHOW_MAX).forEach(function (file, i) {
        els.files.appendChild(chip(file, i));
      });
      if (state.files.length > SHOW_MAX) {
        const more = document.createElement('span');
        more.className = 'qfile';
        more.textContent = t('home.more', { count: state.files.length - SHOW_MAX });
        els.files.appendChild(more);
      }
    }
    if (els.meta) els.meta.hidden = state.files.length === 0;
    if (els.count) els.count.textContent = String(state.files.length);
    if (els.size) els.size.textContent = I.formatBytes(totalSize());
    if (els.choose) els.choose.hidden = state.files.length === 0;
  }

  function addFiles(files) {
    I.collectFiles(files, function (images) {
      images.forEach(function (f) { state.files.push(f); });
      render();
      I.toast(t('home.uploaded', { count: state.files.length }));
    }, { zipToast: false, allowHeic: true });
  }

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles, { silent: true });

  if (els.clear) {
    els.clear.addEventListener('click', function () {
      state.files.forEach(revoke);
      state.files = [];
      render();
      I.toast(t('home.cleared'));
    });
  }

  if (els.opts) {
    Array.prototype.slice.call(els.opts.querySelectorAll('.opt')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!state.files.length) {
          I.toast(t('home.needFiles'), true);
          return;
        }
        const tool = btn.dataset.tool;
        const buttons = Array.prototype.slice.call(els.opts.querySelectorAll('.opt'));
        const html = btn.innerHTML;
        buttons.forEach(function (b) { b.disabled = true; });
        btn.textContent = t('home.transferring');
        I.handoffPut(state.files).then(function (id) {
          window.location.href = tool + '?h=' + encodeURIComponent(id);
        }).catch(function () {
          buttons.forEach(function (b) { b.disabled = false; });
          btn.innerHTML = html;
          I.toast(t('home.transferFail'), true);
        });
      });
    });
  }

  /* 도구 탭: 전체 / 이미지 도구 / PDF 도구 */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab[data-tab]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.tool-panel[data-panel]'));
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var mode = tab.dataset.tab;
      tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t === tab)); });
      panels.forEach(function (panel) {
        panel.hidden = !(mode === 'all' || panel.dataset.panel === mode);
      });
    });
  });

  render();
})();
