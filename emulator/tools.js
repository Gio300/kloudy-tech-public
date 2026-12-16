// Portable, pure text tools for the private reply listener and the public simulator.
// Deliberately no DOM, room identity, HTTP, shell, secret or device capabilities.
const money = cents => '$' + (cents / 100).toFixed(2)
const dollars = /^\$?(\d{1,6})(?:\.(\d\d?))?$/
const caution = (name, text) => ({name, text, help:true})
const splitExample = 'Try “Split $84 plus 20% tip between 4 people”.'
const agendaExample = 'Try “Plan a 30 minute meeting on research, design, delivery”.'
const listExample = 'Try “Checklist: check tickets, pack bags, book a ride”.'

function split(text) {
  // Decimal input becomes integer cents. Round the tip once, then allocate the
  // remainder in cents so the proposed shares always add up to the exact total.
  const parts = /^split\s+(\$?\d{1,6}(?:\.\d{1,2})?)(?:\s*(?:plus|with|\+)\s*(?:a\s+)?(\d{1,3})%\s*(?:tip)?)?\s+(?:among|between|for|by|across)\s+(\d{1,3})(?:\s+(?:people|friends|ways|of us))?[.?!]?$/i.exec(text)
  if (!parts) return caution('Split',splitExample)
  const [,whole,fraction=''] = dollars.exec(parts[1])
  const cents = Number(whole)*100 + Number(fraction.padEnd(2,'0'))
  const pct = Number(parts[2] || 0), people = Number(parts[3])
  if (!cents || people < 2 || people > 100 || pct > 100)
    return caution('Split','Use a positive amount, 2–100 people and a tip up to 100%.')
  const tip = Math.floor((cents*pct+50)/100), total = cents+tip
  const each = Math.floor(total/people), extra = total%people
  return {name:'Bill split', cents, tip, people, total, each, extra,
    text:extra ? extra+' × '+money(each+1)+' and '+(people-extra)+' × '+money(each)+'.'
      : money(each)+' each for '+people+' people.', detail:money(total)+' total'+(tip ? ', including '+money(tip)+' tip.' : '.')}
}

function items(raw) {
  return raw.split(/[,;\n]+/).map(x => x.trim().replace(/^(?:[-•]\s+|\[\s?\]\s*)/, '').trim()).filter(Boolean)
}

function checklist(text) {
  const parts = /^(?:(?:make|create)\s+(?:a\s+)?)?(?:checklist|to-do list)(?:\s*:\s*|\s+(?:for|from)\s+)([\s\S]+)$/i.exec(text)
  const all = parts ? items(parts[1]) : []
  const unique = all.filter((item, i) => all.findIndex(other => other.toLowerCase()===item.toLowerCase())===i)
  if (!unique.length || all.length>16 || all.some(x=>x.length>120))
    return caution('Checklist',listExample+' Use up to 16 short items.')
  return {name:'Checklist', list:unique, skipped:all.length-unique.length,
    text:unique.map(x=>'☐ '+x).join('\n'),detail:unique.length+' '+(unique.length===1?'task':'tasks')+'.'}
}

function agenda(text) {
  const match = /^(?:plan|schedule|draft)\s+(?:a\s+)?(\d{1,3})[- ]*(?:minutes?|mins?)\s+(?:meeting|agenda|session)(?:(?:\s+(?:on|for|about)\s+|\s*:\s*)([\s\S]+))?$/i.exec(text)
  if (!match) return caution('Agenda',agendaExample)
  const total = Number(match[1])
  const topics = match[2] ? items(match[2]) : ['Set the goal','Compare ideas','Choose next steps']
  if (!topics.length || topics.length>10 || topics.length>total || total>480 || topics.some(t=>t.length>80))
    return caution('Agenda','Choose 1–10 short topics and allow at least one minute per topic, up to 480 minutes.')
  const blocks = topics.map((label,i)=>({label,minutes:Math.floor(total/topics.length)+Number(i<total%topics.length)}))
  return {name:'Agenda',total,blocks,text:blocks.map(b=>b.minutes+' min · '+b.label).join('\n'),detail:total+' minutes in all.'}
}

export function runMessageTool(input) {
  if (typeof input!=='string' || !input.trim() || input.length>2000) return null
  const text = input.trim()
  if (/^split\s+(?:\$|\d)/i.test(text)) return split(text)
  if (/^(?:(?:make|create)\s+(?:a\s+)?)?(?:checklist|to-do list)(?:\s|:|$)/i.test(text)) return checklist(text)
  if (/^(?:plan|schedule|draft)\s+(?:a\s+)?\d{1,3}[- ]*(?:minutes?|mins?)\s+(?:meeting|agenda|session)\b/i.test(text)) return agenda(text)
  if (/^(?:word count|count words)\s*:/i.test(text)) {
    const value = text.slice(text.indexOf(':')+1).trim()
    if (!value) return caution('Word count','Add some text after “Word count:”.')
    const words = value.split(/\s+/u).length, characters = [...value].length
    return {name:'Word count',words,characters,text:words+' '+(words===1?'word':'words')+' · '+characters+' characters.',detail:'About '+Math.ceil(words/200)+' min to read.'}
  }
  return null
}

// An optional second pass consumes the structured result. Never present an
// independent AI or a bot reply as the source of this deterministic check.
export function checkResult(result) {
  if (!result || result.help) return ''
  if (result.name==='Bill split') {
    const paid = result.each*result.people+result.extra
    if (paid!==result.cents+result.tip) throw Error('Shares do not balance')
    return (result.tip ? money(result.cents)+' + '+money(result.tip)+' tip = ' : 'Total is ')+money(paid)+'. The shares add up.'
  }
  if (result.name==='Checklist') return result.list.length+' unique '+(result.list.length===1?'task':'tasks')+
    (result.skipped ? ' after removing '+result.skipped+' duplicate'+(result.skipped===1?'':'s') : '')+'.'
  if (result.name==='Agenda') {
    const duration = result.blocks.reduce((sum,b)=>sum+b.minutes,0)
    if (duration!==result.total) throw Error('Agenda exceeds time')
    return result.blocks.length+' time blocks add up to '+duration+' minutes. No calendar events created.'
  }
  return result.detail
}

export function withMessageTools(answer) {
  if (typeof answer!=='function') throw TypeError('An existing reply handler is required')
  return async function reply(text, context) {
    context?.signal?.throwIfAborted()
    const result = runMessageTool(text)
    if (!result) return answer(text,context)
    const summary = [result.text,result.detail].filter(Boolean).join('\n')
    if (new TextEncoder().encode(summary).byteLength>4096) return 'Please shorten the request so it fits in one reply.'
    return summary
  }
}
