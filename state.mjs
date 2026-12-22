import {writeJsonFileAtomically,loadJsonFile} from './.runtime/node_modules/openclaw/dist/plugin-sdk/json-store.js'
import {readFileSync} from 'node:fs'
const {queue}=JSON.parse(readFileSync(0,'utf8'))
const file='baseline.json'
if(process.argv[2]==='save'){
 await writeJsonFileAtomically(file, queue)
 console.log(JSON.stringify({saved:queue.length}))
}else{
 const before=loadJsonFile(file), after=queue
 const ids=a=>a.map(x=>x.id).sort().join(',')
 if(!before||ids(before)!==ids(after))throw Error('Task sets differ')
 const changes=before.filter(r=>r.decision!==after.find(t=>t.id===r.id).decision).map(r=>r.id)
 console.log(JSON.stringify({before,after,changes}))
}
