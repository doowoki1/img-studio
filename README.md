# ImgFeather

> 2026-12-17: 다국어(ko·en·ja) 정적 페이지, 언어 전환, 연락 폼, 드롭존 접근성 개편 반영.
> 빌드 도구는 배포 루트 밖(`work/img-studio-tools/`)에 둔다 — `/tools/*` 가 웹에 공개되지 않도록 2026-12-17에 옮겼다.
> 빌드: `IMGSTUDIO_ROOT=<이 저장소 경로> python3 tm_extract.py && python3 merge_tr.py && python3 build_i18n.py` (도구 폴더에서 실행)
> 번역 원문: `img-studio-tools/todo/<page>.ko.txt`, 번역문: `img-studio-tools/tr/<lang>/<page>.txt`, 사전: `i18n/<lang>/<page>.json`(저장소 안)
> `/en/`, `/ja/` 는 생성물이므로 직접 고치지 말고 ko 원본과 번역 파일을 고친 뒤 다시 빌드한다.

브라우저에서 바로 쓰는 **이미지 11종 + PDF 17종 + 제출용 파이프라인 1종 = 도구 29종**.
압축·포맷 변환·HEIC 변환·사진 → PDF·이미지 합치기·회전·뒤집기·크기 조절·자르기·워터마크·흰 배경 제거·EXIF 제거,
그리고 PDF 압축·TXT/CSV → PDF·PDF → 이미지·합치기·페이지 정리·추출·나누기·페이지 삭제·회전·자르기·워터마크·페이지 번호·개인정보 가리기·메타데이터 제거·서명·평면화·OCR·텍스트 추출.

파일의 사진과 PDF는 서버로 전송되지 않습니다. 모든 처리는 브라우저 안에서 실행되고 결과 파일도 이용자의 기기로 바로 저장됩니다.
ZIP 해제(fflate), HEIC 해독(heic2any), PDF 편집(pdf-lib), PDF 보기(pdf.js), OCR(Tesseract.js와 인식 언어 데이터),
한국어 글꼴(fontkit, Noto Sans KR)도 사이트에 함께 둔 로컬 파일로 처리하므로 CDN이 끊겨도 동작합니다.

- 라이브: https://imgfeather.com/
- 정적 사이트(GitHub Pages, `main` 브랜치 `/`) — 빌드 과정 없음
- 결과 파일 이름은 **원본 파일 이름 그대로**(형식이 바뀔 때만 확장자 교체), 결과 ZIP은 `imgfeather-*.zip`

## 페이지

### 홈

| 파일 | 기능 |
| --- | --- |
| `index.html` | 컴팩트 히어로 아래 **ImgFeather만의 강점** 카드 4종, **이미지 도구**·**PDF 도구** 섹션별 29개 컬러 아이콘 카드 그리드(탭 없음). 상단 메뉴는 컬러 아이콘이 붙은 `이미지 도구 ▾` · `PDF 도구 ▾` 드롭다운. 사진을 먼저 올려 도구로 넘기는 빠른 업로드와, 최하단의 제출용 파이프라인 안내 포함 |

### 이미지 도구 (11)

