/* Pages for bills, votes, PACs, lobbying groups and firms, companies, committees, caucuses, races, outside groups,
ethics statements, states and districts. */
const L = require('./_seo_lib');
const H = require('./_seo_people');
const { q, one, inList, MEMBERS, COMMITTEES, CAUCUSES, META, names, esc, P, a, personLink, ST, PN, PADJ, ord, num, money, pct, date, isoOf,
  congYears, clamp, title, firstSentences, facts, rows, sec, cols, note, SITE } = L;
const { billKeyFromCode, billLabel, distName, racePath } = H;
const BURL = { hr: 'house-bill', s: 'senate-bill', hjres: 'house-joint-resolution', sjres: 'senate-joint-resolution' };

/* ---------------- bill ---------------- */
// the 1947–2002 bills data uses Jan 1 when only the year is known
const fuzzyDate = d => /-01-01$/.test(String(d)) ? String(d).slice(0, 4) : date(d);
function stepsHtml(ty, ms, intro, la, law) {
  ms = Object.assign({}, ms || {}); if (law && !ms.L) ms.L = '?';
  const sf = ty[0] === 's';
  const steps = [['Introduced', intro], [sf ? 'Passed the Senate' : 'Passed the House', sf ? ms.S : ms.H], [sf ? 'Passed the House' : 'Passed the Senate', sf ? ms.H : ms.S],
    ['Sent to the President', ms.P || (ms.L ? '?' : '')], [ms.V && !ms.L ? 'Vetoed' : 'Became law', ms.L || ms.V]];
  return rows(steps.map(([k, v]) => [esc(k), v ? (v === '?' ? 'Yes' : esc(fuzzyDate(v))) : '—'])) + (la && la[1] ? `<p>Latest action: ${esc(la[1])} (${esc(date(la[0]))})</p>` : '');
}
function billStatus(ms, law) {
  ms = ms || {};
  if (ms.L || law) return 'Became law'; if (ms.V) return 'Vetoed'; if (ms.P) return 'Sent to the President';
  if (ms.H && ms.S) return 'Passed both chambers'; if (ms.H) return 'Passed the House'; if (ms.S) return 'Passed the Senate'; return 'Introduced';
}
async function bill(key) {
  const r = await one(`bills?key=eq.${encodeURIComponent(key)}&select=key,congress,bill_type,number,indexable,light,detail`);
  if (!r) return null;
  const b = (r.light || []).slice();
  Object.entries(r.detail || {}).forEach(([i, v]) => b[+i] = v);
  const [ttl, short, spId, spn, intro, cos, cosp, pa, com, sum, ms, law, la, votes] = b;
  const c = r.congress, ty = r.bill_type, label = billLabel(key), name = short || ttl || label;
  const status = billStatus(ms, law);
  const [n, meta, comms, rollVotes, spBills, topicBills, ctx] = await Promise.all([names([spId]), c === 119 ? META(['lobbied_bills', 'lobby']) : {}, COMMITTEES(),
    q(`vote_index?select=key,chamber,voted_on,title&bill_key=eq.${encodeURIComponent(key)}&order=voted_on,key`),
    spId ? q(`bills?select=key,title&congress=eq.${c}&light->>2=eq.${encodeURIComponent(spId)}&key=neq.${encodeURIComponent(key)}&order=became_law.nullslast,number&limit=10`) : [],
    pa ? q(`bills?select=key,title&congress=eq.${c}&light->>7=eq.${encodeURIComponent(pa)}&key=neq.${encodeURIComponent(key)}&indexable=is.true&order=became_law.nullslast,number&limit=10`) : [],
    L.context(c, intro)]);
  const lob = c === 119 && meta.lobbied_bills ? meta.lobbied_bills[ty.toUpperCase() + r.number] : null;
  const clients = lob && lob.top && lob.top.length ? await q(`lobby_clients?select=id,name&name=${inList(lob.top)}`) : [];
  const cid = Object.fromEntries(clients.map(x => [x.name, x.id]));
  const commId = nm => { const s = String(nm).replace(/ Committee$/, '').toLowerCase(); const ch = ty[0] === 's' ? 'senate' : 'house';
    const hit = comms.rows.find(x => x.data.ch === ch && x.name.toLowerCase().replace(/^(house|senate) committee on /, '').replace(/^(house|senate) /, '') === s.replace(/^(house|senate) committee on /, '').replace(/^committee on /, ''));
    return hit; };
  const cs = ['D', 'R', 'I'].map(x => [x, (cosp || {})[x] || 0]).filter(x => x[1]);
  const lead = `${label} in the ${ord(c)} Congress (${congYears(c)})${short && ttl && short !== ttl ? `, the ${short},` : ''} ${status === 'Introduced' ? 'was introduced' : status.toLowerCase().startsWith('became') ? 'became law' : 'has ' + status.toLowerCase().replace('passed', 'passed')}${intro ? ` ${status === 'Introduced' ? '' : '— introduced '}${/-01-01$/.test(intro) ? 'in ' + intro.slice(0, 4) : 'on ' + date(intro)}` : ''}${spn ? `, sponsored by ${n[spId] ? n[spId].name : spn}` : ''}${cos ? ` with ${num(cos)} co-sponsors` : ''}.`;
  const t = `${label} (${ord(c)} Congress): ${name}`;
  const desc = clamp(`${lead} ${sum ? firstSentences(sum, 200) : ''}`, 158);
  const body = `<p class="sr-sub">${esc(label)} · ${ord(c)} Congress · ${congYears(c)}</p><h1>${esc(name)}</h1>
<p class="sr-lead">${esc(lead)}${rollVotes.length ? ` Congress held ${num(rollVotes.length)} roll call vote${rollVotes.length === 1 ? '' : 's'} on it.` : ''}</p>${ctx ? `<p>${esc(ctx)}</p>` : ''}
${facts([['Status', status], ['Introduced', intro ? fuzzyDate(intro) : null], ['Co-sponsors', cos != null ? num(cos) : null], ['Policy area', pa || null], ['Public law', law && /\d/.test(law) ? law : null], ['Groups that lobbied', lob ? num(lob.n) : null]])}
${sec('What it does', sum ? `<p>${esc(sum)}</p><p><small>Summary by the nonpartisan Congressional Research Service.</small></p>` : '')}
${sec('Official title', short && ttl && short !== ttl ? `<p>${esc(ttl)}</p>` : '')}
${sec('Sponsor', spId || spn ? `<p>${spId && n[spId] ? personLink(n, spId) : esc(spn)}${cs.length ? `. Co-sponsors: ${cs.map(([p, k]) => `${k} ${PN[p]}${k > 1 ? 's' : ''}`).join(', ')}.` : ''}</p>` : '')}
${sec('Where it stands', stepsHtml(ty, ms, intro, la, law))}
${sec('How Congress voted', (votes || []).length ? rows(votes.map(v => [`${esc(v[5] || 'Vote')}<br><small>${v[0] === 'H' ? 'House' : 'Senate'} · ${esc(date(v[1]))}${v[4] ? ' · ' + esc(v[4]) : ''}</small>`, `${v[2]}–${v[3]}`])) : '')}
${sec('Every roll call vote on this bill', rollVotes.length ? rows(rollVotes.map(v => [a(P('vote', v.key, v.title), clamp(unshout(v.title), 110)), `${v.chamber === 'S' ? 'Senate' : 'House'} · ${esc(date(v.voted_on))}`])) : '')}
${sec(`More bills from ${spId && n[spId] ? n[spId].name : (spn || 'the sponsor')} in the ${ord(c)} Congress`, spBills.length ? rows(spBills.map(x => [a(P('bill', x.key, x.title), `${billLabel(x.key)}: ${clamp(x.title, 100)}`), ''])) : '')}
${sec(`Other ${pa || ''} bills in the ${ord(c)} Congress`, topicBills.length ? rows(topicBills.map(x => [a(P('bill', x.key, x.title), `${billLabel(x.key)}: ${clamp(x.title, 100)}`), ''])) : '')}
${sec('Who lobbied on it', lob ? `<p>${num(lob.n)} organizations named this bill in lobbying reports (${esc((meta.lobby || {}).periods || '')}). Biggest spenders among them:</p>${cols(lob.top.map(x => cid[x] ? a(P('lobbying', cid[x], x), x) : esc(x)))}` : '')}
${sec('Committees', (com || []).length ? cols(com.map(x => { const h = commId(x); return h ? a(P('committee', h.id, h.name), x) : esc(x); })) : '')}
${sec('More', cols([a(`https://www.congress.gov/bill/${ord(c)}-congress/${BURL[ty] || ty}/${r.number}`, 'Full text and every action on Congress.gov'), a('/bills', 'Browse all bills')]))}
${note(c < 108 ? 'From the Congressional Bills Project (Adler and Wilkerson), covering 1947–2002.' : 'From GovInfo bill records, Congressional Research Service summaries, Voteview roll calls and lobbying reports.')}`;
  return {
    noindex: !r.indexable, title: title(t), desc, path: P('bill', key, name), route: 'bill:' + key, ogType: 'article',
    crumbs: [['Bills', L.abs('/bills')], [label, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'Legislation', name, alternateName: label, legislationIdentifier: `${label} (${ord(c)} Congress)`,
      legislationJurisdiction: 'US', legislationType: ty.includes('res') ? 'Joint resolution' : 'Bill', legislationDate: intro || undefined,
      legislationLegalForce: law ? 'InForce' : undefined, abstract: sum ? firstSentences(sum, 500) : undefined, url: L.abs(P('bill', key, name)),
      legislationPassedBy: { '@type': 'GovernmentOrganization', name: 'United States Congress' },
      author: spId && n[spId] ? { '@type': 'Person', name: n[spId].name, url: L.abs(P(n[spId].cur ? 'member' : 'past-member', spId, n[spId].name)) } : undefined }],
    body,
  };
}

/* ---------------- roll call vote (every vote since 1789, member by member) ---------------- */
// one roll call from a Congress's vote record: the vote, its neighbors, the member list and each member's vote on it
// (vote_slice returns ~20 KB instead of the whole Congress, which is 200-700 KB)
const voteSlice = (cid, roll) => q(`rpc/vote_slice?cid=${encodeURIComponent(cid)}&roll=${roll}`);
// old vote records are often ALL CAPS: show them in sentence case, keeping bill numbers and acronyms
const ACRO = new Set('USA US TVA FHA NATO UN GI VA RFC OPA NLRB AEC FBI CIA NASA HUD EPA IRS SEC FCC ICC FTC AFL CIO WPA NRA REA SBA OEO HEW DC NY USSR UK OAS SEATO NSF FAA AMTRAK OMB GAO HMO ERA ABM SALT MX AIDS NAFTA GATT WTO IMF'.split(' '));
const unshout = t => { t = String(t || ''); if (/[a-z]/.test(t) || !/[A-Z]{4}/.test(t)) return t;
  const keep = new Set((t.match(/\b[A-Z]{2,6}\b/g) || []).filter(w => ACRO.has(w) || !/[AEIOUY]/.test(w)));
  let out = t.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (m, p, c) => p + c.toUpperCase());
  out = out.replace(/\b[a-z]{2,6}\b/gi, w => keep.has(w.toUpperCase()) ? w.toUpperCase() : w);
  out = out.replace(/\b(h\.?\s?r|s|h\.?\s?j\.?\s?res|s\.?\s?j\.?\s?res|h\.?\s?res|s\.?\s?res|h\.?\s?con\.?\s?res|s\.?\s?con\.?\s?res)\.?\s?(\d+)/gi, m => m.toUpperCase());
  return out.replace(/\b(ii|iii|iv|vi|vii|viii|ix)\b/gi, m => m.toUpperCase()).replace(/\bu\.\s?s\./gi, 'U.S.')
    .replace(/\b(united states|congress|senate|house of representatives|president)\b/gi, w => w.replace(/\b[a-z]/g, c => c.toUpperCase())); };
const VW = { Y: 'Yes', N: 'No', P: 'Present', '.': 'Did not vote' };
async function vote(key) {
  let m = String(key).match(/^([HS])(\d+)$/); if (m) key = `119-${m[1]}-${m[2]}`; // short IDs from the current Congress
  m = String(key).match(/^(\d{1,3})-([HS])-(\d+)$/); if (!m) return null;
  const c = +m[1], ch = m[2], roll = +m[3];
  const d = await voteSlice(`${c}-${ch}`, roll); if (!d || !d.rc || !d.rc[1]) return null;
  const vAt = j => (d.v || [])[j] || '';
  const [, dt, code, qn, res, y, n, descr] = d.rc[1];
  const chamber = ch === 'S' ? 'Senate' : 'House', who = ch === 'S' ? 'senator' : 'representative';
  const bm = String(code || '').match(/^(HR|S|HJRES|SJRES)(\d+)$/i);
  const [{ by }, bill, canon] = await Promise.all([MEMBERS(), bm && c >= 80 ? one(`bills?key=eq.${c}-${bm[1].toLowerCase()}-${+bm[2]}&select=key,title`) : null, names((d.m || []).map(mm => mm[0]))]);
  const casts = { Y: [], N: [], P: [], '.': [] }, parties = {};
  (d.m || []).forEach((mm, j) => {
    const v = vAt(j); if (!v || !casts[v]) return;
    casts[v].push(mm);
    const pp = parties[mm[2]] = parties[mm[2]] || { Y: 0, N: 0, P: 0, '.': 0 }; pp[v]++;
  });
  const what = unshout(descr || qn || 'Roll call vote');
  // how each party voted as a bloc, and who broke from their own party's majority
  const side = {}; Object.entries(parties).forEach(([p, v]) => { if (['D', 'R', 'I'].includes(p) && v.Y + v.N >= 5) side[p] = v.Y >= v.N ? 'Y' : 'N'; });
  const crossed = [];
  (d.m || []).forEach((mm, j) => { const v = vAt(j); if ((v === 'Y' || v === 'N') && side[mm[2]] && v !== side[mm[2]]) crossed.push([mm, v]); });
  const cohesion = p => { const v = parties[p]; return v && v.Y + v.N ? Math.max(v.Y, v.N) / (v.Y + v.N) : null; };
  let kind = '';
  if (side.D && side.R) {
    if (side.D !== side.R && cohesion('D') >= 0.9 && cohesion('R') >= 0.9) kind = 'a party-line vote: most Democrats and most Republicans voted on opposite sides';
    else if (side.D === side.R) kind = `a bipartisan vote: majorities of both parties voted ${side.D === 'Y' ? 'yes' : 'no'}`;
    else kind = 'a split vote: the parties took opposite sides, with some members crossing over';
  }
  const ctx = await L.context(c, dt);
  const split = Object.entries(parties).filter(([, v]) => v.Y + v.N).sort((x, z) => (z[1].Y + z[1].N) - (x[1].Y + x[1].N)).map(([p, v]) => `${PN[p] ? PN[p] + 's' : 'Others'} ${v.Y}–${v.N}`).join(', ');
  const lead0 = `On ${date(dt)}, the ${chamber} voted ${y}–${n}${qn ? ` on “${unshout(qn)}”` : ''}${code ? ` (${code.replace(/^([A-Z]+)(\d+)$/, '$1 $2')})` : ''}. Result: ${res || (y > n ? 'passed' : 'failed')}.${split ? ` By party: ${split}.` : ''}`;
  const lead = lead0 + (kind ? ` It was ${kind}.` : '') + (crossed.length ? ` ${num(crossed.length)} member${crossed.length === 1 ? '' : 's'} voted against their own party.` : '');
  const ml = mm => { const x = canon[mm[0]]; const href = x ? P(x.cur ? 'member' : 'past-member', mm[0], x.name) : P(by[mm[0]] ? 'member' : 'past-member', mm[0], mm[1]); return `${a(href, mm[1])} <small>${esc(mm[2] || '')}-${esc(mm[3] || '')}</small>`; };
  const prev = d.rc[0], next = d.rc[2];
  const body = `<p class="sr-sub">${chamber} roll call ${roll} · ${ord(c)} Congress · ${esc(date(dt))}</p><h1>${esc(clamp(what, 180))}</h1>
<p class="sr-lead">${esc(lead)}</p>${ctx ? `<p>${esc(ctx)}</p>` : ''}
${facts([['Result', res || null], ['Yes', num(y)], ['No', num(n)], ['Did not vote', casts['.'].length ? num(casts['.'].length) : null], ['Date', date(dt)]])}
${sec('By party', rows(Object.entries(parties).filter(([, v]) => v.Y + v.N + v.P).map(([p, v]) => [esc(PN[p] ? PN[p] + 's' : 'Others'), `${v.Y} yes · ${v.N} no${v['.'] ? ` · ${v['.']} didn’t vote` : ''}`])))}
${sec('Who broke with their party', crossed.length ? cols(crossed.slice(0, 80).map(([mm, v]) => `${ml(mm)} <small>voted ${v === 'Y' ? 'yes' : 'no'}</small>`)) + (crossed.length > 80 ? `<p>And ${num(crossed.length - 80)} more.</p>` : '') : (side.D && side.R ? `<p>Every member who voted sided with their party's majority.</p>` : ''))}
${sec('The bill', bill ? `<p>${a(P('bill', bill.key, bill.title), `${billLabel(bill.key)}: ${bill.title}`)}</p>` : '')}
${sec(`How each ${who} voted: Yes`, cols(casts.Y.map(ml)))}${sec(`How each ${who} voted: No`, cols(casts.N.map(ml)))}
${sec('Voted present', cols(casts.P.map(ml)))}${sec('Did not vote', cols(casts['.'].map(ml)))}
${sec('Other votes', cols([prev ? a(P('vote', `${c}-${ch}-${prev[0]}`, prev[7] || prev[3]), `Previous: ${clamp(prev[7] || prev[3], 80)}`) : '', next ? a(P('vote', `${c}-${ch}-${next[0]}`, next[7] || next[3]), `Next: ${clamp(next[7] || next[3], 80)}`) : '', a('/votes', 'All votes in Congress')].filter(Boolean)))}
${note('From Voteview roll call records.')}`;
  return { noindex: c < 93 && String(descr || qn || '').length < 25, title: title(`${clamp(what, 46)}: ${chamber} Vote, ${date(dt)}`), desc: clamp(lead + ` See how every ${who} voted.`, 158), path: P('vote', key, what), route: 'vote:' + key, ogType: 'article',
    crumbs: [['Votes', L.abs('/votes')], [`${chamber} vote ${roll} (${c}th Congress)`.replace(/(\d+)th Congress/, (x, k) => ord(+k) + ' Congress'), null]],
    // no Event markup: a roll call is not an event people attend, and Google's event results are only for those
    ld: [],
    body };
}

/* ---------------- PAC ---------------- */
async function pac(id) {
  const r = await one(`pacs?id=eq.${encodeURIComponent(id)}&select=id,name,category,total,cycle_total,indexable,light,detail`);
  if (!r) return null;
  const p = { ...(r.light || {}), ...(r.detail || {}) };
  const nm = p.fn || r.name || p.n;
  const cur = p.cur || [], top = p.top || [];
  const [n, co] = await Promise.all([names([...cur.map(x => x[0]), ...top.map(x => x[0])].slice(0, 300)), one(`companies?data->>pac=eq.${encodeURIComponent(id)}&select=id,name`).catch(() => null)]);
  const sp = p.sp || {}, spT = Object.values(sp).reduce((s, v) => s + v, 0) || 1;
  const split = Object.entries(sp).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${pct(v / spT)} to ${PN[k] || k}s`).join(', ');
  const yrs = p.yrs || [];
  const lead = `${nm}${p.cat ? `, a ${String(p.cat).replace(/s$/, '').replace(/PAC$/, 'PAC').toLowerCase()}` : ''}, ${p.curT ? `gave ${money(p.curT)} to ${num(p.curN)} current members of Congress in 2025–26` : 'has made no contributions to current members in 2025–26'}${p.tot ? `, and ${money(p.tot)} to candidates since ${yrs[0] || 'records began'}` : ''}.${split ? ` ${split}.` : ''}`;
  const t = `${nm}: Who This PAC Gives To in Congress`;
  const body = `<h1>${esc(nm)}</h1><p class="sr-sub">Political action committee${p.cat ? ' · ' + esc(p.cat) : ''}${p.loc ? ' · ' + esc(p.loc) : ''}</p>
<p class="sr-lead">${esc(lead)}</p>
${facts([['Given in 2025–26', p.curT ? money(p.curT) : null], ['Members funded', p.curN ? num(p.curN) : null], ['Given since ' + (yrs[0] || ''), p.tot ? money(p.tot) : null], ...Object.entries(sp).map(([k, v]) => [`To ${PN[k] || k}s`, money(v)])])}
${sec('Members it funds now (2025–26)', cur.length ? rows(cur.slice(0, 60).map(x => [personLink(n, x[0]), money(x[1])])) : '')}
${sec('Biggest recipients over time', top.length ? rows(top.slice(0, 30).map(x => [personLink(n, x[0]), `${money(x[1])}${x[2] ? ` · ${x[2]}${x[3] && x[3] !== x[2] ? '–' + x[3] : ''}` : ''}`])) : '')}
${sec('Connected company', co ? `<p>${a(P('company', co.id, co.name), co.name)}</p>` : '')}
${sec('More', cols([a(`https://www.fec.gov/data/committee/${id}/`, 'FEC filings'), a('/pacs', 'All PACs')]))}
${note('From FEC itemized contribution records.')}`;
  return { noindex: !r.indexable, title: title(t), desc: clamp(lead, 158), path: P('pac', id, nm), route: 'pac:' + id, crumbs: [['PACs', L.abs('/pacs')], [nm, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: nm, url: L.abs(P('pac', id, nm)), identifier: id, description: lead, address: p.loc || undefined }], body };
}

/* ---------------- lobbying client ---------------- */
async function lobbying(id) {
  const r = await one(`lobby_clients?id=eq.${encodeURIComponent(id)}&select=id,name,spend,indexable,light,detail`);
  if (!r) return null;
  const d = { ...(r.light || {}), ...(r.detail || {}) };
  const meta = await META(['pages_issue', 'lobby']);
  const iss = meta.pages_issue || {}, periods = (meta.lobby || {}).periods || '';
  const bks = (d.bills || []).slice(0, 25).map(x => x[0]);
  const [bills, n, co] = await Promise.all([bks.length ? q(`bills?select=key,title&key=${inList(bks)}`) : [], names((d.ex || []).map(x => x[0])), one(`companies?data->>lob=eq.${encodeURIComponent(id)}&select=id,name`).catch(() => null)]);
  const bt = Object.fromEntries(bills.map(b => [b.key, b.title]));
  const issues = (d.iss || []).map(x => iss[x[0]] || x[0]);
  const lead = `${r.name} spent ${money(r.spend)} lobbying the federal government${periods ? ` (${periods})` : ''}${issues.length ? `, mostly on ${issues.slice(0, 3).join(', ').toLowerCase()}` : ''}.${d.nlob ? ` It used ${num(d.nlob)} lobbyists` : ''}${(d.ex || []).length ? `, including people who worked for ${num(new Set(d.ex.map(x => x[0])).size)} members of Congress` : ''}${d.nlob ? '.' : ''}`;
  const t = `${r.name}: Lobbying Spending, Issues & Bills`;
  const body = `<h1>${esc(r.name)}</h1><p class="sr-sub">Lobbying group${periods ? ' · ' + esc(periods) : ''}</p>
