"""ImgFeather 번역 단위 추출기 (HTML 파서 + 위치 추적).

번역 단위 = 한국어 텍스트를 직접 담은 가장 안쪽 요소의 innerHTML.
  - 안쪽 링크·이미지·id 가진 요소는 {{e0}} 토큰으로 가려서 번역문에서 순서를 바꿀 수 있게 한다.
  - data-i18n 이 붙은 요소는 건너뛴다(i18n.js가 런타임에 채움).
"""
import html
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 검색엔진 소유확인 파일(google*.html·naver*.html)은 페이지가 아니므로 번역·사이트맵 대상에서 뺀다.
KO_PAGES = [f for f in sorted(os.listdir(ROOT))
            if f.endswith('.html') and f != '404.html'
            and not f.startswith(('google', 'naver'))]
HANGUL = re.compile(r'[\uac00-\ud7a3]')

SAFE_INLINE = {'b', 'strong', 'em', 'i', 'code', 'br', 'small', 'sup', 'u', 'mark', 'kbd', 'abbr', 'span', 's', 'wbr'}
VOID = {'img', 'br', 'input', 'meta', 'link', 'hr', 'source', 'area', 'base', 'col', 'embed',
        'param', 'track', 'wbr'}
MASK_TAGS = {'a', 'img', 'svg', 'input', 'select', 'textarea', 'iframe', 'video', 'audio',
             'canvas', 'noscript', 'template', 'picture', 'object', 'embed', 'button'}
BLOCK = {'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'summary', 'dt', 'dd', 'td', 'th',
         'figcaption', 'option', 'label', 'title', 'div', 'section', 'article', 'aside', 'main',
         'header', 'footer', 'nav', 'legend', 'caption', 'fieldset', 'blockquote'}


class Node:
    __slots__ = ('tag', 'attrs', 'children', 'parent', 'istart', 'iend', 'outer_start', 'selfclose')

    def __init__(self, tag, attrs, parent):
        self.tag = tag
        self.attrs = attrs
        self.children = []
        self.parent = parent
        self.istart = None
        self.iend = None
        self.outer_start = None
        self.selfclose = False


class Builder(__import__('html.parser', fromlist=['HTMLParser']).HTMLParser):
    def __init__(self, raw):
        super().__init__(convert_charrefs=False)
        self.raw = raw
        self.line_starts = [0]
        for m in re.finditer('\n', raw):
            self.line_starts.append(m.end())
        self.root = Node('#doc', {}, None)
        self.stack = [self.root]

    def off(self):
        line, col = self.getpos()
        return self.line_starts[line - 1] + col

    def handle_starttag(self, tag, attrs):
        node = Node(tag, dict(attrs), self.stack[-1])
        node.outer_start = self.off()
        text = self.get_starttag_text() or ''
        node.istart = node.outer_start + len(text)
        self.stack[-1].children.append(node)
        if tag in VOID:
            node.selfclose = True
            node.iend = node.istart
        else:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        node = Node(tag, dict(attrs), self.stack[-1])
        node.outer_start = self.off()
        text = self.get_starttag_text() or ''
        node.istart = node.outer_start + len(text)
        node.iend = node.istart
        node.selfclose = True
        self.stack[-1].children.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                node = self.stack[i]
                if node.iend is None:
                    node.iend = self.off()
                del self.stack[i:]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)

    def handle_entityref(self, name):
        self.stack[-1].children.append('&%s;' % name)

    def handle_charref(self, name):
        self.stack[-1].children.append('&#%s;' % name)

    def handle_comment(self, data):
        self.stack[-1].children.append('<!--%s-->' % data)


def walk(node):
    yield node
    for c in node.children:
        if isinstance(c, Node):
            yield from walk(c)


def serialize(node):
    attrs = ''
    for k, v in node.attrs.items():
        attrs += ' %s="%s"' % (k, '' if v is None else v)
    if node.selfclose or node.tag in VOID:
        return '<%s%s>' % (node.tag, attrs)
    inner = ''.join(c if isinstance(c, str) else serialize(c) for c in node.children)
    return '<%s%s>%s</%s>' % (node.tag, attrs, inner, node.tag)


def normalize(s):
    return re.sub(r'\s+', ' ', s).strip()


def masked_key(node):
    """innerHTML에서 위험한 요소를 {{eN}}로 가린 키와 토큰 목록."""
    out = []
    tokens = []

    def rec(n):
        for c in n.children:
            if isinstance(c, str):
                out.append(c)
            else:
                if c.tag in MASK_TAGS or c.attrs or c.tag not in SAFE_INLINE:
                    tokens.append(serialize(c))
                    out.append('{{e%d}}' % (len(tokens) - 1))
                else:
                    out.append('<%s>' % c.tag)
                    rec(c)
                    out.append('</%s>' % c.tag)

    rec(node)
    return normalize(''.join(out)), tokens


class Unit:
    __slots__ = ('kind', 'key', 'node', 'orig', 'tokens', 'attr', 'pos')

    def __init__(self, kind, key, node, orig=None, tokens=None, attr=None, pos=None):
        self.kind = kind
        self.key = key
        self.node = node
        self.orig = orig
        self.tokens = tokens or []
        self.attr = attr
        self.pos = pos or 0


def collect_units(raw):
    b = Builder(raw)
    b.feed(raw)
    units = []
    covered = set()

    def visit(node, inside_unit):
        if node.tag in ('script', 'style', 'head', '#doc') and node.tag != '#doc':
            return
        if 'data-i18n' in node.attrs:
            return
        direct = ''.join(c for c in node.children if isinstance(c, str))
        has_direct = bool(HANGUL.search(direct))
        if has_direct and not inside_unit and node.tag not in ('html', 'body'):
            if node.istart is not None and node.iend is not None:
                key, tokens = masked_key(node)
                if key and HANGUL.search(key):
                    units.append(Unit('html', key, node, raw[node.istart:node.iend], tokens, pos=node.istart))
                    inside_unit = True
        for c in node.children:
            if isinstance(c, Node):
                if inside_unit:
                    covered.add(id(c))
                    continue
                visit(c, False)

    visit(b.root, False)

    # 속성
    for node in walk(b.root):
        for a in ('aria-label', 'placeholder', 'title', 'alt'):
            v = node.attrs.get(a)
            if v and HANGUL.search(v):
                units.append(Unit('attr:' + a, normalize(v), node, attr=a))
        if node.tag == 'meta':
            prop = node.attrs.get('property') or node.attrs.get('name') or ''
            v = node.attrs.get('content')
            if v and HANGUL.search(v) and prop != 'og:locale':
                units.append(Unit('meta:' + prop, normalize(v), node, attr='content'))

    # JSON-LD
    for node in walk(b.root):
        if node.tag == 'script' and (node.attrs.get('type') or '') == 'application/ld+json':
            body = raw[node.istart:node.iend]
            for s in json_strings(body):
                if HANGUL.search(s):
                    units.append(Unit('jsonld', normalize(s), node))
    units.sort(key=lambda u: (u.pos or 0))
    return units


def json_strings(text):
    out = []

    def rec(v):
        if isinstance(v, str):
            out.append(v)
        elif isinstance(v, list):
            for x in v:
                rec(x)
        elif isinstance(v, dict):
            for x in v.values():
                rec(x)

    try:
        rec(json.loads(text))
    except Exception:
        pass
    return out


def unique_keys(units):
    keys = []
    for u in units:
        if u.key not in keys:
            keys.append(u.key)
    return keys
