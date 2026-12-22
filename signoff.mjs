// Seals the approved handoff as a tamper-evident record: SHA-256 over the exact
// before/after queues and the change list, plus who handed over and who accepted.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const diff=JSON.parse(readFileSync(0,'utf8'))
const record={
  shift:'2026-12-21T08:20:00+05:30',
  handed_over_by:process.env.LOBSTER_APPROVAL_INITIATED_BY??null,
  accepted_by:process.env.LOBSTER_APPROVAL_APPROVED_BY??null,
  open_escalations:diff.after.filter(r=>r.decision==='ESCALATE').map(r=>r.id),
  for_review:diff.after.filter(r=>r.decision==='REVIEW').map(r=>r.id),
  changes:diff.changes
}
record.sha256=createHash('sha256').update(JSON.stringify({before:diff.before,after:diff.after,...record})).digest('hex')
writeFileSync('handoff-record.json',JSON.stringify(record,null,2)+'\n')
console.log(JSON.stringify(record))
