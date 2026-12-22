"""Deterministic, read-only marketing handoff compiler for fictional cases."""
import argparse, json, re
from datetime import datetime, timezone

def stamp(s):
    d = datetime.fromisoformat(s)
    if d.utcoffset() is None:
        raise ValueError("timestamps must include an offset")
    return d.astimezone(timezone.utc)

def compile_ledger(data, now):
    roster = {}
    ids = set()
    rows = []
    for x in data["roster"]:
        a, b = stamp(x["starts"]), stamp(x["ends"])
        if a >= b or not re.fullmatch(r"[A-Z]{2,8}", x["team"]):
            raise ValueError("invalid shift")
        roster.setdefault(x["team"], []).append((a, b, x["owner"]))
    for x in data["tasks"]:
        ident = x["id"]
        if not re.fullmatch(r"HO-[0-9]{3}", ident) or ident in ids:
            raise ValueError("invalid or duplicate task id")
        ids.add(ident)
        due = stamp(x["due"])
        if x.get("complete") is True:
            continue
        candidates = sorted((max(a, now), b, owner) for a, b, owner in roster.get(x["team"], [])
                            if b > now and max(a, now) < due)
        evidence = x.get("evidence")
        if evidence is not None and not re.fullmatch(r"QA-[0-9]{3}", evidence):
            raise ValueError("invalid evidence reference")
        if due <= now:
            disposition, why = "ESCALATE", "deadline reached"
        elif not candidates:
            disposition, why = "ESCALATE", "no team coverage before deadline"
        elif not evidence:
            disposition, why = "HOLD", "required QA evidence missing"
        else:
            disposition, why = "REVIEW", f"review {evidence} before authorizing work"
        c = candidates[0] if candidates else None
        rows.append({"id":ident,"task":x["task"],"team":x["team"],"due_utc":due.isoformat(),
                     "assignee":c[2] if c else None,"coverage_at_utc":c[0].isoformat() if c else None,
                     "decision":disposition,"reason":why})
    rows.sort(key=lambda r: ({"ESCALATE":0,"HOLD":1,"REVIEW":2}[r["decision"]],r["due_utc"],r["id"]))
    return {"mode":"fictional read-only handoff; no messages sent; no work authorized","queue":rows}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("fixture")
    p.add_argument("--at",required=True)
    a=p.parse_args()
    with open(a.fixture,encoding="utf8") as f:
        print(json.dumps(compile_ledger(json.load(f),stamp(a.at)),indent=2))
if __name__=="__main__": main()
