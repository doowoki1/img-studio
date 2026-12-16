/* FileFeather — 상단 도구 메뉴 드롭다운 (이미지 도구 ▾ · PDF 도구 ▾) */
(function () {
  'use strict';

  function init() {
    var dds = Array.prototype.slice.call(document.querySelectorAll('.nav-dd'));
    if (!dds.length) return;

    function closeAll(except) {
      dds.forEach(function (dd) {
        if (dd === except) return;
        var btn = dd.querySelector('.nav-dd-btn');
        var menu = dd.querySelector('.dd-menu');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        if (menu) menu.hidden = true;
        dd.classList.remove('is-open');
      });
    }

    dds.forEach(function (dd) {
      var btn = dd.querySelector('.nav-dd-btn');
      var menu = dd.querySelector('.dd-menu');
      if (!btn || !menu) return;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var willOpen = menu.hidden;
        closeAll(dd);
        menu.hidden = !willOpen;
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        dd.classList.toggle('is-open', willOpen);
      });
      menu.addEventListener('click', function (e) {
        e.stopPropagation();
        if (e.target && e.target.closest && e.target.closest('a')) closeAll(null);
      });
    });

    document.addEventListener('click', function () { closeAll(null); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var open = null;
      dds.forEach(function (dd) { if (dd.classList.contains('is-open')) open = dd; });
      if (!open) return;
      closeAll(null);
      var b = open.querySelector('.nav-dd-btn');
      if (b) b.focus();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