| 파일 | 기능 |
| --- | --- |
| `compress.html` | 품질(%) 모드 + 목표 용량 모드(100KB·200KB·500KB·1MB·직접 입력), 이진 탐색으로 목표 이하 자동 맞춤, 원본·결과 비교 모달, 일괄 처리, 개별/ZIP 다운로드 |
| `resize.html` | 픽셀 지정(비율 고정) / 25·50·75·100% 프리셋, 일괄 처리 |
| `crop.html` | 드래그 크롭, 1:1·4:3·16:9 비율, 90° 회전, 키보드 미세 조정, 여러 장 순차 연결 |
| `convert.html` | JPG / PNG / WebP 상호 변환, 품질, 투명→JPG 배경색 |
| `watermark.html` | 텍스트·로고 이미지 워터마크, 색상 프리셋+컬러 피커, 9분할·타일 반복, 실시간 미리보기, 일괄 + ZIP |
| `heic.html` | 아이폰 HEIC/HEIF → JPG·PNG, JPG 품질, ZIP 입력·ZIP 다운로드, 해독 엔진 로컬 번들 |
| `white-bg.html` | 흰 배경 제거(투명 PNG) — 도장·서명 스캔. 허용 오차·페더링, 색 강조, 체커보드 미리보기, ZIP 입출력 |
| `exif.html` | EXIF·GPS·XMP·IPTC 제거 — 판독 → Canvas 재인코딩 → 재스캔으로 메타데이터 0건 확인, 폴더 구조 유지 ZIP |
| `rotate.html` | 회전·뒤집기 — 90° 왼쪽·오른쪽, 180°, 좌우·상하 반전, 사진별 상태와 미리보기, 일괄 처리 |
| `merge.html` | 이미지 합치기 — 가로·세로 이어붙이기, 2~4열 그리드, 간격·배경색·형식, 순서 변경, 실시간 미리보기 |
| `to-pdf.html` | 사진 → PDF — 사진 여러 장/ZIP → PDF, 순서 변경, A4 세로·가로·이미지 크기, 여백, 자동 회전 |

### PDF 도구 (17)

| 파일 | 기능 |
| --- | --- |
| `pdf-organize.html` | PDF 페이지 정리·추출 — 썸네일 그리드에서 끌기/←→↑↓로 순서 변경, 복제·삭제, 선택 페이지 추출(`원본이름-추출.pdf`), pdf-lib + pdf.js |
| `pdf-merge.html` | PDF 합치기 — 순서 바꾸기(↑↓·A→Z·Z→A), ZIP 입력, 결과 `imgfeather-merged.pdf` |
| `pdf-split.html` | PDF 나누기 — 페이지 범위(`1-3, 5`)마다 또는 페이지마다 분리, ZIP(`imgfeather-split.zip`) |
| `pdf-compress.html` | PDF 압축 — 목표 용량(100KB~5MB)에 맞춰 다시 저장 또는 페이지 이미지 재렌더로 이진 탐색 |
| `pdf-rotate.html` | PDF 회전 — 모든 페이지를 90°·180°·270° |
| `pdf-delete.html` | 페이지 삭제 — `2, 4-6`처럼 입력한 페이지 제거 |
| `pdf-watermark.html` | PDF 워터마크 — 한글 문구도 캔버스로 그려 35° 대각선, 투명도·크기 선택 |
| `pdf-page-number.html` | 페이지 번호 — 아래/위·가운데/오른쪽, `1`·`1 / 10`·`- 1 -` |
| `pdf-metadata.html` | PDF 메타데이터 제거 — Info 사전과 XMP 제거 후 재판독으로 남은 흔적 확인 |
| `pdf-sign.html` | 서명 넣기 — 손그림 서명 패드, 미리보기 위에서 끌어 위치 지정, 페이지 범위 선택, 여러 파일 일괄 |
| `pdf-redact.html` | 개인정보 가리기 — 미리보기에서 드래그해 박스, 모두 검게 칠해 이미지 PDF로 평탄화 |
| `pdf-ocr.html` | OCR 문자 인식 — 로컬 Tesseract.js(한국어+영어), txt 또는 검색 가능한 PDF(Noto Sans KR·fontkit) |
| `pdf-text.html` | 텍스트 추출 — 페이지 구분과 함께 txt, 미리보기·복사, 일괄 ZIP |
| `pdf-crop.html` | PDF 자르기 — pdf.js 미리보기에서 드래그로 영역 지정(이동·모서리 조절), MediaBox·CropBox만 조정해 벡터·텍스트 품질 유지, 모든 페이지/현재 페이지만 |
| `pdf-flatten.html` | PDF 평면화 — 150·200·300dpi 이미지로 렌더링해 새 PDF로 저장, 결과 글자 레이어 0건 확인 |
| `text-to-pdf.html` | TXT·CSV → PDF — txt/csv/md 파일·붙여넣기 → A4 PDF, CSV 표(머리글 반복), Markdown 제목, 로컬 Noto Sans KR, A→Z·Z→A 정렬·ZIP |
| `pdf-to-img.html` | PDF → 이미지 — 페이지별 미리보기, 체크·범위(`1-3, 5`) 선택, JPG·PNG·WebP, 1x·2x, ZIP |

