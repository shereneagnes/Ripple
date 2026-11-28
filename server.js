import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type as T } from '@google/genai';

const str = { type: T.STRING }, arr = { type: T.ARRAY, items: str };
const O = (p) => ({ type: T.OBJECT, properties: p, required: Object.keys(p) });
const NODE = O({ id: str, parentId: str, title: str, description: str, causalReason: str, stakeholder: str, category: str, timeHorizon: str, impact: str, uncertainty: str, assumptions: arr, conditions: arr, possibleMitigation: arr });
const NODES = { type: T.ARRAY, items: NODE };
const G = O({ nodes: NODES });
const EXP = O({ whatIsHappening: str, whyItMatters: str, whoIsAffected: str, mainConflict: str, couldGoRight: str, couldGoWrong: str, whatToExplore: str, pitch30: str });
const SCN = O({ explain: EXP, understood: str, assumptions: arr, unknowns: arr, clarification: str, title: str, description: str, decision: str, category: str, stakeholders: arr, horizon: str, constraints: str, nodes: NODES });
const TX = O({ text: str, bullets: arr });
const AL = O({ futures: { type: T.ARRAY, items: O({ name: str, decision: str, nodes: NODES }) } });

const RULES = `You are RIPPLE's consequence-reasoning engine. Interpret informal text, abbreviations and typos by context (clg=college, ppl=people, tmrw=tomorrow, bcz/coz=because, uni=university, govt=government); never change names, numbers, dates or prices, and never present your assumptions as facts the user gave. Build causal chains: decision -> immediate -> secondary -> third-level. Every node must be a specific possible event (never a restatement of the input), say in causalReason WHY it follows from its parent, name the affected stakeholder, and be unique. Never write filler such as "adapt or resist", "may react", "face challenges". Include positive, negative, neutral/mixed and unexpected effects only where logically justified. Never give probabilities or statistics. All outcomes are hypothetical. Node ids must be unique; parentId is "r" for first-level nodes (children of the decision), otherwise the id of an EARLIER node. category: financial|operational|technological|social|environmental|psychological|behavioural|legal|accessibility|safety|reputation|strategic. timeHorizon: immediate|short|medium|long. impact: positive|negative|neutral|mixed. uncertainty: low|medium|high. Keep descriptions under 30 words.`;

const ctxS = (p) => 'Active scenario context (JSON): ' + JSON.stringify(p.ctx || {});
const ACT = {
  generate_scenario: [SCN, (p) => `Situation in the user's own words: ${p.text}\nExtra context: ${p.extra || 'none'}\nFill the seven fields (category must be one of Education, Technology, Environment, Healthcare, Business, Finance, Society, Transportation, Infrastructure, Other; horizon = immediate|short|medium|long; stakeholders = specific groups; constraints = constraints stated or clearly implied). "understood" = one-sentence cleaned-up interpretation. "assumptions" = what you assumed; "unknowns" = key missing facts. Put ONE short question in "clarification" only if an ambiguity would materially change the scenario, else "". Fill "explain" with plain-English answers of 1-3 sentences each: whatIsHappening, whyItMatters, whoIsAffected (who is affected and how), mainConflict, couldGoRight, couldGoWrong, whatToExplore, and pitch30 (a spoken 30-second presentation explanation, about 70 words, clearly hypothetical). Then produce 14-24 nodes: 4-7 first-level branches, 2-3 second-level outcomes per major branch, third-level where credible.`],
  expand_consequence: [G, (p) => `${ctxS(p)}\nSelected node id: ${p.nodeId}. ` + ({
    expand: 'Add 2-4 NEW downstream consequences of the selected node: direct children use parentId = the selected node id; a third-level node uses the id of a new child you just created.',
    over: 'Add ONE plausible but less obvious consequence that is NOT already in the graph. parentId must be the id of an existing node it genuinely follows from.',
    alt: 'Add 2-3 nodes showing a different way the selected node could develop. parentId = the selected node id.'
  }[p.mode] || '') + ' Do not repeat existing titles.'],
  explain_consequence: [TX, (p) => `${ctxS(p)}\nSelected node id: ${p.nodeId}. Task: ` + ({
    why: 'Explain the mechanism by which this could happen, in simple language.',
    prevent: 'List practical conditions, actions or interventions that could reduce or prevent it.',
    challenge: 'Identify assumptions that may be wrong, conditions under which it would NOT happen, and alternative explanations.',
    simple: 'Explain it to a student who has never studied this topic.'
  }[p.mode] || 'Explain it.') + ' Short answer in "text", key points in "bullets".'],
  generate_alternatives: [AL, (p) => `${ctxS(p)}\nPropose 2 genuinely different alternative decisions to the original one (not retitled copies). Each needs its own graph of 10-16 nodes whose branches reflect the real differences between the decisions.`],
  analyze_impact: [TX, (p) => `${ctxS(p)}\nAnalyse the CURRENT graph across financial, social, environmental, operational, technological and human-wellbeing dimensions (only those the graph supports). For each: what could change, who is affected, which node titles contribute, why it matters, key assumptions. No numeric scores. Put an overview in "text" and one bullet per dimension.${p.q ? '\nUser question: ' + p.q : ''}`],
  generate_report: [TX, (p) => `${ctxS(p)}\nWrite a plain-English report in "text" with these headed sections: Executive summary; Situation overview; Initial decision; Main causal pathways; Most important possible consequences; Stakeholders affected; Positive and negative possibilities; Alternative futures (if present); Main trade-offs; Critical uncertainties; Possible preventive measures; Conclusion; then EXPLAIN THIS SCENARIO TO A JUDGE with a 30-second explanation, a 60-second explanation, a detailed presentation explanation, five likely judge questions with accurate sample answers. Only claims supported by the graph; label everything hypothetical.`],
  ask_ripple: [TX, (p) => `${ctxS(p)}\nConversation so far: ${JSON.stringify(p.hist || [])}\nUser question: ${p.q}\nAnswer specifically about this scenario and graph, concisely, in simple English.`]
};

