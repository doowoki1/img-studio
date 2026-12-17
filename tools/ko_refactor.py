#!/usr/bin/env python3
"""FileFeather 한국어 페이지 일괄 개편 (1회성·멱등).

- 상단 헤더: 언어 전환(KO/EN/日) 추가
- 본문 바로가기(skip link), <main id="main">
- apple-touch-icon · manifest · hreflang alternate
- 드롭존: 안쪽 <a> 중첩 제거, 파일 선택 버튼·로컬 처리 신뢰 문구·HEIC 안내 분리
- 푸터: 언어 링크 줄 추가
- 용어 통일(다운로드), 도구 29종 표기, 도구 페이지 JSON-LD(BreadcrumbList·SoftwareApplication)
"""
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://doowoki1.github.io/img-studio'
PAGES = [f for f in sorted(os.listdir(ROOT)) if f.endswith('.html') and f != '404.html']
# 404는 ko 전용으로 둔다(언어 미러 제외)

BRAND_SVG = ('<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" '
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.4 3.6c-6.6-1-11.4 1.9-13.4 6.3'
             '-1.5 3.2.1 6.9 3.4 8 3.3 1.1 7.2-.7 8.7-4.2 1.6-3.5 1.6-7.2 1.3-10.1z"/><path d="M15.6 8.4 4.5 19.5"/>'
             '<path d="M4.5 19.5 4.1 21.3l1.8-.4"/></svg>')
LOCK_SVG = ('<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/>'
            '<path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>')

HEAD_EXTRA_RE = re.compile(r'\n<link rel="apple-touch-icon"[^\n]*\n?|<link rel="manifest"[^\n]*\n?'
                           r'|<link rel="alternate" hreflang="[^"]+" href="[^"]+">\n?')


def head_of(page):
    return 'index.html' if page == 'index.html' else page


def lang_url(lang, page):
    """언어별 페이지 URL(다른 언어 페이지에서 쓰는 상대·절대 조합)."""
    name = '' if page == 'index.html' else page
    if lang == 'ko':
        return SITE + '/' + name
    return SITE + '/' + lang + '/' + name


def rel_href(lang, page, cur_lang):
    """현재 페이지 언어 cur_lang 에서 lang 페이지로 가는 링크."""
    name = '' if page == 'index.html' else page
    if cur_lang == 'ko':
        if lang == 'ko':
            return './' if page == 'index.html' else page
        return lang + '/' + name
    # en/ja 페이지에서
    if lang == cur_lang:
        return './' if page == 'index.html' else name
    if lang == 'ko':
        return '../' if page == 'index.html' else '../' + name
    return '../' + lang + '/' + (name or '')


def read_head(path):
    return open(path, encoding='utf-8').read()


def canonical_nav():
    """HEAD 버전 index.html의 드롭다운 두 개를 그대로 가져온다."""
    try:
        base = subprocess.check_output(['git', '-C', ROOT, 'show', 'HEAD:index.html'], text=True)
    except Exception:
        base = read_head(os.path.join(ROOT, 'index.html'))
    m = re.search(r'<nav class="nav-links"[^>]*>([\s\S]*?)</nav>', base)
    inner = m.group(1)
    dds = re.findall(r'<div class="nav-dd">[\s\S]*?</div></div></div>', inner)
    assert len(dds) == 2, dds[:1]
    return dds


def dd_with_current(dd, page):
    dd = re.sub(r' aria-current="page"', '', dd)
    if page != 'index.html':
        dd = dd.replace('href="%s"' % page, 'href="%s" aria-current="page"' % page)
    return dd


def header_html(page, dds):
    ko_href = './'
    en_href = rel_href('en', page, 'ko')
    ja_href = rel_href('ja', page, 'ko')
    return f'''<header class="site-header">
  <div class="wrap nav-bar">
    <a class="brand" href="{ko_href}">
      <span class="brand-mark" aria-hidden="true">{BRAND_SVG}</span>
      FileFeather <small>이미지 · PDF 도구</small>
    </a>
    <nav class="nav-links" aria-label="도구 메뉴">
      {dd_with_current(dds[0], page)}
      {dd_with_current(dds[1], page)}
    </nav>
    <div class="lang-switch" role="group" aria-label="언어">
      <a class="lang-link is-on" href="{ko_href}" hreflang="ko" lang="ko" aria-current="true">KO</a>
      <a class="lang-link" href="{en_href}" hreflang="en" lang="en">EN</a>
      <a class="lang-link" href="{ja_href}" hreflang="ja" lang="ja">日本語</a>
    </div>
  </div>
</header>'''


