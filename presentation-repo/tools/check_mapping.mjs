import fs from "fs";
const data = JSON.parse(fs.readFileSync("src/data.json","utf8"));
let bad=0;
for (const q of data) {
  let cur=0, picks=[];
  for (const ch of q.answer) {
    if (ch === " ") { picks.push({ch:" ",idx:-1}); continue; }
    const idx = q.question.indexOf(ch, cur);
    if (idx === -1) { console.log("FAIL", q.id, q.answer, "at", ch, "cursor", cur); bad++; break; }
    picks.push({ch, idx}); cur = idx + 1;
  }
  const sel = picks.map(p=>p.ch).join("");
  const used = new Set(picks.filter(p=>p.idx>=0).map(p=>p.idx));
  const extras = [...q.question].filter((c,i)=>!used.has(i) && c!==" ").join("");
  console.log(String(q.id).padStart(2,"0"), q.question, "=>", q.answer, "|", picks.map(p=>p.idx>=0?`${p.idx}:${p.ch}`:"_").join(" "), "| extras:", extras, "|", sel===q.answer ? "OK":"MISMATCH");
}
console.log("bad", bad);