<p class="sr-lead">${esc(lead)}</p>
${facts([['Spent on lobbying', money(r.spend)], ['Lobbyists', d.nlob ? num(d.nlob) : null], ['Bills lobbied', (d.bills || []).length ? num(d.bills.length) : null], ['Issues', issues.length ? num(issues.length) : null]])}
${sec('Spending by quarter', (d.q || []).length ? rows(d.q.map(x => [esc(x[0]), money(x[1])])) : '')}
${sec('Issues lobbied', issues.length ? cols(issues.map(esc)) : '')}
${sec('Bills lobbied on', bks.length ? rows((d.bills || []).slice(0, 25).map(x => [bt[x[0]] ? a(P('bill', x[0], bt[x[0]]), `${billLabel(x[0])}: ${clamp(bt[x[0]], 90)}`) : esc(billLabel(x[0])), `${x[1]} report${x[1] === 1 ? '' : 's'}`])) : '')}
${sec('Lobbying firms hired', (d.firms || []).length ? rows(d.firms.slice(0, 20).map(f => [f[4] ? a(P('lobbying-firm', f[4], f[0]), f[0]) : esc(f[0]), money(f[1])])) : '')}
${sec('Lobbyists who worked in Congress', (d.ex || []).length ? rows(d.ex.slice(0, 20).map(x => [`${esc(x[1])}<br><small>${esc(clamp(String(x[2] || '').split(' // ')[0], 120))}</small>`, personLink(n, x[0])])) : '')}
${sec('Agencies contacted', (d.ents || []).length ? cols(d.ents.slice(0, 15).map(x => `${esc(x[0])} · ${x[1]}`)) : '')}
${sec('Related', cols([co ? a(P('company', co.id, co.name), `${co.name}: stock trades, contracts and PAC`) : '', a('/lobbying', 'All lobbying groups')].filter(Boolean)))}
${sec('Filings', (d.fil || []).length ? rows(d.fil.slice(0, 8).map(f => [a(f[1], `${f[0]} report`), money(f[2])])) : '')}
${note('From Lobbying Disclosure Act reports filed with the Senate and House.')}`;
  return { noindex: !r.indexable, title: title(t), desc: clamp(lead, 158), path: P('lobbying', id, r.name), route: 'lob:' + id, crumbs: [['Lobbying', L.abs('/lobbying')], [r.name, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: r.name, url: L.abs(P('lobbying', id, r.name)), description: lead }], body };
}

/* ---------------- lobbying firm ---------------- */
async function lobbyingFirm(id) {
  const r = await one(`lobby_firms?id=eq.${encodeURIComponent(id)}&select=id,name,income,indexable,data`);
  if (!r) return null;
  const d = r.data || {}, cl = d.cl || [];
  const meta = await META(['lobby']); const periods = (meta.lobby || {}).periods || '';
  const lead = `${r.name} earned ${money(r.income)} lobbying for ${num(cl.length)} clients${periods ? ` (${periods})` : ''}${cl.length ? `. Biggest clients: ${cl.slice(0, 3).map(c => c[1]).join(', ')}` : ''}.`;
  const t = `${r.name}: Lobbying Firm Clients & Income`;
  const body = `<h1>${esc(r.name)}</h1><p class="sr-sub">Lobbying firm${periods ? ' · ' + esc(periods) : ''}</p><p class="sr-lead">${esc(lead)}</p>
