#!/usr/bin/env python3
"""도구 페이지에 BreadcrumbList · SoftwareApplication 구조화 데이터를 넣는다(멱등)."""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://doowoki1.github.io/img-studio'
IMAGE = ['compress.html', 'convert.html', 'heic.html', 'to-pdf.html', 'merge.html', 'rotate.html',
         'resize.html', 'crop.html', 'watermark.html', 'white-bg.html', 'exif.html']
PDF = ['pdf-compress.html', 'text-to-pdf.html', 'pdf-to-img.html', 'pdf-merge.html', 'pdf-organize.html',
       'pdf-split.html', 'pdf-delete.html', 'pdf-rotate.html', 'pdf-crop.html', 'pdf-watermark.html',
       'pdf-page-number.html', 'pdf-redact.html', 'pdf-metadata.html', 'pdf-sign.html', 'pdf-flatten.html',
       'pdf-ocr.html', 'pdf-text.html']
EXTRA = ['pipeline.html']
POLICY = ['privacy.html', 'terms.html', 'contact.html']

MARK = '<!--ff-jsonld-->'


def head_blocks(page, h1, desc):
    cat = '이미지 도구' if page in IMAGE else ('PDF 도구' if page in PDF else '부가 도구')
    anchor = '#tg-image' if page in IMAGE else ('#tg-pdf' if page in PDF else '#tg-extra')
    appcat = 'MultimediaApplication' if page in IMAGE else 'BusinessApplication'
    url = SITE + '/' + page
    crumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "FileFeather", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": cat, "item": SITE + "/" + anchor},
            {"@type": "ListItem", "position": 3, "name": h1, "item": url},
        ],
    }
    app = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": h1,
        "url": url,
        "applicationCategory": appcat,
        "operatingSystem": "Any (web browser)",
        "browserRequirements": "Requires JavaScript",
        "inLanguage": "ko",
        "isAccessibleForFree": True,
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"},
        "description": desc[:300],
        "isPartOf": {"@type": "WebSite", "name": "FileFeather", "url": SITE + "/"},
    }
    out = ''
    if page in POLICY:
        out = '<script type="application/ld+json">\n' + json.dumps(crumbs, ensure_ascii=False, indent=2) + '\n</script>'
    else:
        out = ('<script type="application/ld+json">\n' + json.dumps(crumbs, ensure_ascii=False, indent=2) + '\n</script>\n'
               '<script type="application/ld+json">\n' + json.dumps(app, ensure_ascii=False, indent=2) + '\n</script>')
    return out


def main():
    for page in IMAGE + PDF + EXTRA + POLICY:
        path = os.path.join(ROOT, page)
        s = open(path, encoding='utf-8').read()
        s = re.sub(r'<!--ff-jsonld-->[\s\S]*?(?=</head>)', '', s)
        h1m = re.search(r'<h1>([\s\S]*?)</h1>', s)
        h1 = re.sub(r'<[^>]+>', '', h1m.group(1)).strip() if h1m else page
        descm = re.search(r'<meta name="description" content="([^"]*)"', s)
        desc = descm.group(1) if descm else h1
        block = MARK + '\n' + head_blocks(page, h1, desc) + '\n'
        s = s.replace('</head>', block + '</head>', 1)
        open(path, 'w', encoding='utf-8').write(s)
        print('jsonld', page)


if __name__ == '__main__':
    main()
