// Loopback-only public lab; no external provider or credentials.
import http from 'node:http';
import assert from 'node:assert/strict';
import test from 'node:test';
const tasks = Object.freeze({ phon: 'Count syllables in: молоко', rhyme: 'Identify the stressed vowel in: дом' });
function bridge(port, cap = 3) {
  let used = 0;
  return async (task, model = 'fixture-model') => {
    if (!Object.hasOwn(tasks, task)) throw Error('TASK_DENIED');
    if (model !== 'fixture-model') throw Error('MODEL_DENIED');
    if (used >= cap) throw Error('BUDGET_EXHAUSTED');
    used++;
    const body = JSON.stringify({ model, messages: [{ role: 'user', content: tasks[task] }], max_tokens: 32, stream: false });
    const res = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, redirect: 'error', signal: AbortSignal.timeout(1500) });
    if (!res.ok) { await res.body?.cancel(); throw Error(`HTTP_${res.status}`); }
    const reader = res.body.getReader(); let total = 0; const chunks = [];
    try {
      for (;;) { const {value, done} = await reader.read(); if (done) break; total += value.byteLength; if (total > 8192) throw Error('RESPONSE_TOO_LARGE'); chunks.push(Buffer.from(value)); }
    } finally { await reader.cancel(); }
    let data; try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Error('BAD_JSON'); }
    if (data.model !== model) throw Error('MODEL_MISMATCH');
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) throw Error('EMPTY_RESPONSE');
    return { task, model: data.model, answer, provenance: 'LOCAL_SIMULATOR_ONLY' };
  };
}
async function scenario(mode, run) {
  const received = [];
  const s = http.createServer(async (req, res) => {
    if (req.url !== '/v1/chat/completions' || req.method !== 'POST') { res.writeHead(404).end(); return; }
    let body = ''; for await (const chunk of req) body += chunk;
    const data = JSON.parse(body); received.push(data);
    if (mode === 'quota') { res.writeHead(429).end(); return; }
    if (mode === 'redirect') { res.writeHead(302, {location:'/unexpected'}).end(); return; }
    if (mode === 'timeout') return;
    if (mode === 'large') { res.end('x'.repeat(9000)); return; }
    if (mode === 'badjson') { res.end('oops'); return; }
    const answer = data.messages[0].content === tasks.phon ? '3' : 'о';
    res.setHeader('content-type','application/json'); res.end(JSON.stringify({model: mode === 'wrong' ? 'another-model' : data.model, choices:[{message:{content:mode === 'empty' ? '' : answer}}]}));
  });
  await new Promise((ok, no) => { s.once('error',no); s.listen(0,'127.0.0.1',ok); });
  try { await run(s.address().port, received); } finally { s.closeAllConnections(); await new Promise(ok=>s.close(ok)); }
}
test('two real HTTP calls, public task IDs only',()=>scenario('ok',async(p,r)=>{const b=bridge(p); assert.equal((await b('phon')).answer,'3'); assert.equal((await b('rhyme')).answer,'о'); assert.equal(r.length,2); assert.equal(r[0].max_tokens,32);}));
test('unknown task never sent',()=>scenario('ok',async(p,r)=>{await assert.rejects(bridge(p)('private-text'),/TASK_DENIED/); assert.equal(r.length,0);}));
test('unapproved model never sent',()=>scenario('ok',async(p,r)=>{await assert.rejects(bridge(p)('phon','paid-model'),/MODEL_DENIED/); assert.equal(r.length,0);}));
test('request cap',()=>scenario('ok',async(p,r)=>{const b=bridge(p,1); await b('phon'); await assert.rejects(b('phon'),/BUDGET_EXHAUSTED/); assert.equal(r.length,1);}));
test('429 consumes budget without retry',()=>scenario('quota',async(p,r)=>{const b=bridge(p,1); await assert.rejects(b('phon'),/HTTP_429/); await assert.rejects(b('phon'),/BUDGET_EXHAUSTED/); assert.equal(r.length,1);}));
for(const [mode,pattern] of [['wrong',/MODEL_MISMATCH/],['empty',/EMPTY_RESPONSE/],['large',/RESPONSE_TOO_LARGE/],['badjson',/BAD_JSON/],['redirect',/fetch failed/],['timeout',/timeout/i]]) test(mode,()=>scenario(mode,async(p,r)=>{await assert.rejects(bridge(p)('phon'),pattern); assert.equal(r.length,1);}));
