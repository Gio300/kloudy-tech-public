import {members,examples,practiceRoom} from './practice.js'
const asset = file => new URL(file,import.meta.url).href
const icons={
 bill:'M3 7h18v12H3z M3 11h18 M6 15h4',list:'m3 6 2 2 3-4 M11 6h10 M3 15l2 2 3-4 M11 15h10',
 share:'M9 8l6-5 6 5 M15 3v12 M6 11H3v10h16v-9',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 send:'M12 20V4 M5 11l7-7 7 7',reset:'M3 12a9 9 0 1 1 3 7 M3 4v8h8',
 arrow:'M5 12h14m-6-6 6 6-6 6', guard:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6',
 expand:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
 back:'M9 5H21V19H9L2 12z M12 9l5 6m0-6-5 6',plus:'M4 12h16 M12 4v16',
 shift:'M7 20v-7H3l9-10 9 10h-4v7z',enter:'M20 5v10H4m6-6-6 6 6 6',
 mic:'M4 11v2m4-6v10M12 3v18m4-14v10m4-6v2',
 phone:'M6 2h12v20H6z M11 19h2',fold:'M2 4h20v16H2z M12 4v16',pc:'M2 4h20v13H2z M12 17v4 M7 21h10'
}
const icon = n => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[n]+'"/></svg>'
const avatar = id => '<img alt="" src="'+asset('art/'+id+(id==='duet'?'.svg':'.png'))+'">'
const button=(text,label,action,cls='')=>'<button type="button" class="'+cls+'" aria-label="'+label+'" data-action="'+action+'">'+text+'</button>'
class BotBarDemo extends HTMLElement {
  connectedCallback(){
    if (this.shadowRoot) return
    const root=this.attachShadow({mode:'open'})
    const $=selector=>root.querySelector(selector)
    const group=selector=>[...root.querySelectorAll(selector)]
    root.innerHTML=`
    <link rel="stylesheet" href="${asset('demo.css')}">
    <div class="stage">
      <div class="guide">
        <span class="over">Interactive preview</span>
        <h2>Try <span>BotBar.</span></h2>
        <p>Tap a bot to chat. Hold one, then tap another to work as a team. Edit a request or try an example.</p>
        <div class="choices">${examples.map(([title,,glyph],i)=>button(icon(glyph)+'<span>'+title+'</span>'+icon('arrow'),title,'example'+i)).join('')}</div>
        <div class="fine">${icon('guard')}<span>Interlink Guard preview · 1413<br>Simulated bots. Nothing leaves this demo.</span></div>
      </div>
      <div class="try">
        <div class="views" role="group" aria-label="Demo device">
          ${['Phone','Fold','PC'].map((name,i)=>button(icon(name.toLowerCase())+name,name,'view'+i)).join('')}
          ${button(icon('reset'),'Reset demo','reset')}
        </div>
        <div class="case" data-mode="0">
          <div class="screen">
            <header><img src="${asset('art/mark.svg')}" alt="">botbar <small>DEMO</small>${button(icon('expand'),'Expand conversation','expand')}</header>
            <div class="chat" role="log" aria-label="Practice chat" aria-live="polite" tabindex="0"></div>
            <div class="guard">${icon('guard')}<span role="status"></span></div>
            <div class="rail" role="group" aria-label="Bots">
              ${Object.entries(members).map(([id,name])=>button(avatar(id),name,'bot-'+id,'bot')).join('')}
              ${button(icon('plus'),'Select multiple bots','multi','add')}
            </div>
            <div class="compose">
              <textarea rows="2" maxlength="600" autocomplete="off" spellcheck="false" aria-label="Practice message" placeholder="Ask your bots…"></textarea>
              ${button(icon('send'),'Send in demo','send','send')}
            </div>
            <div class="keys"></div>
            <div class="bottom">${button(icon('mic')+'<span>Try a voice example</span>','Try a simulated voice command','speech')}</div>
          </div>
        </div>
      </div>
    </div>`
    const area=$('textarea'),chat=$('.chat'),deck=$('.case')
    let selection=['muse','dots'],multiple=false, session=practiceRoom(), rooms=new Map(), shift=false,numeric=false,version=0, hold, held=false
    function current(){
      const key=selection.join('|')
      if(!rooms.has(key)) rooms.set(key,{draft:'',history:[]})
      return rooms.get(key)
    }
    function status(label,state='ready'){
      $('.guard span').textContent=label
      $('.guard').dataset.status=state
    }
    function stop(){
      version++;session.cancel()
      $('.ask')?.remove()
    }
    
    function addMessage(id,message){
      const node=document.createElement('div')
      node.className='bubble '+(id==='you'?'sent':'received')
      if(id!=='you'){
        const sender=document.createElement('b')
        sender.innerHTML=avatar(id)+members[id]
        node.append(sender)
      }
      node.append(document.createTextNode(message))
      chat.append(node)
    }
    function render(){
      chat.replaceChildren()
      const room=current(),names=selection.map(key=>members[key]).join(' + ')
      if(!room.history.length){
        const empty=document.createElement('div')
        empty.className='empty'
        empty.innerHTML='<div>'+selection.map(avatar).join('')+'</div><strong>'+names+'</strong><span>'+(selection.length>1?'Ready to work together':'Ready for a message')+'</span>'
        chat.append(empty)
      } else for(const m of room.history) addMessage(...m)
      area.value=room.draft
      area.placeholder='Message '+(selection.length>1?selection.length+' bots':names)
      for(const el of group('.bot')) el.setAttribute('aria-pressed',selection.includes(el.dataset.action.slice(4)))
      $('.add').setAttribute('aria-pressed',multiple)
      $('.send').disabled=!room.draft.trim()
      status(multiple?'Tap another bot to add or remove it':'Interlink Guard · Practice mode')
      chat.scrollTop=chat.scrollHeight
    }
    function select(id,long=false){
      stop()
      if(long || !multiple) { selection=[id];multiple=long }
      else if(!selection.includes(id)) selection.push(id)
      else if(selection.length>1) selection=selection.filter(v=>v!==id)
      else multiple=false
      render()
    }
    function changed(){
      stop();current().draft=area.value;$('.send').disabled=!area.value.trim()
      status('Interlink Guard · Practice mode')
    }
    function write(value){
      let a=area.selectionStart,b=area.selectionEnd
      if(value==='back'){
        if(a===b && a>0) a-=Array.from(area.value.slice(0,a)).pop().length
        value=''
      }
      if(area.value.length-(b-a)+value.length>600) return
      area.value=area.value.slice(0,a)+value+area.value.slice(b)
      area.setSelectionRange(a+value.length,a+value.length)
      changed()
      area.scrollTop=area.scrollHeight
    }
    function keys(){
      const rows=numeric?['1234567890','@#$%&-+()','!?/:;="']:['qwertyuiop','asdfghjkl','zxcvbnm']
      const key=k=>button(k==='&'?'&amp;':k==='"'?'&quot;':k,k==='"'?'Quote':k,'key'+k.charCodeAt(0))
      $('.keys').innerHTML=rows.map((str,i)=>'<div>'+(i===2?button(icon('shift'),'Shift','shift'):'')+
        [...(shift?str.toUpperCase():str)].map(key).join('')+(i===2?button(icon('back'),'Backspace','back'):'')+'</div>').join('')+
        '<div>'+button(numeric?'ABC':'123','Switch symbols','numbers')+key(',')+button('☁ Kloudy','Space','space')+key('.')+button(icon('enter'),'New line','enter')+'</div>'
    }
    function reset(){
      stop();rooms.clear();selection=['muse','dots'];multiple=false;shift=numeric=false
      session=practiceRoom();current().draft=examples[0][1];deck.classList.remove('large');keys();render()
      status('Ready · Press ↑ to send')
    }
    function view(n){
      deck.dataset.mode=n
      for(const el of group('.views button')) if(el.dataset.action.startsWith('view'))el.setAttribute('aria-pressed',el.dataset.action==='view'+n)
      requestAnimationFrame(()=>{chat.scrollTop=chat.scrollHeight})
    }
    async function send(confirm=false){
      const room=current(), value=room.draft.trim()
      if(!value) return
      const ticket=++version
      const r=await session.send(value,[...selection],confirm)
      if(ticket!==version)return
      if(r.decision==='NEEDS_APPROVAL'){
        $('.ask')?.remove()
        const ask=document.createElement('div')
        ask.className='ask'
        ask.innerHTML='<strong>Share in this practice chat?</strong><span>Only '+selection.map(k=>members[k]).join(' and ')+' in this demo will see the sample list.</span><div>'+button('Cancel','Cancel sharing','cancel')+button('Allow once','Allow once','approve')+'</div>'
        chat.append(ask);chat.scrollTop=chat.scrollHeight
        status('Interlink Guard · Approval needed','ask')
        return
      }
      room.history.push(['you',value])
      if(r.decision==='ALLOW')for (const answer of r.answers)room.history.push([answer.id,answer.text])
      else room.history.push([selection[0],'That action is blocked. No private data was accessed.'])
      room.history=room.history.slice(-40);room.draft='';render()
      if(r.decision==='ALLOW')status('Allowed · '+r.tool)
      else status('Interlink Guard · Blocked','deny')
    }
    area.addEventListener('input',changed)
    area.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();send()}
    })
    root.addEventListener('pointerdown',event=>{
      if(event.target.closest('.keys')) event.preventDefault()
      const bot=event.target.closest('.bot')
      held=false
      if (!bot || event.button!==0) return
      clearTimeout(hold)
      hold=setTimeout(()=>{held=true;select(bot.dataset.action.slice(4),true)},520)
    })
    for(const type of ['pointerup','pointercancel','pointerleave'])root.addEventListener(type,e=>{if(type!=='pointerleave'||e.target.matches?.('.bot'))clearTimeout(hold)},true)
    root.addEventListener('contextmenu',e=>{if(e.target.closest('.bot'))e.preventDefault()})
    root.addEventListener('click',event=>{
      const action=event.target.closest('button')?.dataset.action
      if(!action)return
      if(action.startsWith('bot-')){
        if(!held || event.detail===0)select(action.slice(4),event.shiftKey)
        held=false
      } else if(action.startsWith('view'))view(action.slice(4))
      else if(action.startsWith('example')){
        stop();const i=Number(action.slice(7))
        current().draft=examples[i][1];area.value=current().draft;send()
        if(matchMedia('(max-width:760px)').matches) $('.try').scrollIntoView({block:'start'})
      } else if(action==='send')send()
      else if(action==='approve')send(true)
      else if(action==='cancel'){stop();status('Canceled · Nothing shared')}
      else if(action==='reset')reset()
      else if(action==='expand'){
        const large=deck.classList.toggle('large')
        $('[data-action="expand"]').setAttribute('aria-label',large?'Show keyboard':'Expand conversation')
        chat.scrollTop=chat.scrollHeight
      } else if(action==='multi'){stop();multiple=!multiple;render();status(multiple?'Tap bots to build a team':'Tap one bot for a direct chat')}
      else if(action==='speech'){area.value='Plan a 30 minute meeting on ideas, testing, next steps';changed();status('Sample transcript · Press ↑ to send')}
      else if(action==='numbers'){numeric=!numeric;keys()}
      else if(action==='shift'){shift=!shift;numeric=false;keys()}
      else if(action==='space')write(' ')
      else if(action==='back')write('back')
      else if(action==='enter')write('\n')
      else if(action.startsWith('key')){
        write(String.fromCharCode(Number(action.slice(3))))
        if(shift){shift=false;keys()}
      }
    })
    view('0');reset()
  }
}
if(!customElements.get('botbar-demo'))customElements.define('botbar-demo',BotBarDemo)