const STOP = /^(that|with|this|their|from|have|will|which|could|would|they|them|than|into|more|some|also|when|what|where|because|about|other|there|these|those|being|were|been|may|might)$/;
const words = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.test(w)));
const sim = (a, b) => { const x = words(a), y = words(b); if (x.size < 3 || y.size < 3) return 0; let i = 0; x.forEach((w) => y.has(w) && i++); return i / Math.min(x.size, y.size); };
const shares = (a, b) => { const x = words(a), y = words(b); for (const w of x) if (w.length > 3 && y.has(w)) return true; return false; };
const GENERIC = /adapt or resist|may react|react negatively|face challenges|experience difficulties|situation may change|things may change|management faces|stakeholders (could|may|might)|businesses may face problems|people may (be )?(upset|unhappy)|mixed (feelings|reactions)/i;
const VAGUE_WHO = /^(stakeholders?|people|everyone|all|users|public|others|general public)$/i;
// Local quality gate: returns Map(nodeId -> reason) for vague, repetitive, generic, unrelated or restating nodes.
function audit(nodes, known = [], decision = '', scn = '') {
  const bad = new Map(), byId = new Map(nodes.map((n) => [n.id, n]));
  const flag = (x, m) => { if (!bad.has(x.id)) bad.set(x.id, m); };
  nodes.forEach((x, i) => {
    const t = x.title || '', d = x.description || '', par = byId.get(x.parentId);
    if (GENERIC.test(t + ' ' + d)) flag(x, 'generic wording');
    if (t.length < 8 || d.length < 30) flag(x, 'too vague or short');
    if (!x.causalReason || x.causalReason.length < 25) flag(x, 'missing causal reason');
    if (sim(x.causalReason, t) > 0.9 && sim(x.causalReason, d) > 0.9) flag(x, 'causal reason only repeats the node');
    if (!(x.stakeholder || '').trim() || VAGUE_WHO.test((x.stakeholder || '').trim())) flag(x, 'missing or vague stakeholder');
    if (decision && (sim(t, decision) >= 0.8 || sim(d, decision) >= 0.9)) flag(x, 'restates the decision');
    if (known.some((k) => sim(t, k) >= 0.8)) flag(x, 'duplicates an existing node');
    for (let j = 0; j < i; j++) if (sim(t, nodes[j].title) >= 0.8 || sim(d, nodes[j].description) >= 0.85) { flag(x, 'repeats another node'); break; }
    const mine = `${t} ${d} ${x.causalReason || ''}`, ptxt = par ? `${par.title} ${par.description}` : '';
    if (!shares(mine, ptxt) && !shares(mine, scn)) flag(x, 'no link to its parent or the scenario');
  });
  return bad;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '300kb' }));

// Only the public/ folder is served as static files (favicon etc.); .env and server code stay private.
app.use(express.static(path.join(__dirname, 'public')));

