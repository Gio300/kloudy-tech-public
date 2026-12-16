// Run with "local" and a site folder or against the published marketing page.
// Never launches a third-party app, submits the waitlist or sends a message.
import {chromium} from 'playwright'
import {stat, mkdir, readFile} from 'node:fs/promises'
import {join, resolve, sep, extname} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'

const [target, output, dir] = process.argv.slice(2)
if(!['local','live'].includes(target) || !output)throw Error('node test/invitation.mjs local|live screenshot-folder [site-folder]')
const base=resolve(dir||'.')
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}
await mkdir(output,{recursive:true})
let host, url='https://kloudy.tech/'
if(target==='local'){
 host=createServer(async(req,res)=>{
  const key=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'
  const name=resolve(base,key)
  try{
   if(!name.startsWith(base+sep)||!types[extname(name)]||!(await stat(name)).isFile())throw Error()
   res.writeHead(200,{'content-type':types[extname(name)]});res.end(await readFile(name))
  }catch{res.writeHead(404);res.end()}
 })
 await new Promise(done=>host.listen(0,'127.0.0.1',done))
 url='http://127.0.0.1:'+host.address().port+'/'
}
const browser=await chromium.launch()
const ids=['grok','dots','muse','duet'], names=['Grok Bot','Dots','Muse','Duet']
const apps=['Grok Bot','ChatGPT','Messenger','Claude']
const links=['grokbot://app/v1/prompt','https://chatgpt.com/','https://www.messenger.com/','https://claude.ai/new']
async function check(kind,width,height,mode='no-preference'){
 const mobile=width<640
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,reducedMotion:mode,
   ...(kind==='iphone'?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'}:{})})
 try{
 const page=await ctx.newPage()
 page.setDefaultTimeout(4800)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))errors.push(r.method())})
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:25000})
 const shot=(name,h)=>page.screenshot({path:join(output,kind+'-'+name+'.png'),...(h?{clip:{x:0,y:0,width,height:h}}:{})})
 const tiles=page.locator('.kt-bot')
 await page.locator('botbar-demo .case').waitFor()
 assert.equal(await tiles.count(),4)
 const bar=await page.locator('#installbar').innerText()
 assert.ok(bar.includes((mobile?'Tap':'Click')+' a bot to try it'),bar)
 assert.ok(!bar.includes('iPhone'))
 assert.equal(await page.locator('img[src*="kb-land.webp"]').count(),2)
 assert.match(await page.locator('.kt-hero .fine').innerText(),/PC and iPhone coming soon/)
 if(kind==='iphone')assert.equal(await page.locator('#getapp').getAttribute('href'),'#demo')
 const bounds=await tiles.evaluateAll(list=>list.map(el=>{const {x,y,right,height}=el.getBoundingClientRect();return [x,y,right,height]}))
 assert.ok(bounds.every(([x,y,r,h])=>x>=0&&r<=width&&h>=43),JSON.stringify(bounds))
 const app=await page.locator('#getapp').boundingBox()
 assert.ok(app.x>=bounds[3][2]&&app.x+app.width<=width+1,JSON.stringify({bounds,app}))
 if(mode==='reduce'){
   await page.waitForTimeout(670)
   assert.equal(await page.locator('.kt-bot.is-showing').count(),0)
   await shot('still',200)
 }else{
   for(const [i,id] of ids.entries()){
    const active=page.locator('.kt-bot.is-showing[data-bot="'+id+'"]')
    await active.waitFor({timeout:2300})
    await page.waitForTimeout(320)
    assert.equal(await page.locator('.kt-bot.is-showing').count(),1)
    const hint=await active.locator('.kt-invite').boundingBox()
    assert.ok(hint && hint.x>=0 && hint.x+hint.width<=width+1,JSON.stringify(hint))
    if(i===0||kind==='desktop')await shot(id,216)
   }
   await page.locator('.kt-bot.is-showing').waitFor({state:'detached',timeout:2000})
   assert.equal(await page.locator('.kt-invite:visible').count(),0)
   assert.deepEqual(await tiles.evaluateAll(list=>list.map(el=>{const {x,y,right,height}=el.getBoundingClientRect();return [x,y,right,height]})),bounds)
 }
 for(const [i,id] of ids.entries()){
   const tile=page.getByRole('button',{name:'Try '+names[i],exact:true})
   if(mobile)await tile.tap(); else await tile.click()
   const popup=page.locator('#pop')
   assert.equal(await popup.isVisible(),true)
   assert.ok((await popup.innerText()).includes('Try Kloudy with '+names[i]))
   assert.match(await page.locator('#popPrompt').innerText(),/npx kloudy@latest setup/)
   assert.equal(await page.locator('#popOpen').innerText(),'Open '+apps[i])
   const dest=new URL(await page.locator('#popOpen').getAttribute('href'))
   assert.equal(dest.href.split('?')[0],links[i])
   if(id!=='muse')assert.equal(dest.searchParams.get(i===0?'text':'q'),await page.locator('#popPrompt').innerText())
   assert.equal(await page.locator('#popFallback').isVisible(),i===0)
   if(i===0)await shot('dialog')
   assert.ok(await page.locator('.kt-pop-card').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   await page.keyboard.press('Escape')
   assert.equal(await popup.isVisible(),false)
   assert.equal(await tile.evaluate(b=>document.activeElement===b),true)
 }
 assert.deepEqual(errors,[])
 console.log(kind,width,mode,'PASS')
 }finally {await ctx.close()}
}
try{
 const touch=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 try{
  touch.setDefaultTimeout(3800)
  await touch.goto(url,{waitUntil:'domcontentloaded',timeout:25000})
  const bubble=touch.locator('[data-bot="grok"].is-showing .kt-invite')
  await bubble.waitFor()
  await bubble.tap()
  await touch.getByRole('dialog',{name:'Try Kloudy with Grok Bot'}).waitFor()
  await touch.waitForTimeout(1200)
  assert.equal(await touch.locator('.is-showing').count(),0)
  await touch.getByRole('button',{name:'Close',exact:true}).tap()
  assert.equal(await touch.locator('#pop').isVisible(),false)
  console.log('Tap the animated overlay, stop on interaction, dismiss dialog PASS')
 }finally{await touch.close()}
 const cases=[['desktop',1440,910],['iphone',390,844],['compact',320,643],['small',375,700,'reduce'],['laptop',1024,780,'reduce'],['tablet',768,1024,'reduce']]
 for(const batch of [cases.slice(0,3),cases.slice(3)]){
   const results=await Promise.allSettled(batch.map(c=>check(...c)))
   for(const r of results)if(r.status==='rejected'){process.exitCode=1; console.error(r.reason)}
 }
}finally{await browser.close();host?.close()}
