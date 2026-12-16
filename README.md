# ImgFeather

브라우저에서 바로 쓰는 이미지 도구 13종 — **제출용 파이프라인 · 압축 · 크기 조절 · 자르기 · 포맷 변환 · 워터마크 · HEIC 변환 · 흰 배경 제거 · 사진 PDF · EXIF 제거 · 회전·뒤집기 · 이미지 합치기 · PDF → 이미지**.

사진은 서버로 전송되지 않습니다. 모든 처리는 브라우저의 Canvas API로 기기 안에서 실행되고,
결과 파일도 사용자의 기기로 바로 저장됩니다. ZIP 해제(fflate)와 HEIC 해독(heic2any), PDF 생성과
PDF 열기(pdf.js)도 사이트에 함께 둔 로컬 파일로 처리하므로 CDN이 끊겨도 동작합니다.

- 라이브: https://doowoki1.github.io/img-studio/
- 정적 사이트(GitHub Pages, `main` 브랜치 `/`) — 빌드 과정 없음

## 페이지

| 파일 | 기능 |
| --- | --- |
| `index.html` | 워크벤치형 첫 화면 — 제출용 파이프라인 소개, 13종 도구를 용도별(제출·용량 / 변환·문서·도장 / 정리·추출)로 묶은 허브. 드롭존(·`Ctrl+V`)에서 사진이나 **ZIP**을 올리고 도구를 고르면 IndexedDB로 넘겨 바로 시작 |
| `pipeline.html` | **제출용 파이프라인** — 1) 리사이즈(긴 변 최대) → 2) 목표 용량 압축(100KB·200KB·500KB·1MB / 품질) → 3) **EXIF·GPS·XMP·IPTC 제거**. 목적별 프리셋(이력서·관공서 200KB·1200px / 스마트스토어 1000×1000·500KB / 초경량 웹 100KB·1600px / 사용자 지정), 처리 전후 파일 크기·해상도·메타데이터 상태 표시, ZIP 입력 → 폴더 구조 유지 ZIP 출력 |
| `compress.html` | **품질(%) 모드** + **목표 용량 모드(100KB·200KB·500KB·1MB·직접 입력)**, 이진 탐색으로 목표 이하 자동 맞춤(필요 시 해상도 축소), 원본·결과 비교 모달, 일괄 처리, 개별/ZIP 다운로드 |
| `resize.html` | 픽셀 지정(비율 고정) / 25·50·75·100% 프리셋, 일괄 처리 |
| `crop.html` | 드래그 크롭, 1:1·4:3·16:9 비율, 90° 회전, 키보드 미세 조정 |
| `convert.html` | JPG / PNG / WebP 상호 변환, 품질, 투명→JPG 배경색 |
| `watermark.html` | 텍스트·로고 이미지 워터마크, 색상 프리셋+컬러 피커, 9분할·타일 반복, 실시간 미리보기, 여러 장 일괄 + ZIP |
| `heic.html` | 아이폰 **HEIC/HEIF → JPG·PNG**, JPG 품질, ZIP 입력·ZIP 다운로드, 해독 엔진 로컬 번들(이 페이지만 로드) |
| `white-bg.html` | **흰 배경 제거(투명 PNG)** — 도장·서명 스캔에 적합. 허용 오차·페더링 슬라이더, 색 강조, 체커보드 실시간 미리보기, ZIP 입출력 |
| `to-pdf.html` | **사진 → PDF**(표준 PDF 1.4 직접 생성), 순서 위·아래 이동, A4 세로·가로·이미지 크기, 여백 없음·보통, 가로 페이지에서 세로 사진 자동 회전 |
| `exif.html` | **EXIF 메타데이터 제거** — 올린 파일에서 GPS·카메라 기종·촬영 시각·방향·XMP·IPTC를 읽어 파일별로 표시하고, Canvas 재인코딩 결과를 같은 판독기로 재스캔해 **메타데이터 0건**을 확인. ZIP 입력 → 폴더 구조 유지 ZIP(`imgfeather-exif-clean.zip`) |
| `rotate.html` | **회전·뒤집기** — 90° 왼쪽·오른쪽, 180°, 좌우·상하 반전. 사진마다 각도·반전 상태를 두고 미리보기, '모든 사진에 적용' 일괄 처리, ZIP(`imgfeather-rotated.zip`) |
| `merge.html` | **이미지 합치기** — 가로·세로 이어붙이기, 2~4열 그리드, 간격(0~80px)·배경색·형식(JPG·PNG·WebP), 순서 ↑↓, 실시간 미리보기, `imgfeather-merged.*` |
| `pdf-to-img.html` | **PDF → 이미지** — 로컬 `pdf.js`로 페이지 수·페이지별 미리보기, 체크 또는 `1-3, 5` 범위 선택, JPG·PNG·WebP, 1x·2x 배율, 개별 저장 또는 ZIP(`imgfeather-pdf-pages.zip`) |
| `privacy.html` | 개인정보처리방침 — 이미지가 서버로 전송되지 않고 브라우저(Canvas/WASM)에서만 처리됨을 명시, 브라우저 임시 저장·쿠키·광고 안내 |
| `terms.html` | 이용약관 — 무료 클라이언트 사이드 도구의 이용 조건, 보증과 책임의 한계 |
| `contact.html` | 문의하기 — GitHub 이슈로 버그·제안 접수(개인 이메일·전화번호는 안내하지 않음) |
| `404.html` | 없는 페이지 안내 |