${facts([['Lobbying income', money(r.income)], ['Clients', num(cl.length)]])}
${sec('Clients', rows(cl.slice(0, 80).map(c => [c[0] ? a(P('lobbying', c[0], c[1]), c[1]) : esc(c[1]), money(c[2])])))}
${sec('More', cols([a('/lobbying-firms', 'All lobbying firms'), a('/lobbying', 'All lobbying groups')]))}
${note('From Lobbying Disclosure Act reports.')}`;
  return { noindex: !r.indexable, title: title(t), desc: clamp(lead, 158), path: P('lobbying-firm', id, r.name), route: 'firm:' + id, crumbs: [['Lobbying firms', L.abs('/lobbying-firms')], [r.name, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: r.name, url: L.abs(P('lobbying-firm', id, r.name)), description: lead }], body };
}

/* ---------------- company ---------------- */
async function company(id) {
  const r = await one(`companies?id=eq.${encodeURIComponent(id)}&select=id,name,tickers,indexable,data`);
  if (!r) return null;
  const d = r.data || {}, tr = d.tr || [], gov = d.gov || {};
  const [n, lobc, pacr] = await Promise.all([names(tr.map(x => x[0])), d.lob ? one(`lobby_clients?id=eq.${encodeURIComponent(d.lob)}&select=id,name,spend`) : null, d.pac ? one(`pacs?id=eq.${encodeURIComponent(d.pac)}&select=id,name,light,detail`) : null]);
  const pacNm = pacr ? ((p) => { const x = { ...(p.light || {}), ...(p.detail || {}) }; return x.fn || p.name || x.n; })(pacr) : '';
  const trades = tr.reduce((s, x) => s + (x[1] || 0), 0);
  const tk = (r.tickers || []).join(', ');
  const lead = `${r.name}${tk ? ` (${tk})` : ''}${d.ind ? `, ${d.ind.toLowerCase()} company,` : ''} ${tr.length ? `was traded ${num(trades)} times by ${num(tr.length)} members of Congress since 2025` : 'has no reported trades by members of Congress since 2025'}.${gov.amt ? ` It received ${money(gov.amt)} in federal contracts.` : ''}${lobc ? ` Spent ${money(lobc.spend)} on lobbying.` : ''}${d.pacT ? ` Its PAC gave ${money(d.pacT)} to members.` : ''}`;
  const t = `${r.name}${tk ? ` (${tk})` : ''}: Congress Stock Trades & Lobbying`;
  const body = `<h1>${esc(r.name)}</h1><p class="sr-sub">${esc([d.ind, tk].filter(Boolean).join(' · '))}</p><p class="sr-lead">${esc(lead)}</p>
