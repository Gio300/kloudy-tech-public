import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const cdp=await page.context().newCDPSession(page)
  const writes=[]
  page.on('request',request=>{if(request.method()!=='GET')writes.push(request.method())})
  for (const url of ['https://kloudy.tech/#demo','https://kloudy.tech/emulator/']){
    const res=await page.goto(url,{waitUntil:'domcontentloaded'})
    assert.equal(res.status(),200)
    const demo=page.locator('botbar-demo')
    const tap=label=>demo.getByRole('button',{name:label,exact:true}).tap({timeout:4000})
    await demo.locator('.case').waitFor()
    await page.waitForTimeout(950)
    const rect=await demo.locator('.stage').boundingBox()
    assert.ok(rect.y>=-20 && rect.y<320, 'Check direct link scroll position '+rect.y)
    await tap('Grok Bot')
    await demo.getByText('Ready for a message').waitFor({timeout:3500})
    await demo.locator('.try').evaluate(e=>e.scrollIntoView({behavior:'instant'}))
    const target=await demo.getByRole('button',{name:'Muse',exact:true}).boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x+16,y:target.y+16}]})
    await page.waitForTimeout(610)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await tap('Duet')
    await demo.getByText('Muse + Duet').waitFor({timeout:3000})
    await tap('Split a dinner bill')
    await demo.getByText(/shares add up/).waitFor({timeout:3000})
    await tap('PC')
    await demo.getByText(/shares add up/).waitFor({timeout:3000})
    await tap('Reset demo')
    assert.deepEqual(writes,[])
    console.log('PASS',url,'touch tap, hold, add, two bot results, switch, reset, no outbound writes')
  }
} finally {await browser.close()}
