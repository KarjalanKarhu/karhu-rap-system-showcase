// Public synthetic test of evaluation rules, not a real training run.
// All answers and model revisions below are fictional fixture data.
// Never promote this result to a demonstrated artistic skill.
import test from 'node:test';
import assert from 'node:assert/strict';
function evaluateTrial(t) {
  const fail=(reason)=>({status:"REJECT",reason});
  if (!t || !Array.isArray(t.items) || t.items.length<3) return fail("INSUFFICIENT_HOLDOUT");
  if (t.synthetic!==true) return fail("LIVE_VALIDATION_NOT_IMPLEMENTED");
  if (t.baselineRevision===t.candidateRevision || !t.baselineRevision || !t.candidateRevision) return fail("REVISION_INVALID");
  if (t.baselineSet!==t.candidateSet || !t.baselineSet) return fail("UNMATCHED_HOLDOUT");
  if (t.goldFrozen!==true || t.goldSource!=="human-authored-fixture") return fail("GOLD_UNVERIFIED");
  if (!Array.isArray(t.practiceIds) || !Array.isArray(t.items) || t.items.some(x=>t.practiceIds.includes(x.id))) return fail("HOLDOUT_CONTAMINATED");
  if (new Set(t.items.map(x=>x.id)).size!==t.items.length) return fail("DUPLICATE_ITEM");
  if (t.items.some(x=>!x.id || typeof x.gold!=="string" || typeof x.baseline!=="string" || typeof x.candidate!=="string")) return fail("INVALID_ITEM");
  const baseline=t.items.filter(x=>x.baseline===x.gold).length;
  const candidate=t.items.filter(x=>x.candidate===x.gold).length;
  const regressions=t.items.filter(x=>x.baseline===x.gold&&x.candidate!==x.gold).length;
  return {status:regressions>0?"REGRESSION":candidate>baseline?"FIXTURE_GAIN_ONLY":"NO_GAIN",baseline,candidate,total:t.items.length,regressions};
}
const base={
  "synthetic": true,
  "baselineRevision": "baseline-fixture",
  "candidateRevision": "candidate-fixture",
  "baselineSet": "holdout-v1",
  "candidateSet": "holdout-v1",
  "goldFrozen": true,
  "goldSource": "human-authored-fixture",
  "practiceIds": [
    "practice-1"
  ],
  "items": [
    {
      "id": "h1",
      "gold": "3",
      "baseline": "2",
      "candidate": "3"
    },
    {
      "id": "h2",
      "gold": "2",
      "baseline": "2",
      "candidate": "2"
    },
    {
      "id": "h3",
      "gold": "1",
      "baseline": "2",
      "candidate": "1"
    },
    {
      "id": "h4",
      "gold": "2",
      "baseline": "2",
      "candidate": "2"
    }
  ]
};
const cases=[
  [
    "synthetic gain",
    {},
    "FIXTURE_GAIN_ONLY"
  ],
  [
    "no gain",
    {
      "items": [
        {
          "id": "h1",
          "gold": "3",
          "baseline": "2",
          "candidate": "2"
        },
        {
          "id": "h2",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        },
        {
          "id": "h3",
          "gold": "1",
          "baseline": "2",
          "candidate": "2"
        },
        {
          "id": "h4",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        }
      ]
    },
    "NO_GAIN"
  ],
  [
    "regression even if net gain",
    {
      "items": [
        {
          "id": "h1",
          "gold": "3",
          "baseline": "2",
          "candidate": "3"
        },
        {
          "id": "h2",
          "gold": "2",
          "baseline": "2",
          "candidate": "9"
        },
        {
          "id": "h3",
          "gold": "1",
          "baseline": "2",
          "candidate": "1"
        },
        {
          "id": "h4",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        }
      ]
    },
    "REGRESSION"
  ],
  [
    "training overlap",
    {
      "practiceIds": [
        "h1"
      ]
    },
    "REJECT"
  ],
  [
    "changed holdout",
    {
      "candidateSet": "other"
    },
    "REJECT"
  ],
  [
    "unfrozen gold",
    {
      "goldFrozen": false
    },
    "REJECT"
  ],
  [
    "LLM consensus is not gold",
    {
      "goldSource": "model-consensus"
    },
    "REJECT"
  ],
  [
    "duplicate items",
    {
      "items": [
        {
          "id": "h1",
          "gold": "3",
          "baseline": "2",
          "candidate": "3"
        },
        {
          "id": "h2",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        },
        {
          "id": "h3",
          "gold": "1",
          "baseline": "2",
          "candidate": "1"
        },
        {
          "id": "h4",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        },
        {
          "id": "h1",
          "gold": "3",
          "baseline": "2",
          "candidate": "3"
        }
      ]
    },
    "REJECT"
  ],
  [
    "same revision",
    {
      "candidateRevision": "baseline-fixture"
    },
    "REJECT"
  ],
  [
    "too few items",
    {
      "items": [
        {
          "id": "h1",
          "gold": "3",
          "baseline": "2",
          "candidate": "3"
        },
        {
          "id": "h2",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        }
      ]
    },
    "REJECT"
  ],
  [
    "missing result",
    {
      "items": [
        {
          "id": "h1",
          "gold": "3",
          "baseline": "2",
          "candidate": "3"
        },
        {
          "id": "h2",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        },
        {
          "id": "h3",
          "gold": "1",
          "baseline": "2",
          "candidate": null
        },
        {
          "id": "h4",
          "gold": "2",
          "baseline": "2",
          "candidate": "2"
        }
      ]
    },
    "REJECT"
  ],
  [
    "no live claim from synthetic runner",
    {
      "synthetic": false
    },
    "REJECT"
  ]
];
for(const [name,delta,want] of cases) test(name,()=>assert.equal(evaluateTrial({...base,...delta}).status,want));
test("exact gain accounting",()=>assert.deepEqual(evaluateTrial(base),{status:"FIXTURE_GAIN_ONLY",baseline:2,candidate:4,total:4,regressions:0}));