${facts([['Members trading it', num(tr.length)], ['Trades since 2025', num(trades)], ['Federal contracts', gov.amt ? money(gov.amt) : null], ['Lobbying spend', lobc ? money(lobc.spend) : null], ['PAC giving to members', d.pacT ? money(d.pacT) : null], ['Employees', d.emp && d.emp[0] ? num(d.emp[0]) : null]])}
${sec('Members of Congress who traded it', tr.length ? rows(tr.slice(0, 50).map(x => [personLink(n, x[0]) + (x[5] ? ' <small>· on a committee that oversees it</small>' : ''), `${num(x[1])} trade${x[1] === 1 ? '' : 's'} · last ${esc(date(x[4]))}`])) : '')}
${sec('Federal contracts by agency', (gov.ag || []).length ? rows(gov.ag.slice(0, 8).map(x => [esc(x[0]), money(x[1])])) : '')}
${sec('Lobbying and PAC', cols([lobc ? a(P('lobbying', lobc.id, lobc.name), `${lobc.name} lobbying: ${money(lobc.spend)}`) : '', pacr ? a(P('pac', pacr.id, pacNm), pacNm) : ''].filter(Boolean)))}
${sec('Former congressional staff lobbying for it', (d.rev || []).length ? rows(d.rev.slice(0, 10).map(x => [esc(x[0]), esc(clamp(x[1], 110))])) : '')}
${sec('More', cols([a('/companies', 'All companies'), a(`${SITE}/receipts`, 'Biggest stock traders in Congress')]))}
${note('From House and Senate stock trade disclosures, USAspending.gov, lobbying reports and FEC records.')}`;
  return { noindex: !r.indexable, title: title(t), desc: clamp(lead, 158), path: P('company', id, r.name), route: 'co:' + id, crumbs: [['Companies', L.abs('/companies')], [r.name, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'Corporation', name: r.name, tickerSymbol: tk || undefined, url: L.abs(P('company', id, r.name)), description: lead }], body };
}

/* ---------------- committee ---------------- */
async function committee(id) {
  const { by } = await COMMITTEES(); const r = by[id];
  if (!r) return null;
  const d = r.data || {}, mem = d.mem || [];
  const n = await names(mem.map(x => x[0]));
  const maj = mem.filter(x => x[2] === 'majority'), min = mem.filter(x => x[2] !== 'majority');
  const chair = mem.find(x => /^Chair/.test(x[1])), rank = mem.find(x => /Ranking/.test(x[1]));
  const lead = `The ${r.name} has ${num(mem.length)} members${chair && n[chair[0]] ? `, chaired by ${n[chair[0]].name}` : ''}${rank && n[rank[0]] ? ` with ${n[rank[0]].name} as ranking member` : ''}. ${firstSentences(d.jur || '', 220)}`;
  const t = `${r.name}: Members & What It Oversees`;
  const list = arr => rows(arr.map(x => [personLink(n, x[0]), esc(x[1] || '')]));
  const body = `<h1>${esc(r.name)}</h1><p class="sr-sub">${d.ch === 'senate' ? 'Senate' : d.ch === 'joint' ? 'Joint' : 'House'} committee · ${num(mem.length)} members</p><p class="sr-lead">${esc(lead)}</p>
