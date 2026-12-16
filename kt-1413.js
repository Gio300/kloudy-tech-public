(()=>{const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const PROMPT="Help me connect this bot to Kloudy. If you have a terminal, run npx kloudy@latest setup. Show me the account approval step and wait for me to confirm it. Then configure this bot’s MCP client with npx kloudy@latest mcp using my approved bot profile. If you cannot run commands, walk me through the steps. Never ask me to paste a password or token into chat.";
const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
const enc=encodeURIComponent(PROMPT);
const BOTS={
 grok:{name:'Grok Bot',img:'/assets/bots/grokbot.png',open:'grokbot://app/v1/prompt?text='+enc,app:'Grok Bot',note:'If Grok Bot is not installed, use the web link below and paste the prompt there.'},
 dots:{name:'Dots',img:'/assets/bots/dots.png',open:'https://chatgpt.com/?q='+enc,app:'ChatGPT',note:'Choose your Dots conversation in ChatGPT. If the prompt is missing, paste the copy there.'},
 duet:{name:'Duet',img:'/emulator/art/duet.svg',open:'https://claude.ai/new?q='+enc,app:'Claude',note:'Choose your Duet conversation in Claude. If the prompt is missing, paste the copy there.'},
 muse:{name:'Muse',img:'/assets/bots/muse.png',open:'https://www.messenger.com/',app:'Messenger',note:'Choose your Muse conversation in Messenger, then paste the prompt.'}
};
async function copy(t,btn){
 let copied=false;
 try{await navigator.clipboard.writeText(t);copied=true}catch{
   const el=document.createElement('textarea');el.value=t;el.readOnly=true;el.style.cssText='position:fixed;opacity:0';
   document.body.append(el);el.select();try{copied=document.execCommand('copy')}catch{}el.remove()
 }
 if(btn){clearTimeout(btn.timer);btn.textContent=copied?'Copied':'Select text';btn.timer=setTimeout(()=>btn.textContent=btn.id==='popCopy'?'Copy prompt':'Copy',1800)}
 if(!copied&&btn){const range=document.createRange();range.selectNodeContents(btn.previousElementSibling);getSelection().removeAllRanges();getSelection().addRange(range)}
 return copied
}
const pop=$('#pop');let last=null;
function openPop(k){
 const b=BOTS[k];if(!b)return;last=document.activeElement;$('#popImg').src=b.img;$('#popTitle').textContent='Try Kloudy with '+b.name;
 $('#popPrompt').textContent=PROMPT;
 $('#popStep').textContent='Use your own '+b.name+' chat. Copy this prompt, open '+b.app+' and send it to start setup.';
 clearTimeout($('#popCopy').timer);$('#popCopy').textContent='Copy prompt';
 const o=$('#popOpen');o.hidden=false;o.href=b.open;o.textContent='Open '+b.app;
 if(b.open.startsWith('https:')){o.target='_blank'}else{o.removeAttribute('target')}
 $('#popFallback').hidden=k!=='grok';$('#popFallback').href='https://grok.com/';
 $('#popNote').textContent=b.note;pop.hidden=false;$('#popCopy').focus({preventScroll:true});$('.kt-pop-card').scrollTop=0
}
function closePop(){pop.hidden=true;if(last)last.focus({preventScroll:true})}
$$('.kt-bot').forEach(b=>b.addEventListener('click',()=>openPop(b.dataset.bot)));
$('#popClose').addEventListener('click',closePop);pop.addEventListener('click',e=>{if(e.target===pop)closePop()});addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden)closePop()});
$('#popCopy').addEventListener('click',e=>copy(PROMPT,e.currentTarget));
$$('[data-copy]').forEach(b=>b.addEventListener('click',()=>copy(b.dataset.copy,b)));
// Keep the sticky bar useful on iPhones without offering an APK there.
if(isIOS){
 const app=$('#getapp');app.removeAttribute('download');app.href='#demo';
 app.querySelector('span').textContent='Try demo';$('#getappnote').hidden=true;
}
// One short introduction. The labels remain available when motion is disabled.
function invite(){
 const tiles=$$('.kt-bot'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(reduced.matches || scrollY>8 || (location.hash && location.hash!=='#top') || document.hidden || !pop.hidden)return;
 let active, timer, index=0;
 const events=new AbortController(), opts={signal:events.signal};
 function finish(){
  events.abort();clearTimeout(timer);active?.classList.remove('is-showing')
 }
 function next(){
  active?.classList.remove('is-showing');
  active=tiles[index++];
  if(!active){finish();return}
  active.classList.add('is-showing');
  timer=setTimeout(next,1160)
 }
 for(const name of ['scroll','keydown','click','pagehide'])addEventListener(name,finish,{...opts,passive:true});
 document.addEventListener('visibilitychange',finish,opts);
 reduced.addEventListener('change',finish,opts);
 timer=setTimeout(next,380)
}
invite();
document.addEventListener('keydown',e=>{
 if(pop.hidden||e.key!=='Tab')return;
 const items=[...pop.querySelectorAll('button,a[href]')].filter(x=>!x.hidden);
 if(e.shiftKey && document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
 else if(!e.shiftKey && document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
});
const pr=$('#progress');addEventListener('scroll',()=>{const h=document.documentElement;pr.style.width=(h.scrollTop/Math.max(1,h.scrollHeight-innerHeight)*100)+'%'},{passive:true});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});$$('.reveal').forEach(el=>io.observe(el));
if(location.hash.length>1){const tg=document.getElementById(location.hash.slice(1));if(tg){$$('.reveal').forEach(x=>x.classList.add('in'));const de=document.documentElement;de.style.scrollBehavior='auto';tg.scrollIntoView();setTimeout(()=>{de.style.scrollBehavior=''},50)}}
const f=$('#wform');if(f){const t0=Date.now();f.addEventListener('submit',async e=>{e.preventDefault();const m=$('#wmsg');const fd=new FormData(f);const email=String(fd.get('email')||'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>254){m.textContent='Please enter a valid email.';return}
 const api=document.querySelector('meta[name="kt-api"]');if(!api){m.textContent='The waitlist opens in a moment. Please try again soon.';return}
 if(Date.now()-t0<2500){m.textContent='Please wait a moment and try again.';return}m.textContent='Sending…';try{const r=await fetch(api.content,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,name:String(fd.get('name')||'').slice(0,80),website:String(fd.get('website')||''),elapsed:Date.now()-t0})});
 m.textContent=r.ok?"You're on the list. Thanks!":'Something went wrong. Please try again later.';if(r.ok)f.reset()}catch(_){m.textContent='Something went wrong. Please try again later.'}})}
})();