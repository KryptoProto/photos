// Pages under /galleries: the list, a free gallery, and the password page for a private one.
// GitHub Pages has no file at /galleries/<name>, so 404.html loads this too.
(function(){
  "use strict";
  var API="https://photo-galleries.page-gate.workers.dev", INSTAGRAM="https://www.instagram.com/alyxyeenphotography";
  var $=function(id){return document.getElementById(id)}, main=$("main"), base=" | AlyxYeen Photography";
  var path=location.pathname.toLowerCase().replace(/\/+$/,"").replace(/\.html$/,"");
  var id=(path.match(/^\/galleries\/([a-z0-9]+(?:-[a-z0-9]+)*)$/)||[])[1]||"";
  // Private addresses end in eight random letters and digits.
  var isPrivate=/-(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{8}$/.test(id);

  function h(tag,props){
    var e=document.createElement(tag), k;
    for(k in props||{}){if(k in e) e[k]=props[k]; else e.setAttribute(k,props[k])}
    [].slice.call(arguments,2).flat().forEach(function(c){if(c!=null&&c!==false) e.append(c)});
    return e;
  }
  function icon(d){var s=h("span"); s.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'; return s.firstChild}
  var HEART="M12 20.5S3.5 15.600 3.5 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6.300-8.500 11.200-8.500 11.200z";
  function src(p,size){return "/photos/"+p.p+"-"+size+"."+(p.x||"webp")}
  function count(n){return n+(n===1?" photo":" photos")}
  function show(){main.textContent=""; main.append.apply(main,arguments)}

  /* the menu, kept the same as the portfolio's */
  function menu(c){
    if(!c) return;
    var nav=$("nav"), at=nav.children[1];
    nav.firstElementChild.textContent=c.name; $("foot").textContent=c.name+" Photography";
    c.galleries.forEach(function(g){if(g.photos.length) nav.insertBefore(h("a",{href:"/#"+g.id,textContent:g.title}),at)});
    if(!c.commissions) nav.lastElementChild.remove();
    if(id||path==="/galleries") nav.scrollLeft=at.offsetLeft+at.offsetWidth+20-nav.clientWidth;
  }

  async function get(url,opts){
    for(var go=0;;go++){
      try{var r=await fetch(url,Object.assign({signal:AbortSignal.timeout(9000)},opts)); if(r.ok) return await r.json(); throw new Error(r.status)}
      catch(e){if(go) throw e}
    }
  }
  var stamp="?t="+Math.floor(Date.now()/20000);

  function post(route,body){
    return fetch(API+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(function(r){
      return r.json().catch(function(){return {error:"server"}}).then(function(d){if(!r.ok&&!d.error) d.error="server"; return d});
    },function(){return {error:"offline"}});
  }

  /* /galleries */
  function list(all){
    document.title="Galleries"+base;
    show(h("section",{className:"head"},h("h1",{textContent:"Galleries"}),h("p",{textContent:all.some(function(g){return !g.downloads})?"Were you at one of these? Find your photos and download them free.":all.length?"Were you at one of these? Find your photos.":"Free photos from cons and events will be here after each one."})),
      h("section",{className:"cards"},all.map(function(g,i){
        var c=g.photos.find(function(p){return p.p===g.cover})||g.photos[0];
        return h("a",{href:"/galleries/"+g.id},h("img",{src:src(c,"l"),alt:"",loading:i<2?"eager":"lazy"}),h("span",{},h("span",{className:"name",style:"padding:0",textContent:g.title}),h("small",{textContent:count(g.photos.length)})));
      })),
      h("section",{className:"booked"},h("div",{},h("h2",{textContent:"Booked a shoot with me?"}),h("p",{textContent:"Your photos aren't listed here. Open the private link I sent you and enter your password."})),
        h("a",{className:"strong",href:"/#commissions",textContent:"See commissions"})));
  }

  /* a free gallery */
  function gallery(g){
    document.title=g.title+base;
    var KEY="favorites:"+g.id, saved=[], at=0, only=false, busy=false, all=g.photos;
    try{saved=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}
    var favs=new Set(saved);
    function num(p){return g.numbers.get(p.p)}
    function liked(){return all.filter(function(p){return favs.has(p.p)})}

    var img=h("img",{alt:"",draggable:false}), pos=h("span",{"aria-live":"polite"}), stage=h("div",{className:"stage"},img);
    var prev=h("button",{"aria-label":"Previous photo",onclick:function(){step(-1)}},icon("M15 5l-7 7 7 7")), next=h("button",{"aria-label":"Next photo",onclick:function(){step(1)}},icon("M9 5l7 7-7 7"));
    var down=h("button",{className:"big main",textContent:"Download photo",onclick:function(){save([all[at]],down)}});
    var fav=h("button",{className:"big fav",onclick:function(){toggle(all[at])}});
    var ask=h("button",{className:"quiet",textContent:"Is this you? Ask to remove it",onclick:askRemove}), note=h("p",{className:"note",tabIndex:-1,hidden:true});
    note.setAttribute("role","status");
    var viewer=h("section",{className:"viewer","aria-label":"Photo"},stage,h("div",{className:"side"},h("div",{className:"count"},pos,h("div",{},prev,next)),
      h("div",{className:"acts"},down,fav,full,ask,note)));
    // Downloads can be on for everyone, off, or behind a password that the server checks.
    var mode=g.downloads||"open", unlocked=mode==="open", full=h("a",{className:"big",target:"_blank",rel:"noopener noreferrer",textContent:"Full size on Google Drive"});
    function drive(link){full.hidden=!link; if(link) full.href=link}
    drive(g.drive); down.hidden=mode==="off";
    if(mode!=="open"){img.oncontextmenu=function(){return false}; main.classList.add("held")}
    var showAll=h("button",{textContent:"All photos",onclick:function(){only=false; grid()}}), showFavs=h("button",{onclick:function(){only=true; grid()}});
    var downAll=h("button",{className:"big",textContent:"Download favorites",onclick:function(){save(liked(),downAll)}});
    downAll.hidden=mode==="off";
    var box=h("div",{className:"grid"}), none=h("p",{className:"none",textContent:"No favorites yet. Tap the heart on any photo to save it here."});

    show(h("section",{className:"head one"},h("div",{},h("a",{className:"back",href:"/galleries",textContent:"All galleries"}),h("h1",{textContent:g.title})),
        h("p",{textContent:mode==="off"?"Find yourself and save your favorites. Downloads are off for this gallery.":mode==="password"?"Find yourself and save your favorites. Downloading needs the password from AlyxYeen.":"Find yourself, save your favorites, and download them. Always free. Tag @alyxyeenphotography if you post."})),
      viewer,h("section",{},h("div",{className:"tools"},h("div",{},showAll,showFavs),downAll),none,box),
      h("section",{className:"booked",style:"background:none"},h("p",{style:"margin:0",textContent:"Want photos like these at your event?"}),h("a",{className:"strong",href:"/#commissions",textContent:"See commissions"})));

    function view(){
      var p=all[at], n=all.length;
      img.src=src(p,"l"); img.alt=g.title+" photo "+num(p); pos.textContent=(at+1)+" / "+n;
      prev.disabled=next.disabled=n<2; hearts();
      [at+1,at+n-1].forEach(function(k){new Image().src=src(all[k%n],"l")});
    }
    function step(d){note.hidden=true; ask.hidden=false; at=(at+d+all.length)%all.length; view()}
    function hearts(){
      var on=favs.has(all[at].p), n=liked().length;
      fav.textContent=on?"Saved to favorites":"Add to favorites"; fav.setAttribute("aria-pressed",on);
      showFavs.textContent="Favorites ("+n+")"; downAll.disabled=busy||!n;
      [].forEach.call(box.querySelectorAll(".heart"),function(b){b.setAttribute("aria-pressed",favs.has(b.dataset.p))});
      none.hidden=!only||n>0;
    }
    function toggle(p){
      if(favs.has(p.p)) favs.delete(p.p); else favs.add(p.p);
      try{localStorage.setItem(KEY,JSON.stringify(Array.from(favs)))}catch(e){}
      if(only) grid(); else hearts();
    }
    function grid(){
      showAll.setAttribute("aria-pressed",!only); showFavs.setAttribute("aria-pressed",only); box.textContent="";
      (only?liked():all).forEach(function(p){
        var r=p.w/p.h, t=h("div",{className:"tile"},
          h("button",{className:"open","aria-label":"View photo "+num(p),onclick:function(){note.hidden=true; ask.hidden=false; at=all.indexOf(p); view(); viewer.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}},h("img",{src:src(p,"s"),alt:"",loading:"lazy",decoding:"async"})),
          h("button",{className:"heart","aria-label":"Favorite photo "+num(p),onclick:function(){toggle(p)}},icon(HEART)));
        t.querySelector(".heart").dataset.p=p.p;
        t.style.flex=(r>1?"3 1 280px":"1.5 1 165px"); t.style.maxWidth=Math.round(Math.max(r,.66)*250*2.2)+"px"; box.append(t);
      });
      hearts();
    }

    /* asking to have a photo removed */
    function askRemove(){
      var p=all[at], d=$("dialog"), yes=h("button",{className:"big main",textContent:"Hide it and ask"});
      d.textContent="";
      d.append(h("h2",{textContent:"Ask to remove this photo?"}),h("p",{textContent:"It's hidden from this page right away, and AlyxYeen will review it."}),h("div",{},yes,h("button",{className:"big",textContent:"Cancel",onclick:function(){d.close()}})));
      yes.onclick=async function(){
        yes.disabled=true; yes.textContent="Sending…";
        var r=await post("/remove",{gallery:g.id,photo:p.p}); d.close();
        note.textContent="";
        if(r.error==="limit") note.append("You've reached today's limit for requests. ",h("a",{href:INSTAGRAM,target:"_blank",rel:"noopener",textContent:"Message me on Instagram"})," and I'll help with the rest.");
        else if(r.error) note.append("That didn't go through. Try again, or ",h("a",{href:INSTAGRAM,target:"_blank",rel:"noopener",textContent:"message me on Instagram"}),".");
        else if(!r.hidden) note.append("Request sent. AlyxYeen will review it.");
        else{
          note.append("Request sent. That photo is hidden while AlyxYeen reviews it.");
          favs.delete(p.p); all=all.filter(function(x){return x!==p});
          if(!all.length){show(h("section",{className:"head one"},h("h1",{textContent:g.title})),h("div",{className:"msg"},h("p",{textContent:note.textContent}),h("a",{href:"/galleries",textContent:"All galleries"}))); return}
          at=at%all.length; view(); grid();
        }
        note.hidden=false; ask.hidden=!r.error; note.focus({preventScroll:true});
      };
      d.showModal();
    }

    function askPassword(then){
      var d=$("dialog"), pass=h("input",{id:"download-pass",type:"password",autocomplete:"off",autocapitalize:"none",spellcheck:false,required:true,maxLength:200}), go=h("button",{className:"big main",textContent:"Unlock downloads"}), msg=h("p",{className:"bad",hidden:true});
      msg.setAttribute("role","alert"); d.textContent="";
      var form=h("form",{},h("label",{htmlFor:"download-pass",textContent:"Download password"}),pass,msg,go,h("button",{type:"button",className:"big",textContent:"Cancel",onclick:function(){d.close()}}));
      form.onsubmit=async function(e){
        e.preventDefault(); go.disabled=true; msg.hidden=true;
        var r=await post("/download",{id:g.id,password:pass.value}); go.disabled=false;
        if(!r.error){unlocked=true; drive(/^https:\/\/drive\.google\.com\//.test(r.drive)?r.drive:""); d.close(); then(); return}
        msg.textContent=refused(r,"That password isn't right."); msg.hidden=false; pass.select();
      };
      d.append(h("h2",{textContent:"Downloads need a password"}),h("p",{textContent:"Enter the password AlyxYeen gave you."}),form); d.showModal(); pass.focus();
    }

    /* downloads: JPEG copies, because every phone and app opens those */
    async function jpeg(p){
      var r=await fetch(src(p,"l")); if(!r.ok) throw new Error("photo");
      var b=await r.blob(), name=g.id+"-"+String(num(p)).padStart(3,"0")+".jpg";
      if(p.x!=="jpg"){
        var bmp=await createImageBitmap(b), c=h("canvas",{width:bmp.width,height:bmp.height}); c.getContext("2d").drawImage(bmp,0,0); bmp.close();
        b=await new Promise(function(ok,no){c.toBlob(function(x){if(x) ok(x); else no(new Error("photo"))},"image/jpeg",.93)}); c.width=0;
      }
      return new File([b],name,{type:"image/jpeg"});
    }
    function give(blob,name){
      var u=URL.createObjectURL(blob), a=h("a",{href:u,download:name}); document.body.append(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(u)},60000);
    }
    // On phones the share sheet is the only way to save straight to the photo library.
    function shares(files){return matchMedia("(pointer:coarse)").matches&&!!navigator.canShare&&navigator.canShare({files:files})}
    async function save(list,button){
      if(busy||!list.length||mode==="off") return;
      if(!unlocked){askPassword(function(){save(list,button)}); return}
      var label=button.textContent, files=[]; busy=true; button.disabled=true;
      try{
        for(var i=0;i<list.length;i++){button.textContent=list.length>1?"Getting "+(i+1)+" of "+list.length+"…":"Getting photo…"; files.push(await jpeg(list[i]))}
        if(shares(files.slice(0,1))) await share(files,list.length===1);
        else if(files.length===1) give(files[0],files[0].name);
        else give(await zip(files),g.id+"-favorites.zip");
      }catch(e){toast("The download didn't finish. Check your connection and try again.")}
      busy=false; button.disabled=false; button.textContent=label; hearts();
    }
    // The share sheet only opens straight after a tap, so a longer download asks for a second one.
    async function share(files,direct){
      var part=files.slice(0,20), rest=files.slice(20);
      if(direct){try{await navigator.share({files:part}); return}catch(e){if(e.name==="AbortError") return}}
      toast(count(part.length)+(part.length===1?" is":" are")+" ready."+(rest.length?" "+rest.length+" more after this.":""),"Save",function(){
        navigator.share({files:part}).then(function(){if(rest.length) share(rest)},function(e){if(e.name!=="AbortError") toast("Your phone couldn't save those. Try one photo at a time."); else if(rest.length) share(files)});
      });
    }

    var x0=null,y0=0;
    stage.addEventListener("touchstart",function(e){x0=e.touches.length===1&&(!window.visualViewport||visualViewport.scale<1.05)?e.touches[0].clientX:null; y0=e.touches[0].clientY},{passive:true});
    stage.addEventListener("touchend",function(e){
      if(x0===null) return; var dx=e.changedTouches[0].clientX-x0, dy=e.changedTouches[0].clientY-y0; x0=null;
      if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4) step(dx<0?1:-1)},{passive:true});
    addEventListener("keydown",function(e){
      if($("dialog").open||e.metaKey||e.ctrlKey||e.altKey||!all.length) return;
      if(e.key==="ArrowLeft") step(-1); else if(e.key==="ArrowRight") step(1);
    });
    grid(); view();
  }

  var toastTimer;
  function toast(text,label,fn){
    clearTimeout(toastTimer); var t=$("toast"); t.textContent=""; t.append(h("span",{textContent:text}));
    if(label) t.append(h("button",{textContent:label,onclick:function(){t.hidden=true; fn()}}));
    else toastTimer=setTimeout(function(){t.hidden=true},6000);
    t.hidden=false;
  }

  /* one zip file, stored without compression since photos are already small */
  var table;
  function crc(bytes){
    if(!table){table=new Uint32Array(256); for(var n=0;n<256;n++){var c=n; for(var k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; table[n]=c}}
    var v=~0; for(var i=0;i<bytes.length;i++) v=table[(v^bytes[i])&255]^(v>>>8); return ~v>>>0;
  }
  async function zip(files){
    var parts=[], index=[], at=0, now=new Date();
    var time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1, day=(now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate();
    function rec(sig,list){var b=new Uint8Array(4+list.reduce(function(a,x){return a+x[1]},0)), v=new DataView(b.buffer), o=4; v.setUint32(0,sig,true); list.forEach(function(x){if(x[1]===2) v.setUint16(o,x[0],true); else v.setUint32(o,x[0],true); o+=x[1]}); return b}
    for(var i=0;i<files.length;i++){
      var data=new Uint8Array(await files[i].arrayBuffer()), name=new TextEncoder().encode(files[i].name), sum=crc(data);
      var common=[[20,2],[0,2],[0,2],[time,2],[day,2],[sum,4],[data.length,4],[data.length,4],[name.length,2],[0,2]];
      parts.push(rec(0x04034b50,common),name,files[i]);
      index.push(rec(0x02014b50,[[20,2]].concat(common,[[0,2],[0,2],[0,2],[0,4],[at,4]])),name);
      at+=30+name.length+data.length;
    }
    var size=index.reduce(function(a,b){return a+b.length},0);
    return new Blob(parts.concat(index,[rec(0x06054b50,[[0,2],[0,2],[files.length,2],[files.length,2],[size,4],[at,4],[0,2]])]),{type:"application/zip"});
  }

  /* a private gallery */
  function wait(s){return s<90?"a minute":s<5400?Math.ceil(s/60)+" minutes":Math.ceil(s/3600)+" hours"}
  function refused(r,wrong){
    return r.error==="wrong"?wrong+(r.triesLeft<3?" "+r.triesLeft+(r.triesLeft===1?" try":" tries")+" left.":""):
      r.error==="locked"||r.error==="banned"?"Too many wrong tries. Try again in "+wait(r.retryAfter)+".":
      r.error==="offline"?"Couldn't connect. Check your connection and try again.":"Something went wrong on my side. Try again in a minute.";
  }
  function door(){
    document.title="Private gallery"+base;
    var pass=h("input",{id:"gallery-pass",type:"password",autocomplete:"off",autocapitalize:"none",spellcheck:false,required:true,maxLength:200}), go=h("button",{className:"big main",textContent:"Open gallery"}), msg=h("p",{className:"bad",hidden:true});
    msg.setAttribute("role","alert");
    var help=h("p",{className:"help"},"Password not working? ",h("a",{href:INSTAGRAM,target:"_blank",rel:"noopener",textContent:"Message me on Instagram"}));
    var form=h("form",{},h("label",{htmlFor:"gallery-pass",textContent:"Gallery password"}),pass,msg,go), picture=h("img",{src:"/galleries-door.webp",alt:""});
    show(h("div",{className:"door"},picture,h("div",{},h("div",{},h("h1",{textContent:"Your photos are ready"}),h("p",{textContent:"Paid shoots stay private. Enter the password AlyxYeen sent with your link."})),form,help)));
    form.onsubmit=async function(e){
      e.preventDefault(); go.disabled=true; go.textContent="Opening…"; msg.hidden=true;
      var r=await post("/open",{id:id,password:pass.value});
      go.disabled=false; go.textContent="Open gallery";
      if(!r.error){
        var link=/^https:\/\/drive\.google\.com\//.test(r.drive)?r.drive:"";
        var title=h("h1",{tabIndex:-1,textContent:r.title});
        show(h("div",{className:"door"},picture,h("div",{},h("div",{},title,h("p",{textContent:r.note||(link?"Your photos are in a Google Drive folder. Download any you like, full size.":"")}),!link&&h("p",{className:"strong",textContent:"Downloads are turned off right now."})),
          link&&h("a",{className:"big main",href:link,target:"_blank",rel:"noopener noreferrer",textContent:"Open your photos"}),
          h("p",{className:"help"},link?"Trouble opening them? ":"Need your photos? ",h("a",{href:INSTAGRAM,target:"_blank",rel:"noopener",textContent:"Message me on Instagram"})))));
        document.title=r.title+base; title.focus(); return;
      }
      msg.textContent=refused(r,"That password doesn't match this link.");
      msg.hidden=false; pass.select();
    };
  }

  function missing(){
    document.title="Not found"+base;
    show(h("section",{className:"head"},h("h1",{textContent:id?"No gallery here":"Page not found"})),h("div",{className:"msg"},h("p",{textContent:id?"The link may be mistyped, or the gallery was taken down.":"There's nothing at this address."}),
      h("a",{href:id?"/galleries":"/",textContent:id?"All galleries":"Go to the portfolio"})));
  }

  async function start(){
    var free=null;
    if(!id&&path!=="/galleries") return missing();
    try{
      free=(await get("/events.json"+stamp)).galleries;
      var here=free.some(function(g){return g.id===id});
      if(id&&!here) return isPrivate?door():missing();
      var hidden=new Set((await get(API+"/hidden")).photos);
      free=free.map(function(g){
        return Object.assign({},g,{numbers:new Map(g.photos.map(function(p,i){return [p.p,i+1]})),photos:g.photos.filter(function(p){return !hidden.has(p.p)})});
      });
      if(!id) return list(free.filter(function(g){return g.photos.length}));
      var g=free.find(function(x){return x.id===id});
      if(g.photos.length) gallery(g); else missing();
    }catch(e){
      if(isPrivate&&!free) return door();
      show(h("section",{className:"head"},h("h1",{textContent:"Galleries"})),h("div",{className:"msg"},h("p",{textContent:"The photos couldn't load."}),h("button",{className:"big",textContent:"Try again",onclick:function(){location.reload()}})));
    }
  }
  if(id||path==="/galleries") $("nav").querySelector("[href='/galleries']").setAttribute("aria-current","page");
  if(/(^|; )tabs=./.test(document.cookie)){var a=document.querySelector(".account"); a.title="Edit galleries"; a.setAttribute("aria-label","Edit galleries"); a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 013 3L8.500 19 4 20zM14.500 6l3.500 3.500"/></svg>'}
  fetch("/content.json"+stamp).then(function(r){return r.ok?r.json():null}).then(menu).catch(function(){});
  start();
})();