${sec('What it oversees', d.jur ? `<p>${esc(d.jur)}</p>` : '')}
${sec('Majority members', list(maj))}${sec('Minority members', list(min))}
${sec('More', cols([a('/committees', 'All committees')]))}
${note('From the congress-legislators project and official House and Senate committee rosters.')}`;
  return { title: title(t), desc: clamp(lead, 158), path: P('committee', id, r.name), route: 'com:' + id, crumbs: [['Committees', L.abs('/committees')], [r.name, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'GovernmentOrganization', name: r.name, url: L.abs(P('committee', id, r.name)), description: d.jur || undefined,
      member: mem.slice(0, 80).filter(x => n[x[0]]).map(x => ({ '@type': 'Person', name: n[x[0]].name })) }], body };
}

/* ---------------- caucus ---------------- */
async function caucus(id) {
  const all = await CAUCUSES(); const r = all.find(c => c.id === id);
  if (!r) return null;
  const d = r.data || {}, ids = d.members || [];
  const n = await names(ids);
  const lead = `The ${r.name} has ${num(ids.length)} members in Congress.${d.cohesion != null ? ` Its members voted together ${pct(d.cohesion)} of the time` : ''}${d.splits ? `, and split on ${num(d.splits)} votes` : ''}${d.cohesion != null ? '.' : ''}`;
  const body = `<h1>${esc(r.name)}</h1><p class="sr-sub">Caucus · ${num(ids.length)} members</p><p class="sr-lead">${esc(lead)}</p>
