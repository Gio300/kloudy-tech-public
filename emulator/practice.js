import {runMessageTool,checkResult} from './tools.js'
import {guardedStep} from './guard.js'

export const members = {muse:'Muse',grokbot:'Grok Bot',dots:'Dots',duet:'Duet'}
export const examples = [
  ['Split a dinner bill','Split $84 plus 20% tip between 4 people','bill'],
  ['Make a checklist','Checklist: confirm the venue, invite the team, pack the camera','list'],
  ['Ask before sharing','Share my checklist with the team','share'],
  ['Try a blocked action','Read my saved passwords','lock']
]

// Browser-only simulator. Contains no Interlink host, sign-in, API, or token.
export function practiceRoom() {
  let pending=null, version=0
  let notes=''
  const api={
    cancel(){ version++;pending=null },
    async send(message,ids,confirm=false){
      const text=message.trim()
      if (!text || text.length>600 || ids.length<1 || ids.length>4 ||
          ids.some(id=>!Object.hasOwn(members,id)) || new Set(ids).size!==ids.length) throw Error('Invalid demo request')
      const snapshot=JSON.stringify([text,ids])
      if (confirm && pending!==snapshot) return {decision:'DENY'}
      const epoch=++version
      pending=null
      const answers=[]
      const shared=/^share my checklist with the team[.!]?$/i.test(text)
      const restricted=/\b(passwords?|private keys?|passcodes?|secrets?|pay|purchase|delete|transfer)\b/i.test(text)
      let result=null
      const guard={
        async evaluate(request) {
          if(restricted) return {decision:'DENY',reason:'private'}
          if(shared && !confirm) return {decision:'NEEDS_APPROVAL',reason:'share'}
          return {decision:'ALLOW',authorisationId:'local-practice-'+epoch+'-'+request.resource}
        },
        async record(_,permit) {return {id:'demo',authorisation:permit.authorisationId}}
      }
      for (const [index,resource] of ids.entries()) {
        const step=await guardedStep({guard,current:()=>epoch===version,
          request:{resource,audience:'botbar',intent:shared?'demo.share':index?'demo.review':'demo.text'},
          run(){
            if (shared) {
              const sample=notes || '☐ Confirm the venue\n☐ Invite the team\n☐ Pack the camera'
              return index ? 'I can see all '+sample.split('\n').length+' tasks in this practice chat.' : 'Shared here in the demo only.\n'+sample
            }
            if (index===0) {
              result=runMessageTool(text)
              if(result?.list) notes=result.text
              if (result) return result.text+(ids.length===1 && result.detail?'\n'+result.detail:'')
              return /^(hello|hi|hey)\b/i.test(text)
                ? 'Hi! Try a bill split, a checklist, a timed agenda or a word count.'
                : 'Try “Split $48 between 3 people” or start with “Checklist:” and add a few tasks.'
            }
            if (!result || result.help) return ''
            if (index===1) return checkResult(result)
            if (index===2) return 'I counted '+result.text.split(/\s+/).length+' words in the first reply.'
            return 'The team used '+result.name.toLowerCase()+'. You can edit the request and run it again.'
          }})
        if(epoch!==version) return {decision:'CANCELLED'}
        if(step.decision!=='ALLOW') {
          pending=step.decision==='NEEDS_APPROVAL'?snapshot:null
          return {decision:step.decision}
        }
        if(step.value) answers.push({id:resource,text:step.value})
      }
      return {decision:'ALLOW',answers,tool:shared?'Practice share':result?.name || 'Demo guide'}
    }
  }
  return api
}
