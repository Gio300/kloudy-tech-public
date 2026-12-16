// Trusted host only. Never serve this directory as part of the browser demo.
// The signed-in host resolves its own identity, audience and permissions.
import {guardedStep} from '../emulator/guard.js'
import {runMessageTool} from '../emulator/tools.js'
const base = 'https://interlink-guard.tech/api/v1'
const id = value => typeof value==='string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(value)
function requireValue(condition) {if(!condition) throw Error('Interlink check unavailable')}

export function interlink({readToken, transport=fetch}) {
  requireValue(typeof readToken==='function')
  async function call(route,body){
    const token=await readToken()
    requireValue(typeof token==='string' && token.length>10 && !/\s/.test(token))
    const response=await transport(base+route,{method:'POST',redirect:'error',
      signal:AbortSignal.timeout(8000),cache:'no-store',
      headers:{authorization:'Bearer '+token,'content-type':'application/json'},
      body:JSON.stringify(body)})
    requireValue(response.ok && response.headers.get('content-type')?.startsWith('application/json'))
    const value=await response.json()
    requireValue(value && typeof value==='object' && !Array.isArray(value))
    return value
  }
  return {
    async participants(){
      const page=await call('/participants',{q:'',scope:'own'})
      requireValue(page.scope==='own' && Array.isArray(page.participants))
      return page.participants
    },
    async delegation(identifier){
      requireValue(id(identifier))
      return call('/delegations/validate',{identifier})
    },
    async evaluate(request){
      const {intent,resource,audience,delegationId}=request
      requireValue(id(intent) && id(resource) && id(audience))
      if (delegationId!==undefined) {
        const grant=await this.delegation(delegationId)
        const now=Date.now()
        requireValue(grant.valid===true && !grant.expired && grant.identifier===delegationId &&
          grant.audience===audience && grant.scope===intent && Date.parse(grant.valid_from)<=now &&
          Date.parse(grant.expires)>now && grant.checks?.belongs_to_organisation===true &&
          grant.checks.active===true && grant.checks.not_expired===true)
      }
      // Text-only tools. Never omit an amount or let a financial request reuse
      // a text-only permission. Monetary and arbitrary operations are unsupported.
      requireValue(['botbar.split','botbar.checklist','botbar.agenda','botbar.word-count'].includes(intent))
      const result=await call('/trust/evaluate',{intent,resource,audience,delegationId})
      if (result.decision!=='ALLOW') return {decision:result.decision==='NEEDS_APPROVAL'?'NEEDS_APPROVAL':'DENY'}
      // The published spec does not guarantee an authorisationId on ALLOW.
      // Never substitute a ledger ID, request ID or arbitrary browser input.
      requireValue(id(result.authorisationId) && id(result.ledger?.id) &&
        id(result.ledger.requestId) && typeof result.ledger.digest==='string' && !!result.ledger.digest)
      return {decision:'ALLOW',authorisationId:result.authorisationId,ledger:result.ledger}
    },
    async record({intent},permit){
      requireValue(permit.decision==='ALLOW' && id(permit.authorisationId) && id(permit.ledger?.id))
      const receipt=await call('/transactions',{name:'BotBar text tool',action:intent,
        authorisationId:permit.authorisationId,outcome:'completed',evidenceId:permit.ledger.id})
      requireValue(receipt.action===intent && receipt.status!=='Failed' && receipt.outcome==='completed')
      return receipt
    },
    verify(evidenceId){
      requireValue(id(evidenceId))
      return call('/evidence/verify',{id:evidenceId})
    }
  }
}

// Place behind an already authorized private room listener. The original owner
// and audience checks are still required before answering, and before delivery.
export function guardedReply({guard, resource, audience, delegationId, answer, isAuthorized, onReceipt}) {
  requireValue(id(resource) && id(audience) && typeof answer==='function' && typeof isAuthorized==='function')
  return async (text,context)=>{
    context?.signal?.throwIfAborted()
    requireValue(typeof text==='string' && text.trim() && text.length<=2000)
    const current=()=>!context?.signal?.aborted && isAuthorized(context)===true
    requireValue(current())
    const intent=[
      [/^split\s+(?:\$|\d)/i,'botbar.split'],
      [/^(?:(?:make|create)\s+(?:a\s+)?)?(?:checklist|to-do list)(?:\s|:|$)/i,'botbar.checklist'],
      [/^(?:plan|schedule|draft)\s+(?:a\s+)?\d{1,3}[- ]*(?:minutes?|mins?)\s+(?:meeting|agenda|session)\b/i,'botbar.agenda'],
      [/^(?:word count|count words)\s*:/i,'botbar.word-count']
    ].find(([re])=>re.test(text.trim()))?.[1]
    // Fallback must be an existing no-tools text responder.
    if(!intent) return answer(text,context)
    const step=await guardedStep({guard,current,request:{intent,resource,audience,delegationId},
      run(){
        const result=runMessageTool(text)
        requireValue(result)
        const value=[result.text,result.detail].filter(Boolean).join('\n')
        return new TextEncoder().encode(value).length<=4096?value:'Please shorten this request.'
      }})
    requireValue(current())
    if(step.decision==='NEEDS_APPROVAL')return 'This tool needs approval. Nothing ran.'
    if(step.decision!=='ALLOW')return 'This tool is unavailable. Nothing ran.'
    onReceipt?.({intent,recorded:step.recorded,verified:step.verified})
    return step.value+(step.verified?'':'\nThe tool ran, but its receipt is unconfirmed.')
  }
}