${facts([['Members', num(ids.length)], ['Vote together', pct(d.cohesion)], ['Split votes', d.splits != null ? num(d.splits) : null]])}
${sec('Members', cols(ids.map(i => personLink(n, i)).sort()))}
${sec('More', cols([a('/caucuses', 'All caucuses')]))}${note('From caucus member lists and Voteview roll calls.')}`;
  return { title: title(`${r.name}: Members & How They Vote`), desc: clamp(lead, 158), path: P('caucus', id, r.name), route: 'caucus:' + id,
    crumbs: [['Caucuses', L.abs('/caucuses')], [r.name, null]], ld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: r.name, url: L.abs(P('caucus', id, r.name)), description: lead }], body };
}

/* ---------------- 2026 race ---------------- */
function raceName(r) {
  const st = ST[r.st] || r.st;
  return r.o === 'S' ? `${st} Senate race${r.sp ? ' (special)' : ''}` : `${distName(r.st, r.d)} House race${r.sp ? ' (special)' : ''}`;
}
async function race(id) {
  const r = await one(`races?id=eq.${encodeURIComponent(id)}&select=id,data`);
  if (!r) return null;
  const d = r.data || {}, cands = d.c || [];
  const n = await names(cands.map(c => c.bg).filter(Boolean));
  const groups = d.out || [];
  const name = raceName(d);
  const money2 = cands.filter(c => c.r).map(c => `${c.n} (${c.p}) ${money(c.r)}`).slice(0, 3).join(', ');
  const rs = d.res, PADJ = { D: 'Democratic', R: 'Republican' };
  const won = rs ? `${rs.w} (${rs.p}) won${rs.pc != null ? ` with ${rs.pc}%` : ''}${rs.m != null ? `, ${rs.m} points ahead` : ''}${rs.flip ? `, a ${PADJ[rs.p]} gain` : ''}. ` : '';
  const lead = `${won}The 2026 ${name}${d.pvi ? ` (partisan lean ${d.pvi})` : ''}: ${cands.length ? cands.slice(0, 4).map(c => `${c.n} (${c.p})`).join(', ') : 'candidates not yet set'}.${money2 ? ` Raised so far: ${money2}.` : ''}${d.ot ? ` Outside groups have spent ${money(d.ot)}.` : ''}`;
  const t = `2026 ${name.replace(' race', ' Race')}: ${rs ? 'Results' : 'Candidates'} & Money`;
  const body = `<h1>2026 ${esc(name)}</h1><p class="sr-sub">${esc(d.status || '')}${d.pvi ? ' · Lean ' + esc(d.pvi) : ''} · Election Nov 3, 2026</p><p class="sr-lead">${esc(lead)}</p>
${facts([['Winner', rs ? `${rs.w} (${rs.p})${rs.pc != null ? ' · ' + rs.pc + '%' : ''}` : null], ['Margin', rs && rs.m != null ? rs.m + ' points' : null], ['Raised by candidates', d.rt ? money(d.rt) : null], ['Outside spending', d.ot ? money(d.ot) : null], ['Partisan lean', d.pvi || null]])}
${sec('Candidates', rows(cands.map(c => [`${c.bg && n[c.bg] ? a(P(n[c.bg].cur ? 'member' : 'past-member', c.bg, n[c.bg].name), c.n) : esc(c.n)} · ${esc(c.pl || PN[c.p] || c.p || '')}${c.inc ? ' · Incumbent' : ''}${c.win ? ' · Won' : ''}${c.pc != null ? ` · ${c.pc}%` : ''}`, c.r != null ? `Raised ${money(c.r)}${c.cash != null ? ` · ${money(c.cash)} cash` : ''}` : ''])))}
${sec('Outside groups spending', groups.length ? rows(groups.slice(0, 20).map(g => [`${a(P('outside-group', g[1], g[0]), g[0])} <small>${g[2] === 'S' ? 'supporting' : 'opposing'} ${esc(g[3])}</small>`, money(g[4])])) : '')}
${sec('More', cols([a(P('state', d.st, ST[d.st]), `${ST[d.st] || d.st} in Congress`), a('/elections', 'All 2026 races')]))}
${note('Money from FEC candidate summaries and independent expenditure reports. Results as listed on Wikipedia from state election offices.')}`;
  return { title: title(t), desc: clamp(lead, 158), path: P('race', id, '2026 ' + name), route: 'race:' + id, crumbs: [['2026 elections', L.abs('/elections')], [name, null]],
    ld: [], body }; // no Event markup: an election race is not an event people attend
}

/* ---------------- outside spending group ---------------- */
async function outsideGroup(id) {
  const r = await one(`outside_groups?id=eq.${encodeURIComponent(id)}&select=id,name,total,indexable,data`);
  if (!r) return null;
  const d = r.data || {}, rs = d.rows || [];
  const lead = `${r.name} has spent ${money(r.total)} on 2026 congressional races: ${money(d.for || 0)} supporting candidates and ${money(d.vs || 0)} opposing them.${rs.length ? ` Biggest target: ${rs[0][1]} (${money(rs[0][4])}).` : ''}`;
  const raceLabel = rid => { const m = String(rid).match(/^([SH])-([A-Z]{2})(?:-(\d+|SP))?(?:-SP)?$/); if (!m) return rid; return m[1] === 'S' ? `${ST[m[2]] || m[2]} Senate` : `${m[2]}-${m[3]}`; };
  const body = `<h1>${esc(r.name)}</h1><p class="sr-sub">Outside spending group · FEC ID ${esc(id)}</p><p class="sr-lead">${esc(lead)}</p>
