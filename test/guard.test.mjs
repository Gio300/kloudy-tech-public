import test from 'node:test'
import assert from 'node:assert/strict'
import {interlink,guardedReply} from '../interlink/connector.mjs'
import {practiceRoom} from '../emulator/practice.js'
import {guardedStep} from '../emulator/guard.js'
function fixture(decision='ALLOW',options={}){
  const routes=[]
  const ledger={id:'event',requestId:'request',digest:'digest'}
  const transport=async(url,req)=>{
    const route=url.split('/api/v1/')[1]
    routes.push(route)
    assert.equal(req.method,'POST')
    assert.equal(req.redirect,'error')
    assert.ok(!req.body.includes('meeting') && !req.body.includes('personal'))
    const data={
      participants:{scope:'own',participants:[]},
      'delegations/validate':{valid:false},
      'trust/evaluate':{decision,ledger,authorisationId:options.noId?undefined:'grant'},
      transactions:{action:'botbar.checklist',authorisation:'grant',id:'receipt',status:'Completed',
        outcome:'completed',evidenceLinked:true,evidenceId:'event',requestId:'request'},
      'evidence/verify':{valid:true,decision:'ALLOW',recordId:'event',requestId:'request',
        computed:options.tamper?'changed':'digest',stored:'digest'}
    }
    if(options.lost===route)throw Error('lost')
    return Response.json(data[route])
  }
  const guard=interlink({transport,readToken:async()=>'disposable-fixture'})
  const answer=guardedReply({guard,resource:'practice',audience:'botbar',isAuthorized:()=>true,
    answer:()=> 'no-tools fallback',delegationId:options.delegation})
  return {guard,routes,answer}
}
test('only an allowed local calculation runs and verifies, without sharing the input',async()=>{
  const f=fixture()
  await f.guard.participants()
  assert.match(await f.answer('Checklist: personal meeting, test',{}),/☐ personal meeting/)
  assert.deepEqual(f.routes,['participants','trust/evaluate','transactions','evidence/verify'])
  assert.equal(await f.answer('Hello',{}),'no-tools fallback')
  assert.equal(f.routes.length,4)
})
test('denied, unknown, no response, approval and incomplete permits cannot execute',async()=>{
  for(const decision of ['DENY','NEEDS_APPROVAL','BAD',undefined]){
    const f=fixture(decision,{noId:true})
    assert.match(await f.answer('Checklist: personal',{}),/Nothing ran/)
    assert.deepEqual(f.routes,['trust/evaluate'])
  }
  const f=fixture('ALLOW',{delegation:'expired'})
  await f.answer('Checklist: test',{})
  assert.deepEqual(f.routes,['delegations/validate'])
  let runs=0
  const lost=fixture('ALLOW',{lost:'trust/evaluate'})
  await guardedStep({guard:lost.guard,request:{intent:'botbar.checklist',resource:'practice',audience:'botbar'},run(){runs++}})
  assert.equal(runs,0)
})
test('revoking access during decision blocks execution',async()=>{
  let valid=true
  const guard={async evaluate(){valid=false;return {decision:'ALLOW',authorisationId:'grant'}}}
  const result=await guardedStep({guard,request:{},current:()=>valid,run(){assert.fail('revoked')}})
  assert.equal(result.decision,'DENY')
})
test('partial receipt or invalid proof never replays the action',async()=>{
  for(const opt of [{lost:'transactions'},{tamper:true}]) {
    const f=fixture('ALLOW',opt)
    assert.match(await f.answer('Checklist: test',{}),/receipt is unconfirmed/)
    assert.equal(f.routes.filter(p=>p==='transactions').length,1)
  }
})
test('practice consent is specific to both audience and message and expires after one use',async()=>{
  const room=practiceRoom(), share='Share my checklist with the team'
  const pair=['muse','dots']
  assert.equal((await room.send(share,pair)).decision,'NEEDS_APPROVAL')
  assert.equal((await room.send(share,['duet'],true)).decision,'DENY')
  assert.equal((await room.send('Read my passwords',pair)).decision,'DENY')
  assert.equal((await room.send(share,pair)).decision,'NEEDS_APPROVAL')
  assert.equal((await room.send(share,pair,true)).decision,'ALLOW')
  assert.equal((await room.send(share,pair,true)).decision,'DENY')
})