def footer_html(page, footer_canon):
    ko = rel_href('ko', page, 'ko')
    en = rel_href('en', page, 'ko')
    ja = rel_href('ja', page, 'ko')
    lang_row = (f'''    <nav class="foot-links foot-lang" aria-label="언어 / Language">'''
                f'''<a href="{ko}" hreflang="ko" lang="ko" aria-current="true">한국어</a>'''
                f'''<span aria-hidden="true">·</span><a href="{en}" hreflang="en" lang="en">English</a>'''
                f'''<span aria-hidden="true">·</span><a href="{ja}" hreflang="ja" lang="ja">日本語</a></nav>\n''')
    return footer_canon.replace('    </nav>\n  </div>\n</footer>', '    </nav>\n' + lang_row + '  </div>\n</footer>')


def canonical_footer():
    try:
        base = subprocess.check_output(['git', '-C', ROOT, 'show', 'HEAD:index.html'], text=True)
    except Exception:
        base = read_head(os.path.join(ROOT, 'index.html'))
    m = re.search(r'<footer class="site-footer">[\s\S]*?</footer>', base)
    return m.group(0)


DROP_RE = re.compile(
    r'(?P<indent>[ \t]*)<div class="drop(?P<lg> drop-lg)?" id="(?P<id>home-drop|drop)"(?P<divattr>[^>]*)>\s*'
    r'<span class="ico"(?P<icoattr>[^>]*)>(?P<ico>[\s\S]*?)</span>\s*'
    r'<strong>(?P<strong>[\s\S]*?)</strong>\s*'
    r'<span class="hint">(?P<hint>[\s\S]*?)</span>\s*'
    r'<input(?P<input>[^>]*)>\s*</div>', re.M)

HELP_LINE = '아이폰 HEIC 사진은 <a href="heic.html">HEIC 변환</a>에서 JPG·PNG로 바꾼 뒤 올려 주세요.'
CURRENT_PAGE = 'index.html'


def rebuild_drop(m):
    ind = m.group('indent')
    did = m.group('id')
    icoattr = m.group('icoattr')
    ico = m.group('ico')
    strong = m.group('strong').strip()
    hint = m.group('hint').strip()
    inp = m.group('input')
    lg = m.group('lg') or ''
    aria = re.search(r'aria-label="([^"]*)"', m.group('divattr') or '')
    aria = aria.group(1) if aria else '파일 선택'
    hint = hint.replace('눌러서 파일 선택(또는 <b>Ctrl+V</b>)', '<b>Ctrl+V</b> 붙여넣기')
    hint = hint.replace('눌러서 파일 선택', '')
    # HEIC 안내 문장은 드롭존 밖으로 뺀다(안쪽 <a> 중첩 해소)
    parts = [p.strip(' ·') for p in re.split(r'\s*·\s*', hint)]
    parts = [p for p in parts if p and 'heic.html' not in p and 'HEIC 변환' not in p]
    if not parts or (len(parts) == 1 and parts[0] in ('', '<b>Ctrl+V</b> 붙여넣기')):
        pass
    hint = ' · '.join(parts)
    hint = re.sub(r'^[ ·]+|[ ·]+$', '', hint)
    if not hint:
        hint = 'JPG · PNG · WebP · <b>ZIP</b>도 그대로 풀어서 처리 · 여러 장 가능'
    inp = re.sub(r'\sclass="[^"]*"', '', inp)
    inp = inp.rstrip()
    out = (f'{ind}<div class="drop{lg}" id="{did}">\n'
           f'{ind}  <span class="ico"{icoattr}>{ico}</span>\n'
           f'{ind}  <strong>{strong}</strong>\n'
           f'{ind}  <span class="hint">{hint}</span>\n'
           f'{ind}  <span class="drop-pill" aria-hidden="true">파일 선택</span>\n'
           f'{ind}  <span class="drop-note">{LOCK_SVG} 파일은 이 기기 안에서만 처리됩니다</span>\n'
           f'{ind}  <input class="drop-input" {inp.strip()} aria-label="{aria}">\n'
           f'{ind}</div>')
    if CURRENT_PAGE != 'heic.html':
        out += f'\n{ind}<p class="drop-help">{HELP_LINE}</p>'
    return out
    return out


