// Run with "local" and a site folder or against the published marketing page.
// Never launches a third-party app, submits the waitlist or sends a message.
import {chromium} from 'playwright'
import {stat, mkdir, readFile} from 'node:fs/promises'
import {join, resolve, sep, extname} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'

const [target, output, dir] = process.argv.slice(2)
if(!['local','live'].includes(target) || !output)throw Error('node test/patents.mjs local|live screenshot-folder [site-folder]')
const base=resolve(dir||'.')
const types={'.pdf':'application/pdf','.js':'text/javascript','.html':'text/html','.css':'text/css','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}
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
const records=[
 ['QVault','64/172,925','2026-10-09','qvault-64172925.pdf'],
 ['BotBar','64/190,956','2026-11-03','botbar-64190956.pdf']
]
async function exercise(width,height){
 const touch=width<600
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch})
 try {
  const page=await ctx.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(url+'#patents',{waitUntil:'domcontentloaded',timeout:30000})
  await page.locator('botbar-demo .case').waitFor()
  assert.equal(await page.locator('.kt-bot').count(),4)
  assert.equal(await page.locator('img[src*="kb-land.webp"]').count(),2)
  const section=page.locator('#patents')
  await page.evaluate(()=>document.fonts.ready)
  await section.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
  await page.waitForTimeout(950)
  assert.equal(await section.locator('a').count(),2)
  assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  const capture=async suffix=>page.screenshot({path:join(output,target+'-'+width+suffix+'.png'),animations:'disabled'})
  await capture('')
  for(const [name,number,date,pdf] of records){
   const card=section.locator('article').filter({hasText:name})
   const link=card.getByRole('link',{name:'View '+name+' receipt',exact:false})
   assert.ok((await card.innerText()).includes(number))
   assert.match(await card.innerText(),/Patent pending/i)
   assert.equal(await card.locator('time').getAttribute('datetime'),date)
   assert.equal(await link.getAttribute('href'),'/patents/'+pdf)
   const href=url+'patents/'+pdf
   assert.equal(await link.getAttribute('target'),'_blank')
   const bounds=await link.boundingBox()
   assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1&&bounds.height>=44)
   if(touch&&name==='BotBar'){
    await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    await page.waitForTimeout(150)
    await capture('-lower')
   }
   const received=ctx.waitForEvent('response',{predicate:r=>r.url()===href&&r.status()===200,timeout:12000})
   const popup=ctx.waitForEvent('page',{timeout:12000})
   const [res,child]=await Promise.all([received,popup,touch?link.tap():link.click()])
   assert.match(res.headers()['content-type'],/^application\/pdf\b/)
   const fetch=await ctx.request.get(href)
   assert.equal(fetch.url(),href)
   assert.equal(fetch.status(),200)
   const bytes=await fetch.body()
   assert.equal(bytes.subarray(0,5).toString(),'%PDF-')
   assert.ok(bytes.equals(await readFile(join(base,'patents',pdf))))
   console.log(target,width,name,'PDF opened, length and bytes verified',bytes.length)
   await child.close()
  }
 }finally{await ctx.close()}
}
try {for(const [w,h] of [[1440,940],[390,844],[320,700]])await exercise(w,h)}
finally{await browser.close();host?.close()}