### 제출용 파이프라인 · 정책

| 파일 | 기능 |
| --- | --- |
| `pipeline.html` | 제출용 파이프라인 — 리사이즈(긴 변 최대) → 목표 용량 압축 → EXIF·GPS·XMP·IPTC 제거. 첫 화면 최하단 부가 도구 영역에서 조용히 안내 |
| `privacy.html` | 개인정보처리방침 — 이미지·PDF가 서버로 전송되지 않고 브라우저(Canvas/WASM)에서만 처리됨을 명시 |
| `terms.html` | 이용약관 — 무료 클라이언트 사이드 이미지·PDF 도구의 이용 조건 |
| `contact.html` | 문의하기 — GitHub 이슈로 접수(개인 이메일·전화번호 안내 없음) |
| `404.html` | 없는 페이지 안내 |

## 공통 구조

- `assets/style.css` — 딥 틸/에메랄드 + 클린 슬레이트 디자인, 드롭다운 메뉴·도구 탭·PDF 미리보기·서명 패드·가리기 박스 스타일
- `assets/i18n.js` — `ko` · `en` · `ja` 사전(각 312키, 세 언어 키 집합 100% 일치), `t('key')` 헬퍼
- `assets/common.js` — 디코딩·Blob·무의존 Store ZIP 생성·ZIP 입력 해제·메타데이터 판독·HEIC 안내·IndexedDB 핸드오프
- `assets/nav.js` — `이미지 도구 ▾` · `PDF 도구 ▾` 드롭다운 토글(바깥 클릭·Escape 닫기)
- `assets/pdf-tools.js` — PDF 도구 공통: 로컬 pdf-lib/pdf.js 래퍼, ZIP 펼치기, 원본 파일명 유지, 결과 목록·정렬 바·ZIP 다운로드
- `assets/pdf-*.js` — PDF 도구 스크립트 (신규 `pdf-organize.js`·`pdf-crop.js`·`pdf-flatten.js`·`text-to-pdf.js` 포함)
- `assets/style.css` — 카테고리별 컬러 아이콘(7색)·강점 카드·컴팩트 도구 그리드 스타일
- `assets/vendor/` — `fflate.min.js`, `heic2any.min.js`, `pdf.min.js` + `pdf.worker.min.js`(pdf.js 3.11.174), `pdf-lib.min.js`(1.17.1), `fontkit.umd.min.js`, `tesseract/`(tesseract.js 5.1.1 + core), `tessdata/`(kor·eng fast), `fonts/noto-sans-kr-subset.ttf(한글 음절 서브셋 TrueType)`
- `sitemap.xml`(33 URL), `robots.txt`, `favicon.svg`, `assets/og.png`(1200×630) — 캐시 버스팅 `?v=19` 전 페이지 통일

## 로컬에서 보기

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

## 참고

- 결과 ZIP은 순수 JS Store(무압축) 방식으로 만들어 외부 CDN 없이 동작하고, ZIP으로 들어온 파일은 결과 ZIP 안에서 원래 폴더 경로를 유지합니다.
- OCR 첫 실행은 인식 엔진과 언어 데이터를 사이트에서 내려받으므로 몇 초 걸립니다. 이후에는 브라우저 캐시를 씁니다.
- 암호가 걸린 PDF는 열리지 않습니다. 암호를 푼 뒤 올려 주세요.