`assets/` — 공통 스타일(`style.css`, 딥 틸/에메랄드 + 클린 슬레이트), **다국어 사전·헬퍼(`i18n.js`)**,
공통 유틸(`common.js`: 디코딩·Blob·무의존 Store ZIP 생성·**ZIP 입력 해제**·**메타데이터(EXIF/XMP/IPTC) 판독**
·HEIC 안내·`Ctrl+V`·IndexedDB 전달), 첫 화면 스크립트(`home.js`), `pipeline.js`, 페이지별 스크립트,
`vendor/fflate.min.js`(ZIP 해제, 약 32KB), `vendor/heic2any.min.js`(HEIC 해독, `heic.html`에서만 로드),
`vendor/pdf.min.js` + `vendor/pdf.worker.min.js`(pdf.js 3.11.174 UMD, `pdf-to-img.html`에서만 로드).
`sitemap.xml`, `robots.txt`, `favicon.svg`(깃털 심볼), `assets/og.png`(1200×630) 포함.

## 제출용 파이프라인 동작 방식

- 세 단계는 한 화면에서 순서대로 실행됩니다: 긴 변 리사이즈 → 목표 용량 압축(품질 이진 탐색, 필요 시
  해상도 추가 축소) → EXIF 제거.
- 결과 파일은 원본을 복사하지 않고 **Canvas로 새로 인코딩**하므로 EXIF(GPS·기종·촬영 시각),
  XMP, IPTC, 주석이 남지 않습니다. EXIF Orientation은 `createImageBitmap({imageOrientation:'from-image'})`
  으로 픽셀에 반영되어 사진이 바로 서게 저장됩니다.
- 처리 후 결과 Blob을 `readMeta()`로 다시 검사해 남은 흔적이 0건인지 확인하고, 원본에 무엇이
  들어 있었는지와 함께 결과 줄에 표시합니다.
- ZIP으로 들어온 사진은 결과 ZIP에서 원래 폴더 경로를 유지하고, 파일명 뒤에 목표 용량(`-200kb`)이 붙습니다.

## 다국어(i18n)

- `assets/i18n.js`가 `ko` · `en` · `ja` 사전(각 226키)을 들고 있고, 모든 페이지가 `common.js`보다 먼저 읽습니다.
- 언어는 `<html lang>` 으로 정해지며, 값이 없거나 지원하지 않는 언어면 `ko`로 동작합니다.
  (`ko-KR`처럼 지역이 붙어도 기본 언어로 인식)
- 도구 스크립트의 버튼·토스트·진행률·오류 문구는 모두 `t('key')` / `t('key', { 변수 })` 로 읽습니다.
  (`IMF.t` 로도 같은 함수를 씁니다.)
- 세 언어의 키 집합은 항상 같아야 합니다(검사 스크립트로 확인).
- 정적 HTML 문구는 아직 한국어 그대로이고, 다음 단계에서 `/en/`, `/ja/` 페이지를 만들 때
  `data-i18n` 속성과 `IMF_I18N.apply()` 를 씁니다.

## 로컬에서 보기

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

## 참고

- 결과 ZIP은 순수 JS Store(무압축) 방식으로 만들어 외부 CDN 없이 동작하고, ZIP으로 들어온 사진은
  결과 ZIP 안에서 원래 폴더 경로를 유지합니다. ZIP 입력은 Deflate·Store 모두 지원합니다.
- `canvas.toBlob`으로 인코딩하므로 브라우저가 지원하지 않는 형식(예: WebP 미지원 브라우저)은
  선택지에서 비활성화됩니다.
- GIF 등 애니메이션 이미지는 첫 프레임만 처리됩니다.
- 아이폰 HEIC는 일반 도구에서 걸러 `heic.html`로 안내하고, HEIC 변환 도구에서 JPG·PNG로 바꿉니다.
- 목표 용량 압축은 품질을 이진 탐색하고, 그래도 넘으면 해상도를 단계적으로 줄여 목표를 지킵니다.
  PNG는 무손실이라 품질 조절이 되지 않으므로 목표 용량 모드에서는 JPG·WebP를 권장합니다.
- 흰 배경 제거는 알파 값을 0으로 만든 PNG로 저장합니다(JPEG는 투명 미지원).
- 사진 PDF는 긴 변 2400px까지 담고 JPEG(DCTDecode)로 삽입합니다.
- 정적 자산은 `?v=` 쿼리로 캐시를 무효화합니다. 파일을 고치면 버전을 올리세요(현재 `v=16`).
- 회전·합치기·EXIF 제거는 Canvas로 다시 그려 저장하며, JPG 품질은 92%입니다. 합치기는 결과가
  16,000px을 넘거나 8,000만 픽셀을 넘으면 저장을 막고 안내합니다. PDF → 이미지는 1x가 약 72dpi,
  2x가 약 144dpi입니다.
