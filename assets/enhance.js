/* ImgFeather enhancements: worker path fix, GA consent, share, search, recent/favorites */
(function(){
'use strict';
var lang=(document.documentElement.lang||'ko').slice(0,2);
var T={
 ko:{share:'공유',copy:'링크 복사',copied:'링크가 복사됐어요',search:'도구 검색 (예: 증명사진, 워터마크, 암호, HEIC)',recent:'최근 사용한 도구',fav:'즐겨찾기',addFav:'즐겨찾기 추가',delFav:'즐겨찾기 해제',consent:'방문 통계(Google Analytics) 쿠키를 사용해도 될까요? 파일 처리는 쿠키와 무관하게 브라우저에서만 이뤄집니다.',accept:'동의',decline:'거부',ocr:'첫 실행 때는 인식 엔진과 언어 데이터를 내려받아 시간이 걸릴 수 있어요. 다시 방문하면 캐시돼 더 빠릅니다.',sister:'자매 사이트',mp3:'MP3Feather — 오디오 변환·자르기',clip:'ClipFeather — 동영상 자르기·쇼츠',langAsk:'이 페이지를 다른 언어로 볼까요?'},
 en:{share:'Share',copy:'Copy link',copied:'Link copied',search:'Search tools (e.g. ID photo, watermark, password, HEIC)',recent:'Recently used',fav:'Favorites',addFav:'Add to favorites',delFav:'Remove from favorites',consent:'May we use Google Analytics cookies for visit statistics? File processing always stays in your browser.',accept:'Accept',decline:'Decline',ocr:'The first run downloads the OCR engine and language data, so it may take a while. Later visits use the cache and are faster.',sister:'Sister sites',mp3:'MP3Feather — audio convert & trim',clip:'ClipFeather — video trim & shorts',langAsk:'View this page in another language?'},
 ja:{share:'共有',copy:'リンクをコピー',copied:'リンクをコピーしました',search:'ツールを検索（例：証明写真、透かし、パスワード、HEIC）',recent:'最近使ったツール',fav:'お気に入り',addFav:'お気に入りに追加',delFav:'お気に入りを解除',consent:'訪問統計（Google Analytics）クッキーを使用してもよいですか？ファイル処理はブラウザ内のみで行われます。',accept:'同意',decline:'拒否',ocr:'初回実行時は認識エンジンと言語データをダウンロードするため時間がかかる場合があります。次回からはキャッシュで速くなります。',sister:'姉妹サイト',mp3:'MP3Feather — 音声変換・カット',clip:'ClipFeather — 動画カット・ショーツ',langAsk:'このページを別の言語で表示しますか？'}
}[lang]||{};
function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}}
/* 1. Worker / fetch path fix for /en/ and /ja/ pages */
function fixUrl(u){
  if(typeof u!=='string')return u;
  return u.replace(/(^|\/)(en|ja)\/assets\//,'$1assets/').replace(/^assets\//,'/assets/');
}
if(window.Worker){
  var OrigWorker=window.Worker;
  window.Worker=function(url,opts){return new OrigWorker(fixUrl(String(url)),opts);};
  window.Worker.prototype=OrigWorker.prototype;
}
if(window.fetch){
  var origFetch=window.fetch;
  window.fetch=function(input,init){
    if(typeof input==='string'&&input.indexOf('assets/')>-1)input=fixUrl(input);
    return origFetch.call(this,input,init);
  };
}
/* 2. GA consent mode: default denied unless previously granted */
window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments);}
var consent=store('imgfeather-ga-consent');
gtag('consent','default',{analytics_storage:consent==='granted'?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
function toast(msg){
  var d=document.createElement('div');d.textContent=msg;
  d.setAttribute('style','position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 18px;border-radius:999px;font-size:14px;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.25)');
  document.body.appendChild(d);setTimeout(function(){d.remove();},2200);
}
document.addEventListener('DOMContentLoaded',function(){
  /* consent banner */
  if(!consent){
    var bar=document.createElement('div');
    bar.setAttribute('style','position:fixed;left:12px;right:12px;bottom:12px;max-width:640px;margin:0 auto;background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:14px 16px;z-index:9998;box-shadow:0 12px 32px rgba(0,0,0,.18);font-size:14px;color:#0f172a;display:flex;gap:10px;align-items:center;flex-wrap:wrap');
    var p=document.createElement('span');p.textContent=T.consent;p.style.flex='1 1 260px';bar.appendChild(p);
    [['granted',T.accept,'#0f766e','#fff'],['denied',T.decline,'#f1f5f9','#0f172a']].forEach(function(c){
      var b=document.createElement('button');b.textContent=c[1];
      b.setAttribute('style','border:0;border-radius:999px;padding:9px 18px;font-size:14px;cursor:pointer;background:'+c[2]+';color:'+c[3]);
      b.onclick=function(){store('imgfeather-ga-consent',c[0]);gtag('consent','update',{analytics_storage:c[0]});bar.remove();};
      bar.appendChild(b);
    });
    document.body.appendChild(bar);
  }
  /* share + copy buttons */
  var wrap=document.createElement('div');
  wrap.setAttribute('style','position:fixed;right:14px;bottom:76px;z-index:9997;display:flex;flex-direction:column;gap:8px');
  function mkBtn(label,fn){
    var b=document.createElement('button');b.textContent=label;
    b.setAttribute('style','border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:999px;padding:9px 16px;font-size:14px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.14)');
    b.onclick=fn;return b;
  }
  wrap.appendChild(mkBtn('↗ '+T.share,function(){
    if(navigator.share){navigator.share({title:document.title,url:location.href}).catch(function(){});}
    else if(navigator.clipboard){navigator.clipboard.writeText(location.href).then(function(){toast(T.copied);});}
  }));
  wrap.appendChild(mkBtn('🔗 '+T.copy,function(){
    if(navigator.clipboard){navigator.clipboard.writeText(location.href).then(function(){toast(T.copied);});}
  }));
  document.body.appendChild(wrap);
  /* recent / favorites tracking */
  var page=location.pathname.split('/').pop()||'index.html';
  var isTool=/\.html$/.test(page)&&['index.html','about.html','privacy.html','terms.html','contact.html','guides.html','404.html'].indexOf(page)<0;
  var recent=[];try{recent=JSON.parse(store('imgfeather-recent')||'[]');}catch(e){}
  var favs=[];try{favs=JSON.parse(store('imgfeather-favs')||'[]');}catch(e){}
  if(isTool){
    recent=[{p:page,t:document.title.split('|')[0].trim()}].concat(recent.filter(function(r){return r.p!==page;})).slice(0,6);
    store('imgfeather-recent',JSON.stringify(recent));
    var isFav=favs.some(function(f){return f.p===page;});
    var fb=mkBtn((isFav?'★ ':'☆ ')+(isFav?T.delFav:T.addFav),function(){
      favs=favs.some(function(f){return f.p===page;})?favs.filter(function(f){return f.p!==page;}):favs.concat([{p:page,t:document.title.split('|')[0].trim()}]);
      store('imgfeather-favs',JSON.stringify(favs));location.reload();
    });
    wrap.appendChild(fb);
  }
  /* OCR first-run notice */
  if(page==='pdf-ocr.html'){
    var main=document.querySelector('main')||document.body;
    var note=document.createElement('p');note.textContent='ℹ️ '+T.ocr;
    note.setAttribute('style','background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:12px 16px;font-size:14px;color:#134e4a;margin:14px auto;max-width:860px');
    main.insertBefore(note,main.children[1]||null);
  }
  /* home: search, recent/favorites, sister cards */
  var tools=document.getElementById('tools');
  if(tools){
    var synonyms={'증명사진':'id-photo 여권','워터마크':'watermark','암호':'protect password','비밀번호':'protect','블러':'blur 얼굴 번호판','신분증':'id-card','압축':'compress 용량','변환':'convert heic webp jpg png','자르기':'crop','합치기':'merge','서명':'sign','ocr':'문자 인식','용량':'compress kb'};
    var box=document.createElement('div');box.setAttribute('style','max-width:640px;margin:18px auto 6px;padding:0 16px');
    var input=document.createElement('input');input.type='search';input.placeholder='🔍 '+T.search;input.setAttribute('aria-label',T.search);
    input.setAttribute('style','width:100%;padding:13px 18px;font-size:16px;border:2px solid #99f6e4;border-radius:999px;box-sizing:border-box');
    box.appendChild(input);tools.parentNode.insertBefore(box,tools);
    var cards=tools.querySelectorAll('a[href$=".html"]');
    input.addEventListener('input',function(){
      var q=input.value.trim().toLowerCase();
      var extra=synonyms[q]||'';
      cards.forEach(function(a){
        var hay=(a.textContent+' '+(a.getAttribute('href')||'')).toLowerCase();
        var show=!q||hay.indexOf(q)>-1||extra.split(' ').some(function(w){return w&&hay.indexOf(w)>-1;});
        var card=a.closest('li,article,div')||a;
        if(card===tools)card=a;
        card.style.display=show?'':'none';
      });
    });
    function linkRow(title,items){
      if(!items.length)return;
      var sec=document.createElement('div');sec.setAttribute('style','max-width:860px;margin:16px auto;padding:0 16px');
      var h=document.createElement('h2');h.textContent=title;h.setAttribute('style','font-size:18px;margin:0 0 8px');sec.appendChild(h);
      items.forEach(function(it){
        var a=document.createElement('a');a.href=it.p;a.textContent=it.t;
        a.setAttribute('style','display:inline-block;margin:0 8px 8px 0;padding:8px 14px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:999px;color:#0f766e;text-decoration:none;font-size:14px');
        sec.appendChild(a);
      });
      tools.parentNode.insertBefore(sec,tools);
    }
    linkRow('⭐ '+T.fav,favs);
    linkRow('🕘 '+T.recent,recent);
    var sister=document.createElement('div');
    sister.setAttribute('style','max-width:860px;margin:22px auto;padding:0 16px');
    sister.innerHTML='<h2 style="font-size:18px;margin:0 0 10px">'+T.sister+'</h2>'+
      '<div style="display:flex;gap:12px;flex-wrap:wrap">'+
      '<a href="https://doowoki1.github.io/audio-feather/" style="flex:1 1 240px;padding:16px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:14px;color:#4c1d95;text-decoration:none;font-size:15px">🎵 '+T.mp3+'</a>'+
      '<a href="https://doowoki1.github.io/clip-feather/" style="flex:1 1 240px;padding:16px;background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;color:#9a3412;text-decoration:none;font-size:15px">🎬 '+T.clip+'</a></div>';
    tools.parentNode.insertBefore(sister,tools.nextSibling);
  }
  /* first-visit language suggestion */
  if(!store('imgfeather-lang-seen')){
    var nav=(navigator.language||'ko').slice(0,2);
    if(nav!==lang&&['ko','en','ja'].indexOf(nav)>-1){
      var lb=document.createElement('div');
      lb.setAttribute('style','position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:999px;z-index:9998;font-size:14px;display:flex;gap:12px;align-items:center');
      var target=nav==='ko'?'/'+page:'/'+nav+'/'+page;
      lb.innerHTML='<span>'+T.langAsk+'</span><a href="'+target+'" style="color:#5eead4;font-weight:700">'+nav.toUpperCase()+'</a>';
      var x=document.createElement('button');x.textContent='✕';x.setAttribute('style','background:none;border:0;color:#fff;cursor:pointer;font-size:15px');
      x.onclick=function(){store('imgfeather-lang-seen','1');lb.remove();};
      lb.appendChild(x);document.body.appendChild(lb);
      setTimeout(function(){store('imgfeather-lang-seen','1');},4000);
    }else{store('imgfeather-lang-seen','1');}
  }
});
})();
