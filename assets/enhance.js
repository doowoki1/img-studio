/* ImgFeather enhancements: worker path fix, GA consent, share, search, recent/favorites */
(function(){
'use strict';
var lang=(document.documentElement.lang||'ko').slice(0,2);
/* 0. Service Worker: HTML network-first · assets stale-while-revalidate */
try{
  var swHost=String(location.hostname||'').toLowerCase();
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.protocol==='http:')&&(swHost==='imgfeather.com'||swHost==='www.imgfeather.com'||swHost==='localhost'||swHost==='127.0.0.1')){
    navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});
  }
}catch(e){}
var T={
 ko:{share:'공유',copy:'링크 복사',copied:'링크가 복사됐어요',search:'도구 검색 (예: 증명사진, 워터마크, 암호, HEIC)',recent:'최근 사용한 도구',fav:'즐겨찾기',addFav:'즐겨찾기 추가',delFav:'즐겨찾기 해제',consent:'방문 통계(Google Analytics) 쿠키를 사용해도 될까요? 파일 처리는 쿠키와 무관하게 브라우저에서만 이뤄집니다.',accept:'동의',decline:'거부',ocr:'첫 실행 때는 인식 엔진과 언어 데이터를 내려받아 시간이 걸릴 수 있어요. 다시 방문하면 캐시돼 더 빠릅니다.',langAsk:'이 페이지를 다른 언어로 볼까요?',noMatch:'일치하는 도구가 없어요. 다른 검색어로 찾아보세요.'},
 en:{share:'Share',copy:'Copy link',copied:'Link copied',search:'Search tools (e.g. ID photo, watermark, password, HEIC)',recent:'Recently used',fav:'Favorites',addFav:'Add to favorites',delFav:'Remove from favorites',consent:'May we use Google Analytics cookies for visit statistics? File processing always stays in your browser.',accept:'Accept',decline:'Decline',ocr:'The first run downloads the OCR engine and language data, so it may take a while. Later visits use the cache and are faster.',langAsk:'View this page in another language?',noMatch:'No matching tools. Try another keyword.'},
 ja:{share:'共有',copy:'リンクをコピー',copied:'リンクをコピーしました',search:'ツールを検索（例：証明写真、透かし、パスワード、HEIC）',recent:'最近使ったツール',fav:'お気に入り',addFav:'お気に入りに追加',delFav:'お気に入りを解除',consent:'訪問統計（Google Analytics）クッキーを使用してもよいですか？ファイル処理はブラウザ内のみで行われます。',accept:'同意',decline:'拒否',ocr:'初回実行時は認識エンジンと言語データをダウンロードするため時間がかかる場合があります。次回からはキャッシュで速くなります。',langAsk:'このページを別の言語で表示しますか？',noMatch:'一致するツールがありません。別のキーワードでお試しください。'}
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
  var isMobile=false;try{isMobile=window.matchMedia('(max-width: 640px)').matches;}catch(e){}
  var wrap=document.createElement('div');
  wrap.setAttribute('style',isMobile?'display:flex;flex-wrap:wrap;gap:8px;margin:18px 2px 8px':'position:fixed;right:14px;bottom:76px;z-index:9997;display:flex;flex-direction:column;gap:8px');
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
  if(isMobile){var mainEl=document.querySelector('main');(mainEl||document.body).appendChild(wrap);}else{document.body.appendChild(wrap);}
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
  /* home: search, recent/favorites */
  var tools=document.getElementById('tools');
  if(tools){
    var synonyms={'증명사진':'id-photo 여권','워터마크':'watermark','암호':'protect password','비밀번호':'protect','블러':'blur 얼굴 번호판','신분증':'id-card','압축':'compress 용량','변환':'convert heic webp jpg png','자르기':'crop','합치기':'merge','서명':'sign','ocr':'문자 인식','용량':'compress kb','id photo':'id-photo','id':'id-photo id-card','id card':'id-card','password':'protect','white background':'white-bg','background':'white-bg','signature':'sign','証明写真':'id-photo','身分証':'id-card','透かし':'watermark','ウォーターマーク':'watermark','パスワード':'protect','ぼかし':'blur','圧縮':'compress','変換':'convert','切り抜き':'crop','結合':'merge','署名':'sign','文字認識':'ocr','背景':'white-bg','回転':'rotate'};
    var box=document.createElement('div');box.setAttribute('style','max-width:640px;margin:18px auto 6px;padding:0 16px');
    var input=document.createElement('input');input.type='search';input.placeholder='🔍 '+T.search;input.setAttribute('aria-label',T.search);
    input.setAttribute('style','width:100%;padding:13px 18px;font-size:16px;border:2px solid #99f6e4;border-radius:999px;box-sizing:border-box');
    box.appendChild(input);tools.parentNode.insertBefore(box,tools);
    var cards=Array.prototype.slice.call(tools.querySelectorAll('a.tool-card[href$=".html"]'));
    if(!cards.length)cards=Array.prototype.slice.call(tools.querySelectorAll('a[href$=".html"]'));
    var cardData=cards.map(function(a){
      var hay=(a.textContent+' '+(a.getAttribute('href')||'')).toLowerCase();
      return {el:a,hay:hay,hayN:hay.replace(/[-_\/]+/g,' '),group:a.closest('.tool-group-block')};
    });
    var groups=[];
    cardData.forEach(function(d){if(d.group&&groups.indexOf(d.group)<0)groups.push(d.group);});
    var empty=document.createElement('p');
    empty.setAttribute('role','status');
    empty.setAttribute('style','display:none;max-width:640px;margin:22px auto;padding:22px 18px;text-align:center;font-size:15px;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:14px');
    empty.textContent=T.noMatch||'No matching tools';
    var note=tools.querySelector('.tools-note');
    if(note)tools.insertBefore(empty,note);else tools.appendChild(empty);
    function direct(d,t){
      if(!t)return false;
      if(/^[a-z0-9]{1,3}$/.test(t)){
        var re=new RegExp('(^|[^a-z0-9])'+t+'($|[^a-z0-9])');
        return re.test(d.hayN)||re.test(d.hay);
      }
      return d.hay.indexOf(t)>-1||d.hayN.indexOf(t)>-1;
    }
    function tokMatch(d,t){
      if(direct(d,t))return true;
      for(var k in synonyms){
        if(k===t||(t.length>=2&&k.indexOf(t)>-1)){
          var ws=synonyms[k].split(' ');
          for(var i=0;i<ws.length;i++){if(ws[i]&&direct(d,ws[i]))return true;}
        }
      }
      return false;
    }
    function matchCard(d,q){
      if(direct(d,q))return true;
      var toks=q.split(' ');
      for(var i=0;i<toks.length;i++){if(toks[i]&&!tokMatch(d,toks[i]))return false;}
      return true;
    }
    var chips=Array.prototype.slice.call(document.querySelectorAll('.cat-chip[data-cat]'));
    var activeCat='all';
    chips.forEach(function(ch){
      ch.addEventListener('click',function(){
        activeCat=ch.getAttribute('data-cat')||'all';
        chips.forEach(function(c){var on=c===ch;c.classList.toggle('is-on',on);c.setAttribute('aria-pressed',on?'true':'false');});
        applyFilter();
      });
    });
    function applyFilter(){
      var q=input.value.trim().toLowerCase().replace(/[-_\/]+/g,' ').replace(/\s+/g,' ');
      var filtering=(!!q)||activeCat!=='all';
      var shown=0;
      cardData.forEach(function(d){
        var show=((!q)||matchCard(d,q))&&(activeCat==='all'||d.el.classList.contains('cat-'+activeCat));
        d.el.style.display=show?'':'none';
        if(show)shown++;
      });
      groups.forEach(function(g){
        var any=!filtering;
        if(!any){for(var i=0;i<cardData.length;i++){var d=cardData[i];if(d.group===g&&d.el.style.display!=='none'){any=true;break;}}}
        g.style.display=any?'':'none';
      });
      empty.style.display=(filtering&&shown===0)?'':'none';
    }
    input.addEventListener('input',applyFilter);
    applyFilter();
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
  }
  /* first-visit language suggestion */
  if(!store('imgfeather-lang-seen')){
    var nav=(navigator.language||'ko').slice(0,2);
    if(nav!==lang&&['ko','en','ja'].indexOf(nav)>-1){
      var lb=document.createElement('div');
      lb.setAttribute('style','max-width:860px;width:calc(100% - 24px);box-sizing:border-box;margin:12px auto 0;padding:10px 16px;background:#0f172a;color:#fff;border-radius:14px;font-size:14px;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap');
      var target=nav==='ko'?'/'+page:'/'+nav+'/'+page;
      lb.innerHTML='<span>'+T.langAsk+'</span><a href="'+target+'" style="color:#5eead4;font-weight:700">'+nav.toUpperCase()+'</a>';
      var x=document.createElement('button');x.textContent='✕';x.setAttribute('style','background:none;border:0;color:#fff;cursor:pointer;font-size:15px');
      x.onclick=function(){store('imgfeather-lang-seen','1');lb.remove();};
      lb.appendChild(x);
      var hdr=document.querySelector('.site-header');
      if(hdr&&hdr.parentNode){hdr.parentNode.insertBefore(lb,hdr.nextSibling);}else{document.body.insertBefore(lb,document.body.firstChild);}
      setTimeout(function(){store('imgfeather-lang-seen','1');},4000);
    }else{store('imgfeather-lang-seen','1');}
  }
});
})();
