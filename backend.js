// Connects the editor to the shared alyxyeen.com sign-in and to the service that saves the site.
(function(){
  "use strict";
  var GATE="https://page-gate.page-gate.workers.dev", SAVE="https://photos-editor.page-gate.workers.dev";
  var STORE="https://glowup.alyxyeen.com/session.html", STORE_ORIGIN=new URL(STORE).origin;
  var TABS="https://dashboard.alyxyeen.com/tabs.js";
  var token=null, asked=0, box=null, waiting=null;

  /* the sign-in shared by every site lives in a hidden frame */
  var frame=document.createElement("iframe"); frame.hidden=true; frame.title="Sign-in"; frame.src=STORE;
  var ready=new Promise(function(ok){frame.onload=ok}); document.body.append(frame);
  function store(op,value){
    return new Promise(function(done){
      var id="p"+(++asked), timer=setTimeout(function(){finish(null)},10000);
      function finish(t){clearTimeout(timer); removeEventListener("message",hear); done(t)}
      function hear(e){if(e.origin===STORE_ORIGIN&&e.source===frame.contentWindow&&e.data&&e.data.type==="gate"&&e.data.id===id) finish(e.data.token||null)}
      addEventListener("message",hear);
      ready.then(function(){var m={type:"gate",id:id,op:op}; if(op==="set") m.token=value; frame.contentWindow.postMessage(m,STORE_ORIGIN)});
    });
  }

  function wait(s){return s<90?"a minute":s<5400?Math.ceil(s/60)+" minutes":Math.ceil(s/3600)+" hours"}
  function problem(d){
    if(d.error==="wrong") return "That username or password isn't right."+(d.triesLeft>0?" "+d.triesLeft+(d.triesLeft===1?" try":" tries")+" left.":"");
    if(d.error==="locked") return "Too many wrong tries. Try again in "+wait(d.retryAfter)+".";
    if(d.error==="banned") return "Too many wrong tries. Sign in is blocked for "+wait(d.retryAfter)+".";
    return "The sign-in server had a problem. Try again in a minute.";
  }
  function el(tag,props,kids){var e=document.createElement(tag); Object.assign(e,props); (kids||[]).forEach(function(k){e.append(k)}); return e}

  /* shows the sign-in screen and resolves once the login is accepted */
  function signIn(note){
    if(waiting) return waiting;
    waiting=new Promise(function(done){
      var user=el("input",{type:"text",name:"username",autocomplete:"username",autocapitalize:"none",spellcheck:false,required:true}),
        pass=el("input",{type:"password",name:"password",autocomplete:"current-password",required:true}),
        msg=el("p",{className:"dim",textContent:note||""}), go=el("button",{className:"main",textContent:"Sign in"});
      msg.setAttribute("role","alert");
      var form=el("form",{},[el("h2",{textContent:"Sign in to edit"}),el("label",{className:"field"},["Username",user]),el("label",{className:"field"},["Password",pass]),msg,go,el("a",{href:"./",textContent:"Back to the site"})]);
      form.style.cssText="display:grid;gap:18px;width:min(340px,100%)";
      box=el("div",{},[form]); box.style.cssText="position:fixed;inset:0;z-index:20;background:var(--bg);display:grid;place-items:center;padding:24px;overflow:auto";
      document.body.append(box); user.focus();
      form.onsubmit=function(e){
        e.preventDefault(); go.disabled=true; go.textContent="Signing in…"; msg.textContent="";
        fetch(GATE+"/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:user.value,password:pass.value})})
          .then(function(r){return r.json().catch(function(){return {}}).then(function(d){
            if(!r.ok||!d.token){msg.textContent=problem(d); return}
            token=d.token; pass.value=""; box.remove(); box=null; waiting=null; store("set",token); tabs(); done();
          })})
          .catch(function(){msg.textContent="Couldn't reach the sign-in server. Check your connection and try again."})
          .then(function(){go.disabled=false; go.textContent="Sign in"});
      };
    });
    return waiting;
  }

  /* saves the list for the tab bar that the other sites share */
  function tabs(){
    var mine=token, load=window.SiteTabs?Promise.resolve():new Promise(function(ok,no){
      var s=document.createElement("script"); s.src=TABS; s.setAttribute("data-manual",""); s.onload=ok; s.onerror=no; document.head.append(s)});
    load.then(function(){return fetch(GATE+"/page/a",{headers:{Authorization:"Bearer "+mine}})}).then(function(r){return r.ok?r.text():""}).then(function(t){
      var m=t.match(/encodeURIComponent\("([^"]+)"\) \+ "; domain=/); if(m&&token===mine) window.SiteTabs.save(m[1]);
    }).catch(function(){});
  }

  async function call(path,body){
    var r=await fetch(SAVE+path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body||{})});
    var d=await r.json().catch(function(){return {}});
    if(r.ok) return d;
    var e=new Error(d.error||"server"); e.code=r.status===401?"auth":d.error==="conflict"?"conflict":"server";
    if(e.code==="auth"){token=null; store("clear")}
    throw e;
  }
  function saving(path){
    return async function(body){
      try{return await call(path,body)}catch(e){if(e.code==="auth") signIn("Your sign-in ran out. Your changes are safe."); throw e}
    };
  }

  window.EditorBackend={
    ready:async function(){token=await store("get"); if(!token) await signIn(); else tabs()},
    load:async function(){
      for(;;){
        try{return await call("/load")}catch(e){if(e.code!=="auth") throw e; await signIn("Sign in again to keep editing.")}
      }
    },
    upload:saving("/upload"), publish:saving("/publish"),
    signOut:function(){
      token=null; document.cookie="tabs=; domain=alyxyeen.com; path=/; max-age=0; secure";
      store("clear").then(function(){location.href="./"});
    }
  };
})();