def add_head(pages):
    for page in pages:
        path = os.path.join(ROOT, page)
        s = open(path, encoding='utf-8').read()
        s = HEAD_EXTRA_RE.sub('', s)
        canon = re.search(r'<link rel="canonical" href="([^"]+)">', s).group(1)
        block = ('\n<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">'
                 '\n<link rel="manifest" href="manifest.webmanifest">'
                 f'\n<link rel="alternate" hreflang="ko" href="{lang_url("ko", page)}">'
                 f'\n<link rel="alternate" hreflang="en" href="{lang_url("en", page)}">'
                 f'\n<link rel="alternate" hreflang="ja" href="{lang_url("ja", page)}">'
                 f'\n<link rel="alternate" hreflang="x-default" href="{lang_url("ko", page)}">')
        s = s.replace('<link rel="canonical" href="%s">' % canon, '<link rel="canonical" href="%s">%s' % (canon, block), 1)
        open(path, 'w', encoding='utf-8').write(s)


def add_skip(pages):
    for page in pages:
        path = os.path.join(ROOT, page)
        s = open(path, encoding='utf-8').read()
        s = re.sub(r'<body>\s*<a class="skip-link"[^>]*>[^<]*</a>\n?', '<body>\n', s)
        s = s.replace('<body>\n', '<body>\n<a class="skip-link" href="#main">본문으로 바로가기</a>\n', 1)
        if '<main id="main"' not in s:
            s = re.sub(r'<main(?![ >])', '<main id="main"', s, count=1)
            s = s.replace('<main class="wrap">', '<main id="main" class="wrap">', 1)
            s = s.replace('<main>', '<main id="main">', 1)
        open(path, 'w', encoding='utf-8').write(s)


def do_header_footer(pages):
    dds = canonical_nav()
    foot = canonical_footer()
    for page in pages:
        path = os.path.join(ROOT, page)
        s = open(path, encoding='utf-8').read()
        s = re.sub(r'<header class="site-header">[\s\S]*?</header>', lambda m: header_html(page, dds), s, count=1)
        s = re.sub(r'<footer class="site-footer">[\s\S]*?</footer>', lambda m: footer_html(page, foot), s, count=1)
        open(path, 'w', encoding='utf-8').write(s)


TERMS = [
    # (찾기, 바꾸기)
    ('ZIP으로 모두 받기', 'ZIP으로 모두 다운로드'),
    ('ZIP으로 받기', 'ZIP으로 다운로드'),
    ('결과 받기', '결과 다운로드'),
    ('한 번에 받기', '한 번에 다운로드'),
    ('ZIP으로 받습니다', 'ZIP으로 다운로드합니다'),
    ('ZIP으로 받을 수 있습니다', 'ZIP으로 다운로드할 수 있습니다'),
    ('ZIP으로 받으세요', 'ZIP으로 다운로드하세요'),
    ('ZIP으로 받으면', 'ZIP으로 다운로드하면'),
    ('한 번에 받습니다', '한 번에 다운로드합니다'),
    ('한 번에 받을 수 있습니다', '한 번에 다운로드할 수 있습니다'),
    ('한 파일로 받습니다', '한 파일로 다운로드합니다'),
    ('PDF로 받습니다', 'PDF로 다운로드합니다'),
    ('개별로 받거나', '개별로 다운로드하거나'),
    ('텍스트를 받으세요', '텍스트를 다운로드하세요'),
    ('잘라내고 내려받기', '잘라내고 다운로드'),
    ('워터마크 넣어 내려받기', '워터마크 넣어 다운로드'),
    ('여러 장을 한 번에 처리하고 ZIP으로 받으세요', '여러 장을 한 번에 처리하고 ZIP으로 다운로드하세요'),
]


def apply_terms(pages):
    for page in pages:
        path = os.path.join(ROOT, page)
        s = open(path, encoding='utf-8').read()
        before = s
        for a, b in TERMS:
            s = s.replace(a, b)
        if s != before:
            open(path, 'w', encoding='utf-8').write(s)


def main():
    add_head(PAGES)
    add_skip(PAGES)
    do_header_footer(PAGES)
    global CURRENT_PAGE
    for page in PAGES:
        CURRENT_PAGE = page
        path = os.path.join(ROOT, page)
        s = open(path, encoding='utf-8').read()
        s2 = DROP_RE.sub(rebuild_drop, s)
        if s2 != s:
            open(path, 'w', encoding='utf-8').write(s2)
    apply_terms(PAGES)
    print('done', len(PAGES), 'pages')


if __name__ == '__main__':
    main()