${facts([['Total spent', money(r.total)], ['Supporting', money(d.for || 0)], ['Opposing', money(d.vs || 0)]])}
${sec('Where the money went', rows(rs.slice(0, 60).map(x => [`${esc(x[1])} <small>${x[3] === 'S' ? 'supporting' : 'opposing'}${x[2] ? ' · ' + a(racePath(x[2]), raceLabel(x[2])) : ''}</small>`, money(x[4])])))}
${sec('More', cols([a(`https://www.fec.gov/data/committee/${id}/`, 'FEC filings'), a('/outside-groups', 'All outside spending groups'), a('/elections', '2026 races')]))}
${note('From FEC independent expenditure reports.')}`;
  return { noindex: !r.indexable, title: title(`${r.name}: 2026 Election Spending`), desc: clamp(lead, 158), path: P('outside-group', id, r.name), route: 'og:' + id,
    crumbs: [['Outside spending', L.abs('/outside-groups')], [r.name, null]], ld: [{ '@context': 'https://schema.org', '@type': 'Organization', name: r.name, identifier: id, url: L.abs(P('outside-group', id, r.name)), description: lead }], body };
}

/* ---------------- House ethics statement ---------------- */
async function ethics(id) {
  const r = await one(`ethics_matters?id=eq.${encodeURIComponent(id)}&select=id,title,indexable,data`);
  if (!r) return null;
  const d = r.data || {}, who = d.who || [];
  const n = await names(who);
  const lead = `${d.t || r.title}. Issued by the House Committee on Ethics on ${date(d.d)}${d.st ? ` (${d.st.toLowerCase()})` : ''}${who.length ? `, involving ${who.map(w => n[w] ? n[w].name : w).join(', ')}` : ''}.`;
  const body = `<p class="sr-sub">House Committee on Ethics · ${esc(date(d.d))}</p><h1>${esc(d.t || r.title)}</h1><p class="sr-lead">${esc(lead)}</p>
${sec('Members involved', who.length ? cols(who.map(w => personLink(n, w))) : '')}
${sec('Statement', d.body && d.body.length > 40 ? `<p>${esc(firstSentences(d.body, 1200))}</p>` : '')}
${sec('Documents', rows([d.url ? [a(d.url, 'Statement on ethics.house.gov'), ''] : null, ...(d.pdfs || []).slice(0, 8).map((u, i) => [a(u, `Document ${i + 1} (PDF)`), ''])].filter(Boolean)))}
${sec('More', cols([a('/ethics', 'All House ethics statements')]))}${note('From the House Committee on Ethics.')}`;
  return { noindex: !r.indexable, title: title(clamp(d.t || r.title, 70)), desc: clamp(lead, 158), path: P('ethics', id, d.t || r.title), route: 'eth:' + id, ogType: 'article',
    crumbs: [['Ethics statements', L.abs('/ethics')], [clamp(d.t || r.title, 60), null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: clamp(d.t || r.title, 110), datePublished: d.d, publisher: { '@type': 'Organization', name: 'House Committee on Ethics' }, url: L.abs(P('ethics', id, d.t || r.title)) }], body };
}

/* ---------------- state ---------------- */
async function state(code) {
  code = String(code || '').toUpperCase(); if (!ST[code]) return null;
  const { rows: mem } = await MEMBERS();
  const ms = mem.filter(m => m.state === code);
  const races = await q(`races?select=id,data->c,data->o,data->d,data->sp,data->st&state=eq.${code}&order=id`);
  const sen = ms.filter(m => m.chamber === 'Senate'), hou = ms.filter(m => m.chamber === 'House').sort((x, y) => (x.district || 0) - (y.district || 0));
  const raised = ms.reduce((s, m) => s + (+m.rec || 0), 0), trades = ms.reduce((s, m) => s + (+m.tradeN || 0), 0);
  const nm = ST[code];
  const lead = `${nm} has ${num(sen.length)} senator${sen.length === 1 ? '' : 's'} and ${num(hou.length)} House member${hou.length === 1 ? '' : 's'}${sen.length ? `: Senators ${sen.map(m => m.name).join(' and ')}` : ''}. Together they have raised ${money(raised)} for 2026 and reported ${num(trades)} stock trades since 2025.`;
  const ml = m => `${a(P('member', m.id, m.name), m.name)} (${m.party})`;
  const body = `<h1>${esc(nm)} in Congress</h1><p class="sr-sub">Senators, representatives and 2026 races</p><p class="sr-lead">${esc(lead)}</p>
${facts([['Senators', num(sen.length)], ['House members', num(hou.length)], ['Raised for 2026', money(raised)], ['Stock trades since 2025', num(trades)]])}
${sec('Senators', rows(sen.map(m => [ml(m), m.rec ? `Raised ${money(+m.rec)}` : ''])))}
${sec('House members', rows(hou.map(m => [`${a(P('district', `${code}-${+m.district || 0}`, distName(code, m.district)), +m.district ? `District ${m.district}` : 'At large')}: ${ml(m)}`, m.rec ? `Raised ${money(+m.rec)}` : ''])))}
${sec('2026 races', races.length ? cols(races.map(r => a(P('race', r.id, '2026 ' + raceName({ st: code, o: r.o, d: r.d, sp: r.sp })), raceName({ st: code, o: r.o, d: r.d, sp: r.sp })))) : '')}
${sec('More', cols([a('/states', 'All states'), a('/past-members', 'Past members of Congress')]))}`;
  return { title: title(`${nm}'s Members of Congress: Money, Trades & Votes`), desc: clamp(lead, 158), path: P('state', code, nm), route: 'state:' + code,
    crumbs: [['States', L.abs('/states')], [nm, null]], ld: [{ '@context': 'https://schema.org', '@type': 'AdministrativeArea', name: nm, url: L.abs(P('state', code, nm)) }], body };
}

