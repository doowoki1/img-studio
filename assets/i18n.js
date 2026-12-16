/* ImgFeather — 다국어(i18n) 사전과 헬퍼
   common.js보다 먼저 로드합니다.
   <html lang="ko|en|ja"> 값을 읽어 언어를 고르고, 값이 없거나 지원하지 않는 언어면 ko로 동작합니다.
   도구 스크립트는 t('key') / t('key', { 변수 }) 로 UI 문구를 읽습니다. (IMF.t 로도 같은 함수를 씁니다.)
   아직 /en/, /ja/ 페이지는 없고, 이 파일은 다음 단계의 다국어 페이지를 위한 기반입니다. */
(function () {
  'use strict';

  var DEFAULT_LANG = 'ko';
  var SUPPORTED = ['ko', 'en', 'ja'];

  var dict = {
    ko: {
      /* ── 공통 ─────────────────────────────────── */
      'common.action.goto': '이동',
      'common.heic.msg': '아이폰 HEIC 사진은 일반 도구에서 바로 열 수 없습니다. HEIC 변환 도구에서 JPG·PNG로 바꾼 뒤 사용하세요.',
      'common.heic.action': 'HEIC 변환 도구로 이동',
      'common.memory.count': '{count}장을 한 번에 처리하면 기기 메모리가 부족해 느려지거나 멈출 수 있어요. 10~20장씩 나눠 처리하는 편이 안전합니다.',
      'common.memory.bytes': '고른 사진이 모두 {size}입니다. 20장 이하 또는 80MB 이하로 나눠 처리하면 더 안정적이에요.',
      'common.error.decode': '이미지를 열 수 없습니다.',
      'common.error.encode': '결과 파일을 만들지 못했습니다.',
      'common.error.unknown': '알 수 없는 오류',
      'common.error.zipLib': 'ZIP 해제 모듈을 불러오지 못했습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.',
      'common.error.zipRead': 'ZIP 파일을 읽지 못했습니다.',
      'common.error.zipUnzip': 'ZIP을 풀지 못했습니다. 암호가 걸렸거나 손상된 ZIP일 수 있습니다.',
      'common.zip.empty': 'ZIP 안에 쓸 수 있는 이미지가 없습니다.',
      'common.zip.extracted': 'ZIP에서 사진 {count}장을 꺼냈습니다.',
      'common.files.onlyImages': '이미지 파일과 ZIP만 사용할 수 있어요. (JPG · PNG · WebP · GIF · HEIC · ZIP)',
      'common.files.readFail': '파일을 읽지 못했습니다: {error}',
      'common.paste.added': '붙여넣은 이미지 {count}장을 추가했습니다.',
      'common.idb.unsupported': '이 브라우저는 IndexedDB를 지원하지 않습니다.',
      'common.idb.openFail': '저장소를 열지 못했습니다.',
      'common.idb.error': '저장소 오류',
      'common.handoff.notFound': '넘겨받은 사진을 찾지 못했습니다. 파일을 다시 올려 주세요.',
      'common.handoff.openFail': '넘겨받은 사진을 열지 못했습니다. 파일을 다시 올려 주세요.',
      'common.handoff.loadFail': '넘겨받은 사진을 불러오지 못했습니다. 파일을 다시 올려 주세요.',
      'common.handoff.started': '넘겨받은 사진 {count}장으로 바로 시작합니다.',
      'common.row.preparing': '준비 중…',
      'common.row.failed': '처리할 수 없습니다: {error}',
      'common.row.failedConvert': '변환할 수 없습니다: {error}',
      'common.btn.download': '다운로드',
      'common.btn.keepOriginal': '원본 받기',
      'common.btn.removeAria': '{name} 목록에서 빼기',
      'common.working.short': '처리 중…',
      'common.zipAll': 'ZIP으로 모두 받기 ({count})',
      'common.zipOne': '결과 받기',
      'common.zip.making': 'ZIP 만드는 중…',
      'common.zip.created': 'ZIP 파일을 만들었습니다.',
      'common.zip.failed': 'ZIP을 만들지 못했습니다.',
      'common.zip.failedDetail': 'ZIP을 만들지 못했습니다: {error}',
      'common.percent.decrease': '{pct}% 감소',
      'common.percent.increase': '{pct}% 증가',

      /* ── 홈 ───────────────────────────────────── */
      'home.photoName': '사진 {n}',
      'home.photo': '사진',
      'home.more': '외 {count}장',
      'home.uploaded': '사진 {count}장을 올렸습니다. 아래에서 할 작업을 골라 주세요.',
      'home.cleared': '올린 사진을 비웠습니다.',
      'home.needFiles': '먼저 사진을 올려 주세요.',
      'home.transferring': '넘기는 중…',
      'home.transferFail': '사진을 넘기지 못했습니다. 도구 화면에서 직접 올려 주세요.',

      /* ── 압축 ─────────────────────────────────── */
      'compress.q95': '인쇄·원본 보관에 좋습니다. 용량 감소는 작습니다.',
      'compress.q85': '화질 손실이 거의 없습니다. 보관용으로 좋습니다.',
      'compress.q75': '웹·앱 업로드에 충분한 품질입니다. 대부분 눈으로 구분하기 어렵습니다.',
      'compress.q60': '눈에 띄게 가벼워집니다. 썸네일·미리보기에 적합합니다.',
      'compress.q0': '용량은 크게 줄지만 화질 저하가 보일 수 있습니다. 아래 비교로 확인하세요.',
      'compress.qualityNote': '{pct}% — {note}',
      'compress.thumbTitle': '원본과 비교',
      'compress.btnCompare': '비교',
      'compress.btnCompareTitle': '원본과 압축 결과를 나란히 비교',
      'compress.row.keptTarget': '이미 목표 이하 (원본 유지)',
      'compress.row.keptOptimal': '이미 최적 (원본 유지)',
      'compress.row.targetMet': '목표 {size} 이하',
      'compress.row.targetOver': '목표 초과 — 목표를 올리거나 해상도 줄이기를 켜 주세요',
      'compress.row.increase': '{pct}% 증가 · 다른 형식을 권장',
      'compress.cmp.title': '{name} — 원본 · 압축 결과 비교',
      'compress.cmp.kept': '원본 그대로 (이미 최적)',
      'compress.cmp.meta': '{size} · {change}',
      'compress.sum.noSave': '감소 없음',
      'compress.target.keptDetail': '원본 {size} ≤ 목표 {target}',
      'compress.target.quality': '품질 {pct}%',
      'compress.target.lossless': '무손실',
      'compress.error.target': '{target}까지 줄이지 못했습니다. 해상도 줄이기를 켜거나 목표를 올려 주세요.',
      'compress.target.note': '품질을 자동으로 조절해 결과가 {target} 이하가 되도록 맞춥니다. 목표를 지키기 위해 해상도를 줄인 경우 결과 목록에 표시됩니다.',

      /* ── 리사이즈 ─────────────────────────────── */
      'resize.ratioLocked': '비율을 고정하면 가로 값에 맞춰 세로가 사진마다 자동으로 계산됩니다.',
      'resize.ratioFree': '비율 고정을 풀면 입력한 가로·세로 크기 그대로 저장됩니다(사진이 늘어날 수 있음).',
      'resize.pxHint': '원본 {w}×{h}',

      /* ── 자르기 ───────────────────────────────── */
      'crop.openFail': '이미지를 열 수 없습니다. 다른 파일을 시도해 주세요.',
      'crop.oneAtATime': '자르기는 한 장씩 작업합니다. 첫 번째 사진을 열었습니다.',
      'crop.handoffOpened': '넘겨받은 사진을 바로 열었습니다.',
      'crop.applying': '자르는 중…',
      'crop.apply': '잘라내고 내려받기',
      'crop.done': '자른 이미지를 내려받았습니다.',
      'crop.fail': '자른 이미지를 만들지 못했습니다.',

      /* ── 포맷 변환 ────────────────────────────── */
      'convert.unsupported': '이 브라우저는 이 형식 저장을 지원하지 않습니다.',
      'convert.working': '{type} · 변환 중…',
      'convert.result': '{from} → {to} · {before} → {after}',

      /* ── 워터마크 ─────────────────────────────── */
      'watermark.sizeTextLabel': '글자 크기',
      'watermark.sizeTextNote': '사진 가로폭 대비 비율입니다. 큰 사진에서도 같은 비율로 들어갑니다.',
      'watermark.sizeLogoLabel': '로고 크기',
      'watermark.sizeLogoNote': '사진 가로폭 대비 로고 너비 비율입니다. 15~25%가 무난합니다.',
      'watermark.pos.tl': '왼쪽 위',
      'watermark.pos.tc': '가운데 위',
      'watermark.pos.tr': '오른쪽 위',
      'watermark.pos.ml': '왼쪽 가운데',
      'watermark.pos.mc': '가운데',
      'watermark.pos.mr': '오른쪽 가운데',
      'watermark.pos.bl': '왼쪽 아래',
      'watermark.pos.bc': '가운데 아래',
      'watermark.pos.br': '오른쪽 아래',
      'watermark.status.photoIndex': '사진 {i}/{n}',
      'watermark.status.enterText': '문구를 입력하면 워터마크가 표시됩니다',
      'watermark.status.textTile': '텍스트 · 타일 반복',
      'watermark.status.textPos': '텍스트 · {pos}',
      'watermark.status.pickLogo': '로고 이미지를 선택하세요',
      'watermark.status.logoTile': '로고 · 타일 반복',
      'watermark.status.logoPos': '로고 · {pos}',
      'watermark.why.noItems': '사진을 올리면 저장할 수 있습니다.',
      'watermark.why.noText': '문구가 비어 있어 저장할 수 없습니다. 사진에 찍을 문구를 입력하세요.',
      'watermark.why.noLogo': '로고 이미지를 먼저 선택하면 저장할 수 있습니다.',
      'watermark.dl.all': '전체 {n}장 워터마크 넣어 내려받기',
      'watermark.dl.one': '워터마크 넣어 내려받기',
      'watermark.dlNote.multi': '올린 {n}장에 같은 워터마크를 넣어 ZIP 파일 하나로 내려받습니다.',
      'watermark.dlNote.one': '원본 해상도로 워터마크를 넣어 내려받습니다.',
      'watermark.aria.preview': '{name} 미리보기',
      'watermark.aria.remove': '{name} 빼기',
      'watermark.listCount': '({n}장)',
      'watermark.photo': '사진',
      'watermark.uploaded': '사진 {n}장을 올렸습니다.',
      'watermark.openFail': '이 사진을 열지 못했습니다. 다른 파일을 시도해 주세요.',
      'watermark.logoLoaded': '로고 이미지를 불러왔습니다.',
      'watermark.logoFail': '로고 이미지를 열지 못했습니다. 투명 PNG 파일을 사용해 보세요.',
      'watermark.making': '만드는 중…',
      'watermark.noResult': '결과가 없습니다.',
      'watermark.oneDone': '워터마크를 넣은 이미지를 내려받았습니다.',
      'watermark.manyDone': '{n}장을 ZIP 파일로 내려받았습니다.',
      'watermark.fail': '워터마크를 만들지 못했습니다: {error}',
      'watermark.textNote.filled': '사진에 이 문구가 그대로 찍힙니다. 미리보기로 위치와 크기를 확인하세요.',
      'watermark.textNote.empty': '사진에 찍힐 문구를 직접 입력하세요. 비어 있으면 저장되지 않습니다.',

      /* ── HEIC ─────────────────────────────────── */
      'heic.engineError': 'HEIC 변환 엔진을 불러오지 못했습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.',
      'heic.readFail': 'HEIC 사진을 읽지 못했습니다. ({error})',
      'heic.emptyResult': '변환 결과가 비어 있습니다.',
      'heic.working': '{size} · 변환 중…',
      'heic.sizeIncrease': '용량 증가',
      'heic.notice': 'HEIC 해독 엔진을 불러오지 못했습니다. 네트워크를 확인한 뒤 페이지를 새로 고쳐 주세요. (JPG·PNG 파일 변환은 그대로 됩니다.)',
      'heic.engineReady': 'HEIC 해독 엔진이 준비되었습니다. 첫 변환은 1~2초 더 걸릴 수 있습니다.',
      'heic.engineLoading': 'HEIC 해독 엔진을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.',

      /* ── 흰 배경 제거 ─────────────────────────── */
      'white.preview': '미리보기',
      'white.result': '{before} → {after} (PNG)',
      'white.transparent': '배경 투명',
      'white.cleared': '· 지운 픽셀 {pct}%',
      'white.previewMeta': '{size} · PNG · 알파 유지',

      /* ── 사진 PDF ─────────────────────────────── */
      'pdf.empty': '아직 사진이 없습니다. PDF로 묶을 사진을 올려 주세요. 위·아래 버튼으로 순서를 바꿀 수 있습니다.',
      'pdf.moveUp': '{name} 위로 옮기기',
      'pdf.moveDown': '{name} 아래로 옮기기',
      'pdf.removeAria': '{name} 목록에서 빼기',
      'pdf.sumSize': '원본 {size}',
      'pdf.making': 'PDF 만드는 중…',
      'pdf.nameSuffix': '-외{n}장',
      'pdf.resultMeta': '{pages}쪽 · {size} · PDF 1.4',
      'pdf.done': '{pages}쪽 PDF를 만들었습니다. ({size})',
      'pdf.fail': 'PDF를 만들지 못했습니다: {error}',
      /* ── 제출용 파이프라인 ────────────────────── */
      'pipeline.qualityNote': '{pct}% — {note}',
      'pipeline.q95': '인쇄·원본 보관에 가까운 품질입니다.',
      'pipeline.q85': '제출용으로 충분하고 화질 손실이 거의 없습니다.',
      'pipeline.q75': '웹 업로드에 충분한 품질입니다.',
      'pipeline.q60': '눈에 띄게 가벼워집니다. 미리보기용에 적합합니다.',
      'pipeline.resize.original': '원본 유지',
      'pipeline.resize.originalShort': '원본',
      'pipeline.target.note': '품질을 자동으로 조절해 결과가 {target} 이하가 되도록 맞춥니다. 품질만으로 부족하면 해상도를 더 줄입니다.',
      'pipeline.meta.gps': 'GPS',
      'pipeline.meta.camera': '카메라 기종',
      'pipeline.meta.datetime': '촬영 시각',
      'pipeline.meta.xmp': 'XMP',
      'pipeline.meta.iptc': 'IPTC',
      'pipeline.meta.comment': '주석',
      'pipeline.meta.exif': 'EXIF',
      'pipeline.meta.none': '원본에 메타데이터 없음',
      'pipeline.meta.afterClean': '메타데이터 0건',
      'pipeline.meta.afterLeft': '메타데이터 남음: {list}',
      'pipeline.meta.before': '원본: {list}',
      'pipeline.row.dims': '{w}×{h}',
      'pipeline.row.targetMet': '목표 {size} 이하',
      'pipeline.row.targetOver': '목표 초과 — 해상도 줄이기를 켜 주세요',
      'pipeline.error.target': '{target}까지 줄이지 못했습니다. 목표를 올리거나 해상도 줄이기를 켜 주세요.',
      'pipeline.notice.failed': '{count}장을 처리하지 못했습니다. 목록의 안내를 확인해 주세요.',
      'pipeline.sum.noSave': '감소 없음',
      'pipeline.kpi.exif': '{n}/{total}장',
      'pipeline.toast.preset': '{name} 프리셋을 적용했습니다.',

      /* ── EXIF 제거 ────────────────────────────── */
      'exif.meta.reading': '메타데이터 확인 중…',
      'exif.meta.none': '메타데이터 없음',
      'exif.meta.exif': 'EXIF',
      'exif.meta.gps': 'GPS 위치',
      'exif.meta.camera': '카메라 기종',
      'exif.meta.datetime': '촬영 시각',
      'exif.meta.orientation': '방향 정보',
      'exif.meta.xmp': 'XMP',
      'exif.meta.iptc': 'IPTC',
      'exif.meta.comment': '코멘트',
      'exif.meta.tags': '태그 {count}개',
      'exif.row.before': '원본',
      'exif.row.clean': '메타데이터 0건',
      'exif.row.left': '남은 항목: {list}',
      'exif.zip': '결과 받기',

      /* ── 회전·뒤집기 ──────────────────────────── */
      'rotate.state.original': '원본 그대로',
      'rotate.state.deg': '{deg}°',
      'rotate.state.flipX': '좌우 반전',
      'rotate.state.flipY': '상하 반전',
      'rotate.summary.changed': '{count}장 변형됨',
      'rotate.zip': '결과 받기',
      'rotate.preview.none': '사진을 올리면 여기에 미리보기가 나타납니다.',
      'rotate.openFail': '미리보기를 열 수 없습니다.',
      'rotate.needPhoto': '먼저 사진을 올려 주세요.',
      'rotate.reset': '회전·반전을 초기화했습니다.',

      /* ── 합치기 ───────────────────────────────── */
      'merge.moveUp': '{name} 앞으로 이동',
      'merge.moveDown': '{name} 뒤로 이동',
      'merge.moved': '순서를 바꿨습니다.',
      'merge.cleared': '올린 사진을 비웠습니다.',
      'merge.preview.none': '사진을 2장 이상 올리면 합친 미리보기가 나타납니다.',
      'merge.needTwo': '사진을 2장 이상 올려 주세요.',
      'merge.previewNote': '미리보기는 결과 비율에 맞춰 줄여 보여 줍니다.',
      'merge.size': '{w}×{h}px · {count}장',
      'merge.error.limit': '결과가 너무 큽니다({w}×{h}). 간격을 줄이거나 사진 수를 줄여 주세요.',
      'merge.error.build': '합친 이미지를 만들지 못했습니다.',
      'merge.downloaded': '합친 이미지를 내려받았습니다.',

      /* ── PDF → 이미지 ─────────────────────────── */
      'pdf.loading': 'PDF를 읽는 중…',
      'pdf.pages': '총 {count}페이지',
      'pdf.page': '{n}쪽',
      'pdf.save': '저장',
      'pdf.zip': 'ZIP으로 모두 받기 ({count})',
      'pdf.done': '{count}페이지를 저장했습니다.',
      'pdf.one': 'PDF는 한 번에 하나씩 처리합니다. 첫 번째 파일을 열었습니다.',
      'pdf.preview.none': 'PDF를 올리면 페이지별 미리보기가 여기에 나타납니다.',
      'pdf.error.lib': 'PDF 모듈을 불러오지 못했습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.',
      'pdf.error.type': 'PDF 파일만 올릴 수 있습니다.',
      'pdf.error.password': '암호가 걸린 PDF입니다. 암호를 푼 뒤 다시 올려 주세요.',
      'pdf.error.load': 'PDF를 열지 못했습니다. 암호가 걸렸거나 손상된 파일일 수 있습니다.',
      'pdf.error.noPdf': '먼저 PDF를 올려 주세요.',
      'pdf.range.invalid': '페이지 범위를 확인해 주세요. 예: 1-3, 5',
      'pdf.range.none': '선택한 페이지가 없습니다.',
      'pdf.range.applied': '{count}페이지를 선택했습니다.',
      'pdf.renderFail': '페이지를 그리지 못했습니다.'
    },

    en: {
      /* ── Common ───────────────────────────────── */
      'common.action.goto': 'Go',
      'common.heic.msg': 'iPhone HEIC photos cannot be opened in the regular tools. Convert them to JPG or PNG in the HEIC converter first.',
      'common.heic.action': 'Open the HEIC converter',
      'common.memory.count': 'Processing {count} photos at once can run short of memory and slow down or stall. Handling 10–20 at a time is safer.',
      'common.memory.bytes': 'The photos you picked total {size}. Splitting them into batches of 20 photos or 80 MB or less is more stable.',
      'common.error.decode': 'Could not open the image.',
      'common.error.encode': 'Could not create the result file.',
      'common.error.unknown': 'Unknown error',
      'common.error.zipLib': 'Could not load the ZIP module. Refresh the page and try again.',
      'common.error.zipRead': 'Could not read the ZIP file.',
      'common.error.zipUnzip': 'Could not unzip the file. It may be password-protected or damaged.',
      'common.zip.empty': 'The ZIP contains no usable images.',
      'common.zip.extracted': 'Extracted {count} photos from the ZIP.',
      'common.files.onlyImages': 'Only image files and ZIP archives can be used. (JPG · PNG · WebP · GIF · HEIC · ZIP)',
      'common.files.readFail': 'Could not read the file: {error}',
      'common.paste.added': 'Added {count} pasted images.',
      'common.idb.unsupported': 'This browser does not support IndexedDB.',
      'common.idb.openFail': 'Could not open the storage.',
      'common.idb.error': 'Storage error',
      'common.handoff.notFound': 'Could not find the photos passed from the home screen. Please upload them again.',
      'common.handoff.openFail': 'Could not open the photos passed from the home screen. Please upload them again.',
      'common.handoff.loadFail': 'Could not load the photos passed from the home screen. Please upload them again.',
      'common.handoff.started': 'Starting right away with the {count} photos from the home screen.',
      'common.row.preparing': 'Preparing…',
      'common.row.failed': 'Could not process: {error}',
      'common.row.failedConvert': 'Could not convert: {error}',
      'common.btn.download': 'Download',
      'common.btn.keepOriginal': 'Download original',
      'common.btn.removeAria': 'Remove {name} from the list',
      'common.working.short': 'Processing…',
      'common.zipAll': 'Download all as ZIP ({count})',
      'common.zipOne': 'Download result',
      'common.zip.making': 'Creating ZIP…',
      'common.zip.created': 'ZIP file created.',
      'common.zip.failed': 'Could not create the ZIP.',
      'common.zip.failedDetail': 'Could not create the ZIP: {error}',
      'common.percent.decrease': '{pct}% smaller',
      'common.percent.increase': '{pct}% larger',

      /* ── Home ─────────────────────────────────── */
      'home.photoName': 'Photo {n}',
      'home.photo': 'Photo',
      'home.more': '+{count} more',
      'home.uploaded': 'Added {count} photos. Choose what to do below.',
      'home.cleared': 'Cleared the uploaded photos.',
      'home.needFiles': 'Please add photos first.',
      'home.transferring': 'Passing on…',
      'home.transferFail': 'Could not pass the photos on. Please upload them directly on the tool page.',

      /* ── Compress ─────────────────────────────── */
      'compress.q95': 'Good for print and archiving originals. The size saving is small.',
      'compress.q85': 'Almost no visible loss. Good for keeping files.',
      'compress.q75': 'Plenty for web and app uploads. Most people cannot tell the difference.',
      'compress.q60': 'Noticeably lighter. Good for thumbnails and previews.',
      'compress.q0': 'The size drops a lot, but quality loss may show. Check with the comparison below.',
      'compress.qualityNote': '{pct}% — {note}',
      'compress.thumbTitle': 'Compare with the original',
      'compress.btnCompare': 'Compare',
      'compress.btnCompareTitle': 'Compare the original and the compressed result side by side',
      'compress.row.keptTarget': 'Already under target (original kept)',
      'compress.row.keptOptimal': 'Already optimal (original kept)',
      'compress.row.targetMet': 'Under target {size}',
      'compress.row.targetOver': 'Over target — raise the target or turn on resizing',
      'compress.row.increase': '{pct}% larger · another format is recommended',
      'compress.cmp.title': '{name} — original vs. compressed',
      'compress.cmp.kept': 'Original as is (already optimal)',
      'compress.cmp.meta': '{size} · {change}',
      'compress.sum.noSave': 'No reduction',
      'compress.target.keptDetail': 'Original {size} ≤ target {target}',
      'compress.target.quality': 'Quality {pct}%',
      'compress.target.lossless': 'Lossless',
      'compress.error.target': 'Could not get down to {target}. Turn on resizing or raise the target.',
      'compress.target.note': 'Quality is adjusted automatically so the result stays under {target}. When the resolution had to be reduced, the result list shows it.',

      /* ── Resize ───────────────────────────────── */
      'resize.ratioLocked': 'With the ratio locked, the height is calculated for each photo from the width you enter.',
      'resize.ratioFree': 'With the ratio unlocked, the width and height you enter are used as is (photos may stretch).',
      'resize.pxHint': 'Original {w}×{h}',

      /* ── Crop ─────────────────────────────────── */
      'crop.openFail': 'Could not open the image. Please try another file.',
      'crop.oneAtATime': 'Cropping works one photo at a time. The first photo was opened.',
      'crop.handoffOpened': 'The photo from the home screen was opened.',
      'crop.applying': 'Cropping…',
      'crop.apply': 'Crop and download',
      'crop.done': 'The cropped image was downloaded.',
      'crop.fail': 'Could not create the cropped image.',

      /* ── Convert ──────────────────────────────── */
      'convert.unsupported': 'This browser does not support saving in this format.',
      'convert.working': '{type} · Converting…',
      'convert.result': '{from} → {to} · {before} → {after}',

      /* ── Watermark ────────────────────────────── */
      'watermark.sizeTextLabel': 'Text size',
      'watermark.sizeTextNote': 'A percentage of the photo width. It scales the same way on large photos.',
      'watermark.sizeLogoLabel': 'Logo size',
      'watermark.sizeLogoNote': 'Logo width as a percentage of the photo width. 15–25% works well.',
      'watermark.pos.tl': 'top left',
      'watermark.pos.tc': 'top center',
      'watermark.pos.tr': 'top right',
      'watermark.pos.ml': 'middle left',
      'watermark.pos.mc': 'center',
      'watermark.pos.mr': 'middle right',
      'watermark.pos.bl': 'bottom left',
      'watermark.pos.bc': 'bottom center',
      'watermark.pos.br': 'bottom right',
      'watermark.status.photoIndex': 'Photo {i}/{n}',
      'watermark.status.enterText': 'Type text to show the watermark',
      'watermark.status.textTile': 'Text · tiled',
      'watermark.status.textPos': 'Text · {pos}',
      'watermark.status.pickLogo': 'Choose a logo image',
      'watermark.status.logoTile': 'Logo · tiled',
      'watermark.status.logoPos': 'Logo · {pos}',
      'watermark.why.noItems': 'Add photos to enable saving.',
      'watermark.why.noText': 'The text is empty, so it cannot be saved. Type the text to place on the photos.',
      'watermark.why.noLogo': 'Choose a logo image first to enable saving.',
      'watermark.dl.all': 'Watermark and download all {n} photos',
      'watermark.dl.one': 'Watermark and download',
      'watermark.dlNote.multi': 'The same watermark is added to all {n} photos and downloaded as one ZIP file.',
      'watermark.dlNote.one': 'The watermark is added at the original resolution and downloaded.',
      'watermark.aria.preview': 'Preview {name}',
      'watermark.aria.remove': 'Remove {name}',
      'watermark.listCount': '({n})',
      'watermark.photo': 'Photo',
      'watermark.uploaded': 'Added {n} photos.',
      'watermark.openFail': 'Could not open this photo. Please try another file.',
      'watermark.logoLoaded': 'Logo image loaded.',
      'watermark.logoFail': 'Could not open the logo image. Try a transparent PNG file.',
      'watermark.making': 'Creating…',
      'watermark.noResult': 'There is no result.',
      'watermark.oneDone': 'The watermarked image was downloaded.',
      'watermark.manyDone': 'Downloaded {n} photos as a ZIP file.',
      'watermark.fail': 'Could not create the watermark: {error}',
      'watermark.textNote.filled': 'This text will be placed on the photos exactly as typed. Check the position and size in the preview.',
      'watermark.textNote.empty': 'Type the text to place on the photos. It will not be saved while empty.',

      /* ── HEIC ─────────────────────────────────── */
      'heic.engineError': 'Could not load the HEIC conversion engine. Refresh the page and try again.',
      'heic.readFail': 'Could not read the HEIC photo. ({error})',
      'heic.emptyResult': 'The conversion result is empty.',
      'heic.working': '{size} · Converting…',
      'heic.sizeIncrease': 'Size increased',
      'heic.notice': 'Could not load the HEIC decoding engine. Check your network and refresh the page. (JPG and PNG files still convert.)',
      'heic.engineReady': 'The HEIC decoding engine is ready. The first conversion may take a second or two longer.',
      'heic.engineLoading': 'Loading the HEIC decoding engine. Please try again in a moment.',

      /* ── White background ─────────────────────── */
      'white.preview': 'Preview',
      'white.result': '{before} → {after} (PNG)',
      'white.transparent': 'Transparent background',
      'white.cleared': '· {pct}% of pixels cleared',
      'white.previewMeta': '{size} · PNG · alpha kept',

      /* ── Photo PDF ────────────────────────────── */
      'pdf.empty': 'No photos yet. Add the photos to put in the PDF. Use the up and down buttons to change the order.',
      'pdf.moveUp': 'Move {name} up',
      'pdf.moveDown': 'Move {name} down',
      'pdf.removeAria': 'Remove {name} from the list',
      'pdf.sumSize': 'Originals {size}',
      'pdf.making': 'Creating PDF…',
      'pdf.nameSuffix': '-and-{n}-more',
      'pdf.resultMeta': '{pages} pages · {size} · PDF 1.4',
      'pdf.done': 'Created a {pages}-page PDF. ({size})',
      'pdf.fail': 'Could not create the PDF: {error}',
      /* ── Submission pipeline ──────────────────── */
      'pipeline.qualityNote': '{pct}% — {note}',
      'pipeline.q95': 'Close to print quality. The size drop is small.',
      'pipeline.q85': 'Plenty for a submission, with almost no visible loss.',
      'pipeline.q75': 'Enough quality for uploading.',
      'pipeline.q60': 'Noticeably lighter. Good for previews.',
      'pipeline.resize.original': 'Keep original size',
      'pipeline.resize.originalShort': 'original',
      'pipeline.target.note': 'Quality is adjusted automatically so the result stays under {target}. If quality alone is not enough, the resolution is reduced further.',
      'pipeline.meta.gps': 'GPS',
      'pipeline.meta.camera': 'camera',
      'pipeline.meta.datetime': 'shot time',
      'pipeline.meta.xmp': 'XMP',
      'pipeline.meta.iptc': 'IPTC',
      'pipeline.meta.comment': 'comments',
      'pipeline.meta.exif': 'EXIF',
      'pipeline.meta.none': 'No metadata in the original',
      'pipeline.meta.afterClean': '0 metadata',
      'pipeline.meta.afterLeft': 'Metadata left: {list}',
      'pipeline.meta.before': 'Original: {list}',
      'pipeline.row.dims': '{w}×{h}',
      'pipeline.row.targetMet': 'Under {size} target',
      'pipeline.row.targetOver': 'Over target — turn on further resizing',
      'pipeline.error.target': 'Could not get down to {target}. Raise the target or turn on further resizing.',
      'pipeline.notice.failed': '{count} file(s) could not be processed. Check the note in the list.',
      'pipeline.sum.noSave': 'No reduction',
      'pipeline.kpi.exif': '{n}/{total}',
      'pipeline.toast.preset': 'Applied the {name} preset.',

      /* ── EXIF removal ─────────────────────────── */
      'exif.meta.reading': 'Checking metadata…',
      'exif.meta.none': 'No metadata',
      'exif.meta.exif': 'EXIF',
      'exif.meta.gps': 'GPS location',
      'exif.meta.camera': 'Camera model',
      'exif.meta.datetime': 'Date taken',
      'exif.meta.orientation': 'Orientation',
      'exif.meta.xmp': 'XMP',
      'exif.meta.iptc': 'IPTC',
      'exif.meta.comment': 'Comment',
      'exif.meta.tags': '{count} tags',
      'exif.row.before': 'Original',
      'exif.row.clean': '0 metadata items',
      'exif.row.left': 'Left: {list}',
      'exif.zip': 'Get result',

      /* ── Rotate & flip ────────────────────────── */
      'rotate.state.original': 'Unchanged',
      'rotate.state.deg': '{deg}°',
      'rotate.state.flipX': 'Flipped horizontally',
      'rotate.state.flipY': 'Flipped vertically',
      'rotate.summary.changed': '{count} transformed',
      'rotate.zip': 'Get result',
      'rotate.preview.none': 'Upload a photo to see the preview here.',
      'rotate.openFail': 'Could not open the preview.',
      'rotate.needPhoto': 'Upload a photo first.',
      'rotate.reset': 'Rotation and flips reset.',

      /* ── Merge ────────────────────────────────── */
      'merge.moveUp': 'Move {name} earlier',
      'merge.moveDown': 'Move {name} later',
      'merge.moved': 'Order changed.',
      'merge.cleared': 'Cleared the uploaded photos.',
      'merge.preview.none': 'Upload two or more photos to see the merged preview.',
      'merge.needTwo': 'Upload at least two photos.',
      'merge.previewNote': 'The preview is scaled down to the result ratio.',
      'merge.size': '{w}×{h}px · {count} photos',
      'merge.error.limit': 'The result is too large ({w}×{h}). Reduce the gap or the number of photos.',
      'merge.error.build': 'Could not build the merged image.',
      'merge.downloaded': 'Merged image downloaded.',

      /* ── PDF → image ──────────────────────────── */
      'pdf.loading': 'Reading the PDF…',
      'pdf.pages': '{count} pages',
      'pdf.page': 'Page {n}',
      'pdf.save': 'Save',
      'pdf.zip': 'Download all as ZIP ({count})',
      'pdf.done': 'Saved {count} page(s).',
      'pdf.one': 'PDFs are handled one at a time. Opened the first file.',
      'pdf.preview.none': 'Upload a PDF to see page previews here.',
      'pdf.error.lib': 'Could not load the PDF module. Reload the page and try again.',
      'pdf.error.type': 'Only PDF files can be uploaded.',
      'pdf.error.password': 'This PDF is password-protected. Unlock it and upload again.',
      'pdf.error.load': 'Could not open the PDF. It may be password-protected or damaged.',
      'pdf.error.noPdf': 'Upload a PDF first.',
      'pdf.range.invalid': 'Check the page range. Example: 1-3, 5',
      'pdf.range.none': 'No pages selected.',
      'pdf.range.applied': 'Selected {count} page(s).',
      'pdf.renderFail': 'Could not render the page.'
    },

    ja: {
      /* ── 共通 ─────────────────────────────────── */
      'common.action.goto': '移動',
      'common.heic.msg': 'iPhoneのHEIC写真は通常のツールでは開けません。HEIC変換ツールでJPG・PNGに変換してからお使いください。',
      'common.heic.action': 'HEIC変換ツールへ',
      'common.memory.count': '{count}枚を一度に処理すると端末のメモリが不足し、遅くなったり止まったりすることがあります。10〜20枚ずつに分けると安全です。',
      'common.memory.bytes': '選んだ写真の合計が{size}です。20枚以下または80MB以下に分けるとより安定します。',
      'common.error.decode': '画像を開けませんでした。',
      'common.error.encode': '結果ファイルを作成できませんでした。',
      'common.error.unknown': '不明なエラー',
      'common.error.zipLib': 'ZIP解凍モジュールを読み込めませんでした。ページを再読み込みしてからもう一度お試しください。',
      'common.error.zipRead': 'ZIPファイルを読み込めませんでした。',
      'common.error.zipUnzip': 'ZIPを解凍できませんでした。パスワード付きか破損している可能性があります。',
      'common.zip.empty': 'ZIPに使える画像がありません。',
      'common.zip.extracted': 'ZIPから写真{count}枚を取り出しました。',
      'common.files.onlyImages': '画像ファイルとZIPのみ使用できます。(JPG · PNG · WebP · GIF · HEIC · ZIP)',
      'common.files.readFail': 'ファイルを読み込めませんでした: {error}',
      'common.paste.added': '貼り付けた画像{count}枚を追加しました。',
      'common.idb.unsupported': 'このブラウザはIndexedDBに対応していません。',
      'common.idb.openFail': '保存領域を開けませんでした。',
      'common.idb.error': '保存領域のエラー',
      'common.handoff.notFound': 'ホームから渡された写真が見つかりません。もう一度アップロードしてください。',
      'common.handoff.openFail': 'ホームから渡された写真を開けませんでした。もう一度アップロードしてください。',
      'common.handoff.loadFail': 'ホームから渡された写真を読み込めませんでした。もう一度アップロードしてください。',
      'common.handoff.started': '渡された写真{count}枚ですぐに開始します。',
      'common.row.preparing': '準備中…',
      'common.row.failed': '処理できません: {error}',
      'common.row.failedConvert': '変換できません: {error}',
      'common.btn.download': 'ダウンロード',
      'common.btn.keepOriginal': '元の画像をダウンロード',
      'common.btn.removeAria': '{name} をリストから外す',
      'common.working.short': '処理中…',
      'common.zipAll': 'ZIPでまとめてダウンロード ({count})',
      'common.zipOne': '結果をダウンロード',
      'common.zip.making': 'ZIPを作成中…',
      'common.zip.created': 'ZIPファイルを作成しました。',
      'common.zip.failed': 'ZIPを作成できませんでした。',
      'common.zip.failedDetail': 'ZIPを作成できませんでした: {error}',
      'common.percent.decrease': '{pct}% 減',
      'common.percent.increase': '{pct}% 増',

      /* ── ホーム ───────────────────────────────── */
      'home.photoName': '写真 {n}',
      'home.photo': '写真',
      'home.more': '他{count}枚',
      'home.uploaded': '写真{count}枚を追加しました。下から作業を選んでください。',
      'home.cleared': 'アップロードした写真を消去しました。',
      'home.needFiles': '先に写真を追加してください。',
      'home.transferring': '引き渡し中…',
      'home.transferFail': '写真を渡せませんでした。ツール画面で直接アップロードしてください。',

      /* ── 圧縮 ─────────────────────────────────── */
      'compress.q95': '印刷・原本の保管に適しています。容量の削減はわずかです。',
      'compress.q85': '画質の劣化はほとんどありません。保管用に適しています。',
      'compress.q75': 'Web・アプリへのアップロードに十分な画質です。ほとんど見分けがつきません。',
      'compress.q60': '目に見えて軽くなります。サムネイルやプレビューに適しています。',
      'compress.q0': '容量は大きく減りますが、画質の低下が見えることがあります。下の比較で確認してください。',
      'compress.qualityNote': '{pct}% — {note}',
      'compress.thumbTitle': '元の画像と比較',
      'compress.btnCompare': '比較',
      'compress.btnCompareTitle': '元の画像と圧縮結果を並べて比較',
      'compress.row.keptTarget': 'すでに目標以下 (元の画像を使用)',
      'compress.row.keptOptimal': 'すでに最適 (元の画像を使用)',
      'compress.row.targetMet': '目標 {size} 以下',
      'compress.row.targetOver': '目標超過 — 目標を上げるか、解像度の縮小をオンにしてください',
      'compress.row.increase': '{pct}% 増 · 別の形式をおすすめします',
      'compress.cmp.title': '{name} — 元の画像と圧縮結果の比較',
      'compress.cmp.kept': '元の画像のまま (すでに最適)',
      'compress.cmp.meta': '{size} · {change}',
      'compress.sum.noSave': '削減なし',
      'compress.target.keptDetail': '元 {size} ≤ 目標 {target}',
      'compress.target.quality': '画質 {pct}%',
      'compress.target.lossless': '可逆圧縮',
      'compress.error.target': '{target}まで小さくできませんでした。解像度の縮小をオンにするか、目標を上げてください。',
      'compress.target.note': '画質を自動で調整し、結果が{target}以下になるように合わせます。目標のために解像度を下げた場合は結果リストに表示されます。',

      /* ── リサイズ ─────────────────────────────── */
      'resize.ratioLocked': '比率を固定すると、入力した幅に合わせて写真ごとに高さが自動で計算されます。',
      'resize.ratioFree': '比率の固定を外すと、入力した幅・高さのまま保存されます(写真が伸びることがあります)。',
      'resize.pxHint': '元 {w}×{h}',

      /* ── 切り抜き ─────────────────────────────── */
      'crop.openFail': '画像を開けませんでした。別のファイルをお試しください。',
      'crop.oneAtATime': '切り抜きは1枚ずつ行います。最初の写真を開きました。',
      'crop.handoffOpened': '渡された写真をすぐに開きました。',
      'crop.applying': '切り抜き中…',
      'crop.apply': '切り抜いてダウンロード',
      'crop.done': '切り抜いた画像をダウンロードしました。',
      'crop.fail': '切り抜いた画像を作成できませんでした。',

      /* ── 形式変換 ─────────────────────────────── */
      'convert.unsupported': 'このブラウザはこの形式での保存に対応していません。',
      'convert.working': '{type} · 変換中…',
      'convert.result': '{from} → {to} · {before} → {after}',

      /* ── ウォーターマーク ─────────────────────── */
      'watermark.sizeTextLabel': '文字サイズ',
      'watermark.sizeTextNote': '写真の幅に対する比率です。大きな写真でも同じ比率で入ります。',
      'watermark.sizeLogoLabel': 'ロゴサイズ',
      'watermark.sizeLogoNote': '写真の幅に対するロゴ幅の比率です。15〜25%が目安です。',
      'watermark.pos.tl': '左上',
      'watermark.pos.tc': '中央上',
      'watermark.pos.tr': '右上',
      'watermark.pos.ml': '左中央',
      'watermark.pos.mc': '中央',
      'watermark.pos.mr': '右中央',
      'watermark.pos.bl': '左下',
      'watermark.pos.bc': '中央下',
      'watermark.pos.br': '右下',
      'watermark.status.photoIndex': '写真 {i}/{n}',
      'watermark.status.enterText': '文言を入力するとウォーターマークが表示されます',
      'watermark.status.textTile': 'テキスト · タイル繰り返し',
      'watermark.status.textPos': 'テキスト · {pos}',
      'watermark.status.pickLogo': 'ロゴ画像を選択してください',
      'watermark.status.logoTile': 'ロゴ · タイル繰り返し',
      'watermark.status.logoPos': 'ロゴ · {pos}',
      'watermark.why.noItems': '写真を追加すると保存できます。',
      'watermark.why.noText': '文言が空のため保存できません。写真に入れる文言を入力してください。',
      'watermark.why.noLogo': '先にロゴ画像を選択すると保存できます。',
      'watermark.dl.all': '全{n}枚にウォーターマークを入れてダウンロード',
      'watermark.dl.one': 'ウォーターマークを入れてダウンロード',
      'watermark.dlNote.multi': '追加した{n}枚に同じウォーターマークを入れ、ZIPファイル1つでダウンロードします。',
      'watermark.dlNote.one': '元の解像度でウォーターマークを入れてダウンロードします。',
      'watermark.aria.preview': '{name} のプレビュー',
      'watermark.aria.remove': '{name} を外す',
      'watermark.listCount': '({n}枚)',
      'watermark.photo': '写真',
      'watermark.uploaded': '写真{n}枚を追加しました。',
      'watermark.openFail': 'この写真を開けませんでした。別のファイルをお試しください。',
      'watermark.logoLoaded': 'ロゴ画像を読み込みました。',
      'watermark.logoFail': 'ロゴ画像を開けませんでした。透過PNGファイルをお試しください。',
      'watermark.making': '作成中…',
      'watermark.noResult': '結果がありません。',
      'watermark.oneDone': 'ウォーターマークを入れた画像をダウンロードしました。',
      'watermark.manyDone': '{n}枚をZIPファイルでダウンロードしました。',
      'watermark.fail': 'ウォーターマークを作成できませんでした: {error}',
      'watermark.textNote.filled': 'この文言がそのまま写真に入ります。プレビューで位置とサイズを確認してください。',
      'watermark.textNote.empty': '写真に入れる文言を入力してください。空のままでは保存されません。',

      /* ── HEIC ─────────────────────────────────── */
      'heic.engineError': 'HEIC変換エンジンを読み込めませんでした。ページを再読み込みしてからもう一度お試しください。',
      'heic.readFail': 'HEIC写真を読み込めませんでした。({error})',
      'heic.emptyResult': '変換結果が空です。',
      'heic.working': '{size} · 変換中…',
      'heic.sizeIncrease': '容量増加',
      'heic.notice': 'HEICデコードエンジンを読み込めませんでした。ネットワークを確認してページを再読み込みしてください。(JPG・PNGの変換はそのまま行えます。)',
      'heic.engineReady': 'HEICデコードエンジンの準備ができました。最初の変換は1〜2秒多くかかることがあります。',
      'heic.engineLoading': 'HEICデコードエンジンを読み込み中です。しばらくしてからもう一度お試しください。',

      /* ── 白背景の削除 ─────────────────────────── */
      'white.preview': 'プレビュー',
      'white.result': '{before} → {after} (PNG)',
      'white.transparent': '背景を透明に',
      'white.cleared': '· 消したピクセル {pct}%',
      'white.previewMeta': '{size} · PNG · アルファ保持',

      /* ── 写真PDF ──────────────────────────────── */
      'pdf.empty': 'まだ写真がありません。PDFにまとめる写真を追加してください。上下のボタンで順番を変えられます。',
      'pdf.moveUp': '{name} を上へ移動',
      'pdf.moveDown': '{name} を下へ移動',
      'pdf.removeAria': '{name} をリストから外す',
      'pdf.sumSize': '元 {size}',
      'pdf.making': 'PDF作成中…',
      'pdf.nameSuffix': '-他{n}枚',
      'pdf.resultMeta': '{pages}ページ · {size} · PDF 1.4',
      'pdf.done': '{pages}ページのPDFを作成しました。({size})',
      'pdf.fail': 'PDFを作成できませんでした: {error}',
      /* ── 提出用パイプライン ──────────────────── */
      'pipeline.qualityNote': '{pct}% — {note}',
      'pipeline.q95': '印刷・原本保管に近い品質です。',
      'pipeline.q85': '提出用に十分で、画質の劣化はほとんどありません。',
      'pipeline.q75': 'アップロードに十分な品質です。',
      'pipeline.q60': '目に見えて軽くなります。プレビュー向けです。',
      'pipeline.resize.original': '元のサイズを維持',
      'pipeline.resize.originalShort': '元サイズ',
      'pipeline.target.note': '画質を自動で調整し、結果が{target}以下になるように合わせます。画質だけでは足りない場合は解像度をさらに下げます。',
      'pipeline.meta.gps': 'GPS',
      'pipeline.meta.camera': 'カメラ機種',
      'pipeline.meta.datetime': '撮影日時',
      'pipeline.meta.xmp': 'XMP',
      'pipeline.meta.iptc': 'IPTC',
      'pipeline.meta.comment': 'コメント',
      'pipeline.meta.exif': 'EXIF',
      'pipeline.meta.none': '元画像にメタデータなし',
      'pipeline.meta.afterClean': 'メタデータ0件',
      'pipeline.meta.afterLeft': 'メタデータが残っています: {list}',
      'pipeline.meta.before': '元: {list}',
      'pipeline.row.dims': '{w}×{h}',
      'pipeline.row.targetMet': '目標{size}以下',
      'pipeline.row.targetOver': '目標超過 — 解像度の縮小をオンにしてください',
      'pipeline.error.target': '{target}まで縮小できませんでした。目標を上げるか、解像度の縮小をオンにしてください。',
      'pipeline.notice.failed': '{count}枚を処理できませんでした。リストの案内を確認してください。',
      'pipeline.sum.noSave': '減少なし',
      'pipeline.kpi.exif': '{n}/{total}枚',
      'pipeline.toast.preset': '{name}プリセットを適用しました。',

      /* ── EXIF 除去 ────────────────────────────── */
      'exif.meta.reading': 'メタデータを確認中…',
      'exif.meta.none': 'メタデータなし',
      'exif.meta.exif': 'EXIF',
      'exif.meta.gps': 'GPS位置',
      'exif.meta.camera': 'カメラ機種',
      'exif.meta.datetime': '撮影日時',
      'exif.meta.orientation': '向き情報',
      'exif.meta.xmp': 'XMP',
      'exif.meta.iptc': 'IPTC',
      'exif.meta.comment': 'コメント',
      'exif.meta.tags': 'タグ{count}件',
      'exif.row.before': '元ファイル',
      'exif.row.clean': 'メタデータ0件',
      'exif.row.left': '残り: {list}',
      'exif.zip': '結果を受け取る',

      /* ── 回転・反転 ───────────────────────────── */
      'rotate.state.original': '元のまま',
      'rotate.state.deg': '{deg}°',
      'rotate.state.flipX': '左右反転',
      'rotate.state.flipY': '上下反転',
      'rotate.summary.changed': '{count}枚を変形',
      'rotate.zip': '結果を受け取る',
      'rotate.preview.none': '写真をアップロードするとここにプレビューが表示されます。',
      'rotate.openFail': 'プレビューを開けませんでした。',
      'rotate.needPhoto': '先に写真をアップロードしてください。',
      'rotate.reset': '回転・反転を初期化しました。',

      /* ── 結合 ─────────────────────────────────── */
      'merge.moveUp': '{name}を前へ',
      'merge.moveDown': '{name}を後ろへ',
      'merge.moved': '順序を変更しました。',
      'merge.cleared': 'アップロードした写真を空にしました。',
      'merge.preview.none': '写真を2枚以上アップロードすると結合プレビューが表示されます。',
      'merge.needTwo': '写真を2枚以上アップロードしてください。',
      'merge.previewNote': 'プレビューは結果の比率に合わせて縮小表示しています。',
      'merge.size': '{w}×{h}px · {count}枚',
      'merge.error.limit': '結果が大きすぎます（{w}×{h}）。間隔や写真の枚数を減らしてください。',
      'merge.error.build': '結合した画像を作れませんでした。',
      'merge.downloaded': '結合した画像をダウンロードしました。',

      /* ── PDF → 画像 ───────────────────────────── */
      'pdf.loading': 'PDFを読み込み中…',
      'pdf.pages': '全{count}ページ',
      'pdf.page': '{n}ページ',
      'pdf.save': '保存',
      'pdf.zip': 'ZIPでまとめて保存 ({count})',
      'pdf.done': '{count}ページを保存しました。',
      'pdf.one': 'PDFは1つずつ処理します。最初のファイルを開きました。',
      'pdf.preview.none': 'PDFをアップロードするとページごとのプレビューがここに表示されます。',
      'pdf.error.lib': 'PDFモジュールを読み込めませんでした。ページを再読み込みしてからお試しください。',
      'pdf.error.type': 'PDFファイルのみアップロードできます。',
      'pdf.error.password': 'パスワード付きのPDFです。解除してからもう一度アップロードしてください。',
      'pdf.error.load': 'PDFを開けませんでした。パスワード付きか、破損している可能性があります。',
      'pdf.error.noPdf': '先にPDFをアップロードしてください。',
      'pdf.range.invalid': 'ページ範囲を確認してください。例: 1-3, 5',
      'pdf.range.none': '選択されたページがありません。',
      'pdf.range.applied': '{count}ページを選択しました。',
      'pdf.renderFail': 'ページを描画できませんでした。'
    }
  };

  function detect() {
    var raw = '';
    try { raw = String(document.documentElement.getAttribute('lang') || '').toLowerCase(); } catch (e) { raw = ''; }
    if (!raw) return DEFAULT_LANG;
    var base = raw.split('-')[0];
    return SUPPORTED.indexOf(base) >= 0 ? base : DEFAULT_LANG;
  }

  var lang = detect();

  function interpolate(tpl, vars) {
    if (!vars) return tpl;
    return tpl.replace(/\{(\w+)\}/g, function (match, name) {
      return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
    });
  }

  /* 사전에서 문구를 읽는다. 없는 키는 ko 문구, 그것도 없으면 키 이름을 그대로 돌려준다. */
  function t(key, vars) {
    var table = dict[lang] || dict[DEFAULT_LANG];
    var text = table[key];
    if (text == null) text = dict[DEFAULT_LANG][key];
    if (text == null) return key;
    return interpolate(text, vars);
  }

  function has(key) {
    return dict[DEFAULT_LANG][key] != null;
  }

  /* data-i18n / data-i18n-aria-label / data-i18n-placeholder / data-i18n-title 속성이 있는 요소를 현재 언어로 채운다.
     (다음 단계의 /en/, /ja/ 정적 페이지에서 쓴다.) */
  function apply(root) {
    var scope = root || document;
    var i;
    var nodes = scope.querySelectorAll('[data-i18n]');
    for (i = 0; i < nodes.length; i++) {
      nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    }
    var attrs = [
      ['data-i18n-aria-label', 'aria-label'],
      ['data-i18n-placeholder', 'placeholder'],
      ['data-i18n-title', 'title']
    ];
    for (var a = 0; a < attrs.length; a++) {
      var list = scope.querySelectorAll('[' + attrs[a][0] + ']');
      for (i = 0; i < list.length; i++) {
        list[i].setAttribute(attrs[a][1], t(list[i].getAttribute(attrs[a][0])));
      }
    }
  }

  function setLang(next) {
    var base = String(next || '').toLowerCase().split('-')[0];
    if (SUPPORTED.indexOf(base) < 0) base = DEFAULT_LANG;
    lang = base;
    try { document.documentElement.setAttribute('lang', base); } catch (e) { }
    apply(document);
    try {
      document.dispatchEvent(new CustomEvent('imf:langchange', { detail: { lang: base } }));
    } catch (e) { }
    return lang;
  }

  function ready() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { apply(document); });
    } else {
      apply(document);
    }
  }
  ready();

  window.IMF_I18N = {
    defaultLang: DEFAULT_LANG,
    supported: SUPPORTED.slice(),
    dict: dict,
    get lang() { return lang; },
    t: t,
    has: has,
    apply: apply,
    setLang: setLang
  };
  window.t = t;
})();
