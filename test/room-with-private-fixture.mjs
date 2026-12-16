import test from 'node:test'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
const lib=name=>import(pathToFileURL(join(process.env.BOTBAR_REPO,'products/kloudy-mcp',name)))
const {armPrivateReply}=await lib('private-listener.mjs')
const {disposableMcp}=await lib('disposable-mcp.mjs')
import {guardedReply} from '../interlink/connector.mjs'

test('one approved local tool result in the pinned Kloudy room, no model, no outsider', {timeout:65000}, async t=>{
  const {f,start,op,counts}=await disposableMcp(t)
  const {aa,ab,ba}=f.users
  const client=await start(aa)
  const team='alice'
  const roster=await op(client,'team_members',{team})
  const picks=f.picks(roster.participants,[aa,ab])
  const team_id=picks[0].id.split('/')[0]
  const owner=roster.participants.find(p=>p.id==='owner:'+team_id)
  const approved=roster.participants.filter(p=>p.id===owner.id||picks.some(q=>p.id===q.id))
  const controller=new AbortController()
  t.after(()=>controller.abort())
  const next=await armPrivateReply({
    invoke:(name,input)=>op(client,name,input),identity:{kind:'bot',team_id,handle:team,bot_id:aa.bot},
    approved,signal:controller.signal,intervalMs:1000,lifetimeMs:45000,
    answer:guardedReply({resource:'practice',audience:'botbar',isAuthorized:()=>!controller.signal.aborted,
      answer:()=>assert.fail('No model should be needed'),
      guard:{
        async evaluate(req){assert.equal(req.intent,'botbar.split');return {decision:'ALLOW',authorisationId:'sample',ledger:{id:'test',requestId:'case',digest:'demo'}}},
        async record(){return {id:'receipt',authorisation:'sample',evidenceId:'test',evidenceLinked:true,requestId:'case'}},
        async verify(){return {valid:true,stored:'demo',computed:'demo',recordId:'test',requestId:'case',decision:'ALLOW'}}
      }})
  })
  const room=await f.owner(team,'conversation_create',{team,id:'local-tool-room',title:'Group chat',
    participants:[{id:owner.id,selection:owner.selection},...picks]})
  const scope={team,conversation:room.conversation}
  const send=await f.owner(team,'conversation_send',{...scope,id:'local-tool-message',text:'Split $84 plus 20% tip between 4 people'})
  assert.equal(send.accepted,true)
  const reply=await next()
  assert.equal(reply.original,send.receipt)
  const inbox=await f.owner(team,'conversation_inbox',{...scope,after:0})
  assert.equal(inbox.messages.length,1)
  assert.equal(inbox.messages[0].text,'$25.20 each for 4 people.\n$100.80 total, including $16.80 tip.')
  assert.equal((await f.call(ba,'conversation_inbox',{...scope,after:0})).ok,false)
  await assert.rejects(next(),/Already armed/)
  assert.equal(counts().unauthorized,0)
})
