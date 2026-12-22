import hashlib, json
r=json.load(open('receipt.json'))
assert r['ok'] and r['status']=='ok'
d=r['output'][0]
assert d['changes']==['HO-102','HO-101']
assert json.load(open('baseline.json'))==d['before']
for k,v in [('before',['ESCALATE','ESCALATE','HOLD','REVIEW']),('after',['ESCALATE','REVIEW','REVIEW','REVIEW'])]:
 assert [x['decision'] for x in d[k]]==v
 assert sorted(x['id'] for x in d[k])==['HO-101','HO-102','HO-103','HO-104']
assert next(x for x in d['after'] if x['id']=='HO-102')['assignee']=='Dev Patel'
a=r['approval']
assert 'ananya.rao' in a['self_approval_refused'], 'outgoing lead must not approve her own handoff'
rec=dict(r['record']); seal=rec.pop('sha256')
assert rec['handed_over_by']=='ananya.rao' and rec['accepted_by']=='dev.patel'
assert rec['open_escalations']==['HO-104'] and rec['for_review']==['HO-102','HO-101','HO-103']
assert seal==hashlib.sha256(json.dumps({'before':d['before'],'after':d['after'],**rec},separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
assert json.load(open('handoff-record.json'))==r['record']
print('Verified receipt, saved state, decisions, changes, CRM owner, four-eyes gate and sealed record', seal[:12])
