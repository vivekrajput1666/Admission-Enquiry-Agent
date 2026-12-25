// Sends the 20 test questions to a running site and checks admin protection and rate limits.
//   node scripts/check-live.mjs https://your-site
import { QUESTIONS } from "../tests/questions.ts";

const base = process.argv[2];
const chat = (content) =>
  fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content }] }),
  });

let failed = 0;
for (const { q, must, mustNot, lead } of QUESTIONS) {
  const body = await (await chat(q)).json();
  const ok = must.test(body.reply) && !mustNot?.test(body.reply) && (!lead || body.offerLead);
  if (!ok) failed++;
  console.log(ok ? "pass" : "FAIL", q);
  console.log(`     [${body.mode}${body.offerLead ? ", form" : ""}] ${String(body.reply ?? body.error).replace(/\n/g, " / ")}`);
}
console.log(`${QUESTIONS.length - failed}/${QUESTIONS.length} questions passed`);
console.log("21st chat request in a minute:", (await chat("hi")).status);
for (const path of ["/api/admin/leads", "/api/admin/leads/export"]) {
  console.log(path, "without login:", (await fetch(base + path)).status);
}
console.log("/admin without login:", (await fetch(`${base}/admin`, { redirect: "manual" })).status);
process.exitCode = failed ? 1 : 0;