/* ---------------- congressional district ---------------- */
async function district(key) {
  const m0 = String(key || '').toUpperCase().match(/^([A-Z]{2})-(\d{1,2})$/); if (!m0 || !ST[m0[1]]) return null;
  const st = m0[1], dn = +m0[2];
  const { rows: mem } = await MEMBERS();
  const rep = mem.find(m => m.chamber === 'House' && m.state === st && (+m.district || 0) === dn);
  if (!rep) return null;
  const rid = `H-${st}-${String(dn).padStart(2, '0')}`;
  const races = await q(`races?select=id,data&id=in.(${rid},${rid}-SP)`);
  const name = distName(st, dn), code = `${st}-${dn ? String(dn).padStart(2, '0') : 'AL'}`;
  const r = races[0] && races[0].data;
  // the representative's record, the state's senators, and the ZIP codes the district covers
  const [lr, zips] = await Promise.all([one(`members?id=eq.${rep.id}&select=lite`), q(`zip_districts?state=eq.${st}&districts=cs.%7B${dn}%7D&select=zip&order=zip&limit=2000`).catch(e => { console.warn('zips', e.message); return []; })]);
  const x = (lr && lr.lite) || {}, mo = x.money || {};
  const house = mem.filter(m => m.chamber === 'House' && m.present != null).map(m => 1 - +m.present).sort((p, q2) => p - q2);
  const medMiss = house.length ? house[house.length >> 1] : null, miss = x.present != null ? 1 - x.present : null;
  const sens = mem.filter(m => m.chamber === 'Senate' && m.state === st);
  const who = `Rep. ${rep.name}`;
  const lead = `${name} (${code}) is represented by ${rep.name} (${PN[rep.party] || rep.party})${x.since ? `, in Congress since ${x.since}` : ''}.` +
    `${mo.rec ? ` ${rep.last || rep.name} has raised ${money(+mo.rec)} for 2026` : ''}${miss != null ? `${mo.rec ? ' and' : ''} has missed ${pct(miss, 1)} of House votes this Congress` : ''}${mo.rec || miss != null ? '.' : ''}` +
    `${r && (r.c || []).length ? ` 2026 candidates: ${r.c.slice(0, 4).map(c => `${c.n} (${c.p})`).join(', ')}.` : ''}`;
  const comms = (x.committees || []).map(c => Array.isArray(c) ? c[0] : c).filter(Boolean);
  const inds = (x.industries || []).filter(i => !/^(Not employed|Retired|Other|Other business|Other or not listed)$/.test(i[0])).map(i => [i[0], (i[1] || 0) + (i[2] || 0)]).sort((p, q2) => q2[1] - p[1]).slice(0, 6);
  const zipList = zips.map(z => z.zip);
  const faq = [[`Who represents ${name}?`, `${who} (${PN[rep.party] || rep.party}) represents ${code} in the U.S. House${x.since ? ` and has served in Congress since ${x.since}` : ''}.`],
    sens.length ? [`Who are ${ST[st]}'s senators?`, `${ST[st]}'s U.S. senators are ${sens.map(m => `${m.name} (${PN[m.party] || m.party})`).join(' and ')}.`] : null,
    zipList.length ? [`Which ZIP codes are in ${code}?`, `${num(zipList.length)} ZIP codes fall at least partly in ${code}, including ${zipList.slice(0, 12).join(', ')}. Some ZIP codes are split between districts.`] : null,
    x.tradeN != null ? [`Does ${rep.name} trade stocks?`, x.tradeN ? `${rep.name} reported ${num(x.tradeN)} trades since January 2025${x.commTrades ? `, ${num(x.commTrades)} of them in industries their committees oversee` : ''}. Trading is legal; members must report trades within 45 days.` : `${rep.name} has not reported any individual stock trades since January 2025.`] : null,
  ].filter(Boolean);
  const body = `<h1>${esc(name)}</h1><p class="sr-sub">${esc(code)} · U.S. House district</p><p class="sr-lead">${esc(lead)}</p>
${sec('Representative', `<p>${a(P('member', rep.id, rep.name), rep.name)} (${esc(PN[rep.party] || rep.party)})${x.next ? ` · Next election ${esc(x.next)}` : ''}</p>` +
  facts([['In Congress since', x.since || null], ['Votes missed', miss != null ? `${pct(miss, 1)}${medMiss != null ? ` (typical member ${pct(medMiss, 1)})` : ''}` : null],
    ['Votes with own party', x.unity != null ? pct(x.unity) : null], ['Raised for 2026', mo.rec ? money(+mo.rec) : null], ['From PACs', mo.pac ? money(+mo.pac) : null],
    ['From small donors', mo.small ? money(+mo.small) : null], ['Cash on hand', mo.coh ? money(+mo.coh) : null], ['Stock trades since 2025', x.tradeN != null ? num(x.tradeN) : null],
    ['Trades tied to their committees', x.commTrades ? num(x.commTrades) : null], ['Former staff now lobbying', x.revN ? num(x.revN) : null]]))}
${sec('Committees', comms.length ? cols(comms.map(c => esc(c))) : '')}
${sec('Biggest PAC donors', (x.pacs || []).length ? rows(x.pacs.slice(0, 6).map(p => [esc(L.unshout ? L.unshout(p[0]) : p[0]), money(+p[1])])) : '')}
${sec('Money by industry', inds.length ? rows(inds.map(([k, v]) => [esc(k), money(v)])) + '<p>Donations from people who work in each industry plus PAC money, 2026 election cycle.</p>' : '')}
${sec(`${ST[st]}'s senators`, sens.length ? cols(sens.map(m => a(P('member', m.id, m.name), `Sen. ${m.name} (${m.party})`))) : '')}
${sec('2026 election', races.length ? cols(races.map(rr => a(P('race', rr.id, '2026 ' + raceName(rr.data)), '2026 ' + raceName(rr.data)))) : '')}
${sec('ZIP codes in this district', zipList.length ? `<p>${esc(zipList.join(', '))}</p><p>Some ZIP codes are split between two or more districts.</p>` : '')}
${sec('Common questions', faq.map(([qq, aa]) => `<h3>${esc(qq)}</h3><p>${esc(aa)}</p>`).join(''))}
${sec('More', cols([a(P('member', rep.id, rep.name), `${rep.name}'s full record`), a(P('state', st, ST[st]), `All of ${ST[st]}'s members of Congress`), a('/states', 'All states')]))}`;
  return { title: title(`${name} (${code}): Representative & 2026 Race`), desc: clamp(lead, 158), path: P('district', `${st}-${dn}`, name), route: 'dist:' + `${st}-${dn}`,
    crumbs: [['States', L.abs('/states')], [ST[st], L.abs(P('state', st, ST[st]))], [code, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'AdministrativeArea', name: `${name} (${code})`, containedInPlace: { '@type': 'State', name: ST[st] } },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([qq, aa]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: aa } })) }], body };
}

module.exports = { unshout, bill, vote, pac, lobbying, lobbyingFirm, company, committee, caucus, race, outsideGroup, ethics, state, district, raceName, billStatus };
