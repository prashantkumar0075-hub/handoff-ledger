// Command-line front end for an OpenClaw agent (see skills/handoff-ledger/SKILL.md).
// The agent runs `check` when the outgoing lead asks for a handoff, posts the
// summary in chat, and runs `accept` only when another person accepts in chat.
//   node handoff.mjs check  --outgoing ananya.rao
//   node handoff.mjs accept --by dev.patel
//   node handoff.mjs status
// The pending approval lives in .handoff/pending.json so the accept can come
// from a later message, in a new process, after the outgoing lead has logged off.
import plugin from './.runtime/node_modules/@openclaw/lobster/dist/index.js'
import {existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'

process.chdir(dirname(fileURLToPath(import.meta.url)))
const PENDING=join('.handoff','pending.json')
const [cmd,...rest]=process.argv.slice(2)
const flag=n=>{const i=rest.indexOf('--'+n);return i<0?undefined:rest[i+1]}
const handle=v=>{
  const h=String(v??'').trim().toLowerCase()
  if(!/^[a-z][a-z0-9._-]{1,40}$/.test(h))fail('Give a person handle such as dev.patel',64)
  return h
}
function fail(msg,code=1){console.error('ERROR  '+msg);process.exit(code)}

let tool
plugin.register({registerTool(factory){tool=factory({})}})
const call=async p=>JSON.parse((await tool.execute('handoff-ledger',p)).content[0].text)

const row=r=>`| ${r.id} | ${r.task} | ${r.decision} | ${r.assignee??'nobody'} | ${r.reason} |`
const table=q=>['| ID | Task | Decision | Owner | Why |','| --- | --- | --- | --- | --- |',...q.map(row)].join('\n')

if(cmd==='check'){
  const outgoing=handle(flag('outgoing'))
  if(existsSync(PENDING)){
    const p=JSON.parse(readFileSync(PENDING,'utf8'))
    fail(`A handoff from ${p.outgoing} is already waiting for acceptance (since ${p.opened_at}). Accept it first.`,3)
  }
  process.env.LOBSTER_APPROVAL_INITIATED_BY=outgoing
  const res=await call({action:'run',pipeline:'handoff.lobster'})
  if(res.status!=='needs_approval')fail('Expected the approval gate, got '+res.status)
  const {prompt,resumeToken,items}=res.requiresApproval
  const {before,after,changes}=items[0]
  mkdirSync('.handoff',{recursive:true})
  writeFileSync(PENDING,JSON.stringify({outgoing,opened_at:new Date().toISOString(),token:resumeToken,prompt,changes},null,2)+'\n')
  const blocked=after.filter(r=>r.decision!=='REVIEW')
  console.log(`## Shift handoff from ${outgoing}\n`)
  console.log(`At 08:20: ${before.filter(r=>r.decision!=='REVIEW').length} blocked. After the revised roster and evidence: ${blocked.length} blocked, ${after.length-blocked.length} ready for review.`)
  console.log(`Cleared: ${changes.join(', ')||'none'}\n`)
  console.log(table(after))
  console.log(`\n${prompt}\nWaiting for someone other than ${outgoing} to accept.`)
}else if(cmd==='accept'){
  const by=handle(flag('by'))
  if(!existsSync(PENDING))fail('No handoff is waiting. Run check first.',3)
  const p=JSON.parse(readFileSync(PENDING,'utf8'))
  process.env.LOBSTER_APPROVAL_INITIATED_BY=p.outgoing
  process.env.LOBSTER_APPROVAL_APPROVED_BY=by
  let res
  try{res=await call({action:'resume',token:p.token,approve:true})}
  catch(e){console.log('REFUSED  '+e.message);process.exit(2)}
  const rec=res.output?.[0]
  if(!res.ok||!rec?.sha256)fail('Lobster did not seal the handoff: '+JSON.stringify(res).slice(0,300))
  rmSync(PENDING)
  console.log(`SEALED  handed over by ${rec.handed_over_by}, accepted by ${rec.accepted_by}`)
  console.log(`Still open: ${rec.open_escalations.join(', ')||'none'} · for review: ${rec.for_review.join(', ')}`)
  console.log(`Record: handoff-record.json · sha256 ${rec.sha256}`)
}else if(cmd==='status'){
  if(!existsSync(PENDING)){console.log('No handoff is waiting.');process.exit(0)}
  const p=JSON.parse(readFileSync(PENDING,'utf8'))
  console.log(`Waiting: handoff from ${p.outgoing}, opened ${p.opened_at}. Cleared: ${p.changes.join(', ')}.`)
}else{
  fail('Usage: node handoff.mjs check --outgoing <handle> | accept --by <handle> | status',64)
}
