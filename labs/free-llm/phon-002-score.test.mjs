// PHON-002 experimental scorer. Restricted to Russian ordinary word forms.
// Counts vowel letters as a syllable proxy, not acoustic or poetic syllabification.
// Provisional exam key: https://gramota.ru/ (not a general stress dictionary).
// No unknown stress inference; no external calls or account metadata.
import test from 'node:test';
import assert from 'node:assert/strict';
function syllables(word){const w=word.normalize("NFC").toLowerCase();if(!/^[а-яё]+$/u.test(w))throw Error("UNSUPPORTED_WORD");return [...w].filter(c=>"аеёиоуыэюя".includes(c)).length}
function parse(marked){let n=0,s=0;let previous=false;for(const c of marked.normalize("NFC").toLowerCase()){if("аеёиоуыэюя".includes(c)){n++;previous=true;if(c==="ё"){if(s&&s!==n)throw Error("AMBIGUOUS_STRESS");s=n}}else if(c==="\u0301"){if(!previous||(s&&s!==n))throw Error("INVALID_STRESS");s=n;previous=false}else previous=false}if(!s)throw Error("NO_STRESS");return [n,s]}
function grade(content,gold){const seen=new Set();let syllable=0,stress=0;for(const row of content.trim().split(/\r?\n/)){const m=/^([а-яё]+)\s*\|\s*([1-9]\d*)\s*\|\s*([1-9]\d*)\s*$/u.exec(row.trim().normalize("NFC").toLowerCase());if(!m||!Object.hasOwn(gold,m[1])||seen.has(m[1]))throw Error("INVALID_ROW");seen.add(m[1]);const [n,s]=gold[m[1]];syllable+=Number(m[2])===n;stress+=Number(m[3])===s}if(seen.size!==Object.keys(gold).length)throw Error("INCOMPLETE");return {syllable,stress,total:syllable+stress,max:2*seen.size}}
const marked=["му́зыка","путеше́ствие","алфави́т","катало́г","догово́р","звони́т","свёкла","щаве́ль","балова́ть","краси́вее","аэропо́рт","библиоте́ка"];
const gold=Object.fromEntries(marked.map(w=>[w.replace(/\u0301/g,""),parse(w)]));
const rows=Object.keys(gold);
const samples={"120b":[[3,1],[5,2],[3,3],[3,3],[3,2],[2,1],[2,1],[2,2],[3,2],[4,2],[4,3],[5,4]],"20b":[[3,1],[5,3],[4,2],[4,2],[4,2],[2,1],[2,1],[2,1],[3,2],[4,3],[4,3],[5,4]],"qwen":[[3,1],[5,4],[3,3],[3,1],[3,3],[2,1],[2,1],[2,1],[3,2],[3,2],[4,4],[4,3]]};
const fmt=a=>a.map((v,i)=>rows[i]+" | "+v[0]+" | "+v[1]).join("\n");
test("gold syllable counts match vowel proxy",()=>{for(const [w,[n]] of Object.entries(gold)) assert.equal(syllables(w),n)});
test("120b archived normalized answers",()=>assert.deepEqual(grade(fmt(samples["120b"]),gold),{syllable:12,stress:7,total:19,max:24}));
test("20b archived normalized answers",()=>assert.deepEqual(grade(fmt(samples["20b"]),gold),{syllable:9,stress:4,total:13,max:24}));
test("qwen archived normalized answers",()=>assert.deepEqual(grade(fmt(samples.qwen),gold),{syllable:10,stress:6,total:16,max:24}));
test("perfect key",()=>assert.equal(grade(fmt(Object.values(gold)),gold).total,24));
test("missing word rejected",()=>assert.throws(()=>grade(fmt(samples["120b"].slice(0,-1)),gold),/INCOMPLETE/));
test("duplicate rejected",()=>assert.throws(()=>grade(fmt(samples["120b"])+"\nмузыка | 3 | 1",gold),/INVALID_ROW/));
test("unknown word rejected",()=>assert.throws(()=>grade(fmt(samples["120b"]).replace("музыка","песня"),gold),/INVALID_ROW/));
test("unmarked stress not guessed",()=>assert.throws(()=>parse("песня"),/NO_STRESS/));
test("unsupported word rejected",()=>assert.throws(()=>syllables("AI"),/UNSUPPORTED_WORD/));
