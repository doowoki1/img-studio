# IMG Studio

브라우저에서 바로 쓰는 이미지 도구 5종 — **압축 · 크기 조절 · 자르기 · 포맷 변환 · 워터마크**.

사진은 서버로 전송되지 않습니다. 모든 처리는 브라우저의 Canvas API로 기기 안에서 실행되고,
결과 파일도 사용자의 기기로 바로 저장됩니다.

- 라이브: https://doowoki1.github.io/img-studio/
- 정적 사이트(GitHub Pages, `main` 브랜치 `/`) — 빌드 과정 없음, 외부 라이브러리·CDN 의존 없음

## 페이지

| 파일 | 기능 |
| --- | --- |
| `index.html` | 서비스 소개 + 5종 도구 허브 |
| `compress.html` | 품질 조절 압축, 원본 대비 감소율, 일괄 처리, 개별/ZIP 다운로드 |
| `resize.html` | 픽셀 지정(비율 고정) / 25·50·75·100% 프리셋, 일괄 처리 |
| `crop.html` | 드래그 크롭, 1:1·4:3·16:9 비율, 90° 회전 |
| `convert.html` | JPG / PNG / WebP 상호 변환, 품질, 투명→JPG 배경색 |
| `watermark.html` | 텍스트 워터마크(문구·크기·색상·투명도), 9분할 위치·타일 반복, 실시간 미리보기 |
| `404.html` | 없는 페이지 안내 |

`assets/` — 공통 스타일(`style.css`), 공통 유틸(`common.js`: 디코딩·Blob·무의존 Store ZIP),
페이지별 스크립트. `sitemap.xml`, `robots.txt`, `favicon.svg`, `assets/og.png` 포함.

## 로컬에서 보기

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

## 참고

- ZIP은 순수 JS Store(무압축) 방식으로 만들어 외부 CDN이 끊겨도 동작합니다.
- `canvas.toBlob`으로 인코딩하므로 브라우저가 지원하지 않는 형식(예: WebP 미지원 브라우저)은
  선택지에서 비활성화됩니다.
- GIF 등 애니메이션 이미지는 첫 프레임만 처리됩니다.