// Only index.html is served (so .env and server code can never be downloaded).
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.post('/api/ai', async (req, res) => {
  const J = (o, s = 200) => res.status(s).json(o);
  const key = process.env.GEMINI_API_KEY;
  if (!key || key.includes('paste-your-key')) return J({ error: 'GEMINI_API_KEY is missing. Put your key in the .env file, then stop and restart with npm start.' }, 503);
  const b = req.body || {}, p = b.payload || {}, A = ACT[b.action];
  if (!A) return J({ error: 'Unknown action' }, 400);
  if (b.action !== 'generate_scenario' && !(p.ctx && Array.isArray(p.ctx.nodes) && p.ctx.nodes.length)) return J({ error: 'No active scenario context was sent.' }, 400);
  if (['expand_consequence', 'explain_consequence'].includes(b.action) && !p.ctx.nodes.some((n) => n.id === p.nodeId)) return J({ error: 'Selected node is not in the active scenario.' }, 400);
  if (b.action === 'generate_scenario' && !(p.text || '').trim()) return J({ error: 'Please describe your situation.' }, 400);
  if (b.action === 'ask_ripple' && !(p.q || '').trim()) return J({ error: 'Empty question.' }, 400);

  const ai = new GoogleGenAI({ apiKey: key });
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const run = async (prompt, schema) => {
    const r = await Promise.race([
      ai.models.generateContent({ model, contents: prompt, config: { systemInstruction: RULES, responseMimeType: 'application/json', responseSchema: schema, temperature: 0.7 } }),
      new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 60000))
    ]);
    return JSON.parse(r.text);
  };
  try {
    const prompt = A[1](p);
    const known = ((p.ctx && p.ctx.nodes) || []).map((n) => n.title);
    const decision = (p.ctx && p.ctx.decision) || '';
    const scn = b.action === 'generate_scenario' ? `${p.text} ${p.extra || ''}` : JSON.stringify(p.ctx || {}).slice(0, 6000);
    const lists = (o) => (o.nodes ? [o.nodes] : (o.futures || []).map((f) => f.nodes || []));
    const msgs = (o) => lists(o).flatMap((l) => [...audit(l, known, decision, scn)].map(([id, m]) => `"${(l.find((x) => x.id === id) || {}).title}" (${m})`));
    const prune = (l) => { const bd = audit(l, known, decision, scn); return l.filter((x) => !bd.has(x.id)); };
    let out = await run(prompt, A[0]);
    const EXPK = ['whatIsHappening', 'whyItMatters', 'whoIsAffected', 'mainConflict', 'couldGoRight', 'couldGoWrong', 'whatToExplore', 'pitch30'];
    const miss = (o) => (b.action === 'generate_scenario' ? EXPK.filter((k) => !(o.explain && String(o.explain[k] || '').trim().length > 10)).map((k) => `explain.${k} is missing or empty`) : []);
    const bad = msgs(out).concat(miss(out));
    if (bad.length) { // one bounded repair pass, then drop whatever is still flagged
      try { out = await run(`${prompt}\n\nQuality review of your previous answer found these problems: ${bad.slice(0, 10).join('; ')}.\nPrevious JSON: ${JSON.stringify(out)}\nReturn an improved FULL answer: replace or remove vague, repeated, unrelated or generic nodes with specific causal ones.`, A[0]); } catch { /* keep first answer */ }
      if (out.nodes) out.nodes = prune(out.nodes);
      if (out.futures) out.futures.forEach((f) => { f.nodes = prune(f.nodes || []); });
    }
    if (b.action === 'generate_scenario' && (out.nodes || []).length < 6) return J({ error: 'Gemini’s graph was too vague after quality review. Add more detail to your description and try again.' }, 502);
    out.quality = { flaggedBeforeRepair: bad.length };
    return J(out);
  } catch (e) {
    const m = String((e && e.message) || e);
    console.error('Gemini error:', m);
    if (/429|quota|rate/i.test(m)) return J({ error: 'Gemini rate limit reached. Wait a moment and try again.' }, 429);
    if (/timeout/i.test(m)) return J({ error: 'Gemini took too long to respond. Try again.' }, 504);
    if (/API key|permission|401|403/i.test(m)) return J({ error: 'Gemini rejected the API key. Check the key in your .env file.' }, 502);
    if (/JSON/i.test(m)) return J({ error: 'Gemini returned an invalid response. Try again.' }, 502);
    return J({ error: 'The Gemini request failed. See the terminal window for details.' }, 502);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '127.0.0.1', () => console.log(`RIPPLE is running. Open http://localhost:${PORT} in Chrome.`));
