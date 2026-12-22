// Runs the Handoff Ledger workflow through the official OpenClaw Lobster plugin.
// Outgoing lead: Ananya Rao. Incoming lead: Dev Patel. Lobster pauses at the
// approval gate, refuses a self-approval, then seals the handoff once Dev accepts.
import plugin from './.runtime/node_modules/@openclaw/lobster/dist/index.js'
import {writeFileSync} from 'node:fs'
let tool
plugin.register({registerTool(factory){tool=factory({})}})
const call=async p=>JSON.parse((await tool.execute('handoff-review',p)).content[0].text)

process.env.LOBSTER_APPROVAL_INITIATED_BY='ananya.rao'
const paused=await call({action:'run',pipeline:'handoff.lobster'})
if(paused.status!=='needs_approval')throw Error('expected the approval gate, got '+paused.status)
const {prompt,resumeToken,items}=paused.requiresApproval
const tally=q=>{const b=q.filter(r=>r.decision!=='REVIEW').length;return `${b} blocked · ${q.length-b} for review`}
console.log('initial   ',tally(items[0].before))
console.log('snapshot  ',`${items[0].before.length} tasks saved to the OpenClaw JSON store`)
console.log('revised   ',tally(items[0].after))
console.log('changes   ',items[0].changes.join(', '),'cleared')
console.log('PAUSED    ',prompt)

process.env.LOBSTER_APPROVAL_APPROVED_BY='ananya.rao'
let selfApproval
try{await call({action:'resume',token:resumeToken,approve:true});selfApproval='accepted'}
catch(e){selfApproval=e.message}
console.log('BLOCKED   ',selfApproval)
if(selfApproval==='accepted')throw Error('self-approval must be refused')

process.env.LOBSTER_APPROVAL_APPROVED_BY='dev.patel'
const sealed=await call({action:'resume',token:resumeToken,approve:true})
const rec=sealed.output[0]
console.log('SEALED    ',`accepted by ${rec.accepted_by} · open ${rec.open_escalations.join(', ')} · sha256 ${rec.sha256.slice(0,12)}`)

const receipt={ok:sealed.ok,status:sealed.status,
  approval:{prompt,diff:items[0],self_approval_refused:selfApproval},
  output:[items[0]],record:sealed.output[0]}
writeFileSync('receipt.json',JSON.stringify(receipt,null,2)+'\n')
