import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runMessageTool as tool,checkResult,withMessageTools} from '../emulator/tools.js'

test('cents balance including half cents and uneven bills',()=>{
  assert.equal(tool('Split $84 plus 20% tip between 4 people').text,'$25.20 each for 4 people.')
  assert.equal(tool('Split $0.05 + 10% tip among 2').tip,1)
  for(let count=2;count<101;count++) {
    const r=tool('Split 100 with a 15% tip for '+count)
    assert.match(checkResult(r),/\$115\.00/)
    assert.ok(r.extra<count)
  }
  for(const v of ['Split 125 by 0','Split $4 plus 300% among 2','Split $1.999 between 4','Split 3 for 2 and send it'])
    assert.ok(tool(v).help)
})
test('checklist deduplication, measurable reading length, exact agenda',()=>{
  const tasks=tool('Make a checklist: Bread, cheese,\nBREAD')
  assert.deepEqual(tasks.list,['Bread','cheese'])
  assert.match(checkResult(tasks),/1 duplicate/)
  const plan=tool('Plan a 25-minute meeting on demo, review, questions')
  assert.deepEqual(plan.blocks.map(b=>b.minutes),[9,8,8])
  assert.match(checkResult(plan),/25 minutes/)
  assert.equal(tool('Plan a 1 minute meeting on a,b').help,true)
  assert.equal(tool('Count words: One two 🎲').characters,9)
})
test('only explicit local tasks intercept chat, preserve signal and stop',async()=>{
  let calls=0
  const context={signal:new AbortController().signal}
  const fn=withMessageTools((text,ctx)=>{calls++;assert.equal(ctx,context);return text})
  for(const text of ['What is a checklist?','split the tasks','Send the file','Please book a flight']) {
    assert.equal(await fn(text,context),text)
  }
  assert.match(await fn('Split 8 for 4',context),/2\.00 each/)
  assert.equal(calls,4)
  await assert.rejects(fn('Split 8 for 4',{signal:AbortSignal.abort()}))
})
