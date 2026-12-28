/* Plain-English guides (/guides/<slug>) that answer common questions with live numbers from the data.
Hub: /guides. Rules and limits are stated as published by the House, Senate and FEC. */
const L = require('./_seo_lib');
const { q, cached, MEMBERS, esc, P, a, num, money, date, clamp, title, facts, rows, sec, cols, note } = L;
const STK = require('./_seo_stocks');

const who = m => `${m.chamber === 'Senate' ? 'Sen.' : (m.delegate ? 'Del.' : 'Rep.')} ${m.name}`;
const seat = m => m.chamber === 'Senate' ? `${m.party}-${m.state}` : `${m.party}-${m.state}-${+m.district || 'AL'}`;

const stockNums = () => cached('guide-stocks', async () => {
  const [{ S, asOf }, { rows: ms }] = await Promise.all([STK.DATA(), MEMBERS()]);
  const list = Object.values(S).sort((x, y) => y.trades.length - x.trades.length || y.nm - x.nm);
  const traders = ms.filter(m => +m.tradeN > 0).sort((x, y) => +y.tradeN - +x.tradeN);
  const trades = traders.reduce((v, m) => v + +m.tradeN, 0);
  return { list, trades, traders, members: ms.length, asOf };
});
const pacNums = () => cached('guide-pacs', async () => {
  const ms = await q('members?select=id,name,party,state,chamber,district,data->delegate,rec:data->money->rec,pac:data->money->pac');
  const top = ms.filter(m => +m.pac > 0).sort((x, y) => +y.pac - +x.pac);
  const pacTot = top.reduce((v, m) => v + +m.pac, 0), recTot = ms.reduce((v, m) => v + (+m.rec || 0), 0);
  return { top, pacTot, recTot };
});

const faq = qa => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([qq, aa]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: aa } })) });
const faqHtml = qa => sec('Common questions', qa.map(([qq, aa]) => `<h3>${esc(qq)}</h3><p>${esc(aa)}</p>`).join(''));

const GUIDES = {
  'capitol-trades': {
    short: 'How to track Capitol trades',
    async build() {
      const n = await stockNums();
      const t = n.traders[0];
      const lead = `Capitol trades are the stock purchases, sales and exchanges that members of Congress report on public Periodic Transaction Reports. You can track them from the official House and Senate filings, or on Capitol Receipts. Since January 2025, ${num(n.traders.length)} current members reported ${num(n.trades)} trades.`;
      const desc = 'How to track Capitol trades from Periodic Transaction Reports, STOCK Act deadlines, dollar ranges, filing delays and official House and Senate filings.';
      const qa = [
        ['What are Capitol trades?', 'Capitol trades are the stock and similar investment trades that members of Congress report for themselves, their spouses and their dependent children. Those reports are public.'],
        ['Where can I find official Capitol trade filings?', 'House members file Periodic Transaction Reports with the Clerk of the House. Senators file them with the Secretary of the Senate. Both post the reports online.'],
        ['What does a Periodic Transaction Report show?', 'Each trade line shows the asset, whether it was a purchase, sale or exchange, the trade date, a dollar range and whose account it was in. It does not show the exact amount or the share price.'],
        ['How long do members have to report a Capitol trade?', 'The STOCK Act requires a report within 30 days of the member learning about the trade, and no later than 45 days after the trade date.'],
        ['Why are Capitol trade amounts shown as ranges?', 'The forms ask for a dollar range, such as $1,001 to $15,000 or $50,001 to $100,000, not the exact amount.'],
        ['Why can a trade appear weeks after it happened?', 'Members have up to 45 days to file. The date on the trade is the day it happened. The public report can come later, so recent months keep growing as new filings arrive.'],
      ];
      return { h1: 'Capitol Trades: How to Track Congressional Stock Trades', lead, desc, qa, body: `
${facts([['Reporting threshold', 'Over $1,000'], ['Deadline', '45 days after the trade'], ['Amounts', 'Dollar ranges'], ['Trades reported since 2025', num(n.trades)]])}
${sec('What Capitol trades are', `<p>Capitol trades are the public record of stock trades by members of Congress. Trading is legal. The STOCK Act requires members to report each covered trade over $1,000. The same reports cover trades by a spouse or dependent child. For the lookup steps on a single member, see ${a('/guides/congress-stock-trades', 'how to look up a member of Congress’s stock trades')}.</p>`)}
${sec('What a Periodic Transaction Report shows', `<p>A Periodic Transaction Report, often called a PTR, is the form members file when they buy, sell or exchange a covered investment. Each line lists the asset, the type of trade, the trade date, a dollar range and the owner of the account. The owner is marked as the member, a spouse, a joint account or a dependent child. The form does not list the exact dollar amount, the number of shares or the price.</p><p>House reports also record the date the member was notified of the trade. That notice date matters when a broker or a family member made the trade and the member learned about it later. Senate reports list the trade date, owner, asset, type and amount range.</p>`)}
${sec('Reporting deadlines under the STOCK Act', `<p>Members must report a covered trade within 30 days of learning about it, and never more than 45 days after the trade date. The usual penalty for a late report is a $200 late fee. The law does not ban members from owning or trading stocks. For the full rules, read ${a('/guides/stock-act', 'what the STOCK Act requires')}.</p>`)}
${sec('How to read trade ranges', `<p>A reported range is a band, not a precise figure. Common bands include $1,001 to $15,000, $15,001 to $50,000 and $50,001 to $100,000. Larger trades use higher bands, and the top band is reported as over a set amount. Two trades in the same band can differ by thousands of dollars. Totals on Capitol Receipts add the low ends and the high ends of those bands, so a total is also a range.</p>`)}
${sec('How to read filing delays', `<p>The date on a trade is the day the trade happened. The filing date is the day the report became public. Those two dates can be weeks apart, and still fall inside the 45 day window. A trade from last month may not appear until the report is filed. The ${a('/reports', 'monthly reports')} note that recent months grow as later filings arrive. Paper reports can take longer to itemize. Capitol Receipts lists paper filings on the member’s page and does not count those trades until they are itemized.</p>`)}
${sec('How to track Capitol trades on Capitol Receipts', `<p>Search for a member by name, or ${a('/states', 'pick a state')} to find your senators and representative. Each member page lists reported trades since January 2025, with the trade date, asset, type, dollar range and account owner. The same page links to the original House Clerk or Senate filing. To see who traded a company, open its ${a('/stocks', 'stock page')}. For the newest filings across Congress, open ${a('/this-week', 'this week in Congress')}.</p>`)}
${sec('How to look across Congress', `<p>Use the ${a('/rankings/most-stock-trades', 'most stock trades ranking')} to see which members reported the most trades. ${t ? `${a(P('member', t.id, t.name), who(t))} <small>${esc(seat(t))}</small> leads with ${num(t.tradeN)} trades since January 2025.` : ''} The ${a('/rankings/committee-tied-trades', 'ranking of trades tied to their committees')} counts trades in industries a member’s committees oversee. That flag is a jurisdiction match, not a finding of wrongdoing. The ${a('/reports', 'monthly reports')} sum up each month’s trades, top traders and most traded stocks.</p>`)}
${sec('Members with the most trades', rows(n.traders.slice(0, 10).map(m => [`${a(P('member', m.id, m.name), who(m))} <small>${esc(seat(m))}</small>`, `${num(m.tradeN)} trades`])))}` };
    },
  },
  'congress-stock-trades': {
    short: 'How to look up a member of Congress’s stock trades',
    async build() {
      const n = await stockNums();
      const t = n.traders[0];
      const lead = `Every member of Congress has to report stock trades by themselves, their spouse and their dependent children. Those reports are public. Since January 2025, ${num(n.traders.length)} current members reported ${num(n.trades)} trades. Here is how to find them.`;
      const qa = [
        ['Are members of Congress allowed to trade stocks?', 'Yes. Members of Congress can buy and sell individual stocks. The STOCK Act requires them to report each trade over $1,000 within 45 days.'],
        ['Where do the trade reports come from?', 'House members file periodic transaction reports with the Clerk of the House. Senators file them with the Secretary of the Senate. Both are posted publicly online.'],
        ['Why are the amounts shown as ranges?', 'The forms only ask for a dollar range, such as $1,001 to $15,000 or $50,001 to $100,000, not the exact amount.'],
        ['Do the reports include family members?', 'Yes. Trades by a spouse or dependent child are reported too, and each trade is marked with whose account it was in.'],
      ];
      return { h1: 'How to look up a member of Congress’s stock trades', lead, qa, body: `
${facts([['Trades reported since 2025', num(n.trades)], ['Members who traded', num(n.traders.length)], ['Stocks traded', num(n.list.length)]])}
${sec('1. Find the member', `<p>Search by name, or ${a('/states', 'pick your state')} to see your senators and representative. Every member has a page, and the stock trades section lists each trade with the date, the stock, whether it was a purchase or sale, the dollar range and whose account it was in.</p>`)}
${sec('2. Read a trade', `<p>A trade line looks like this: <i>bought Apple Inc. (AAPL), Mar 3, 2026, $1,001–$15,000, spouse</i>. The date is when the trade happened. The report itself can come up to 45 days later. “Spouse” or “dependent child” means the trade was in a family member’s account.</p>`)}
${sec('3. Check the original filing', `<p>Each member’s page links to the original reports on the House Clerk or Senate site, so you can see the form exactly as it was filed. When a member files an amended report, the corrected trade replaces the original here.</p>`)}
${sec('4. Look across Congress', `<p>To see who trades the most, use the ${a('/rankings/most-stock-trades', 'most stock trades ranking')}. ${t ? `${a(P('member', t.id, t.name), who(t))} <small>${esc(seat(t))}</small> leads with ${num(t.tradeN)} trades since January 2025.` : ''} To see who traded a specific company, open its ${a('/stocks', 'stock page')}. The ${a('/reports', 'monthly reports')} sum up each month. For Periodic Transaction Reports, dollar ranges and filing delays, see ${a('/guides/capitol-trades', 'how to track Capitol trades')}.</p>`)}
${sec('Members with the most trades', rows(n.traders.slice(0, 10).map(m => [`${a(P('member', m.id, m.name), who(m))} <small>${esc(seat(m))}</small>`, `${num(m.tradeN)} trades`])))}` };
    },
  },
  'stock-act': {
    short: 'What the STOCK Act requires',
    async build() {
      const n = await stockNums();
      const lead = `The STOCK Act of 2012 says members of Congress have to publicly report their stock trades. Each trade over $1,000 must be reported within 30 days of the member learning about it, and no later than 45 days after the trade. Since January 2025, members reported ${num(n.trades)} trades under this law.`;
      const qa = [
        ['What is the STOCK Act?', 'The Stop Trading on Congressional Knowledge Act of 2012. It says members of Congress may not use information they learn on the job to trade, and requires them to report their trades publicly.'],
        ['How long do members have to report a trade?', 'Within 30 days of being notified of the trade, and no later than 45 days after the trade date.'],
        ['What happens if a member reports late?', 'The usual penalty is a $200 late fee. Ethics committees can take further action, but large penalties are rare.'],
        ['Does the STOCK Act ban members from owning stocks?', 'No. Members can own and trade individual stocks. Several bills to ban stock trading by members have been introduced in Congress.'],
        ['Does it cover executive branch officials?', 'Yes. The President, Vice President and Senate-confirmed officials report their trades on OGE Form 278-T.'],
      ];
      return { h1: 'What the STOCK Act requires', lead, qa, body: `
${facts([['Reporting threshold', 'Over $1,000'], ['Deadline', '45 days after the trade'], ['Usual late fee', '$200'], ['Trades reported since 2025', num(n.trades)]])}
${sec('Who has to report', `<p>All 535 members of Congress, plus the delegates. They report trades in their own accounts and in their spouse’s and dependent children’s accounts. Senior congressional staff report too. In the executive branch, the President and Senate-confirmed officials file the same kind of report with the Office of Government Ethics. See ${a('/official-trades', 'their trades here')}.</p>`)}
${sec('What they have to report', `<p>Each purchase, sale or exchange of a stock, bond or similar investment worth more than $1,000. The report gives the date, the asset, the type of trade and a dollar range. It does not give the exact amount or the price.</p>`)}
${sec('When they have to report it', `<p>Within 30 days of learning about the trade, and never more than 45 days after it. The 30-day clock matters for trades made by a broker or a spouse that the member did not know about right away.</p>`)}
${sec('What happens when they miss the deadline', `<p>The House and Senate ethics rules set a $200 late fee for a late report. Late reports are common. Fines beyond that are rare.</p>`)}
${sec('What the law does not do', `<p>It does not ban members from owning or trading stocks, does not require blind trusts, and does not require exact dollar amounts. Trading a stock in an industry a member’s committee oversees is also legal. See ${a('/rankings/committee-tied-trades', 'trades tied to their committees')}.</p>`)}` };
    },
  },
  'pac-contribution-limits': {
    short: 'What a PAC is and how much it can give',
    async build() {
      const n = await pacNums();
      const t = n.top[0];
      const lead = `A PAC, or political action committee, collects money and gives it to candidates. A typical PAC can give a candidate up to $5,000 per election. Current members of Congress have received ${money(n.pacTot)} from PACs for the 2026 elections${n.recTot ? `, out of ${money(n.recTot)} raised in total` : ''}.`;
      const qa = [
        ['What is a PAC?', 'A political action committee is a group that raises money and spends it on elections. Companies, unions, trade groups and members of Congress themselves run PACs.'],
        ['How much can a PAC give a candidate?', 'A multicandidate PAC, which covers most PACs, can give up to $5,000 per election to a candidate. The primary and general election count separately, so that is up to $10,000 per cycle.'],
        ['How much can a person give a candidate?', 'For the 2025–2026 elections, an individual can give up to $3,500 per election to a candidate.'],
        ['What is a super PAC?', 'A super PAC can raise and spend unlimited amounts, but it cannot give money directly to candidates or coordinate with them. It spends on its own ads and outreach.'],
        ['Can a company give directly to a candidate?', 'No. Corporations and unions cannot give directly from their treasuries. They set up a PAC, and the PAC raises money from employees or members.'],
      ];
      return { h1: 'What a PAC is and how much it can give', lead, qa, body: `
${facts([['PAC to candidate', '$5,000 per election'], ['Person to candidate', '$3,500 per election'], ['Super PAC spending', 'No limit'], ['PAC money to current members', money(n.pacTot)]])}
${sec('Types of PACs', rows([['Company or union PAC', 'Raises money from employees or members and gives it to candidates.'], ['Leadership PAC', 'Run by a member of Congress to give to other candidates.'], ['Super PAC', 'Spends unlimited amounts on ads, but cannot give to candidates.'], ['Party committee', 'The national and state parties, with their own limits.']]))}
${sec('How to see who funds a member', `<p>Every member’s page lists their top PACs and the industries their donors work in. You can also open a ${a('/pacs', 'PAC’s page')} to see which members it gives to, and the ${a('/outside-groups', 'outside spending list')} for super PACs. ${t ? `Of current members, ${a(P('member', t.id, t.name), who(t))} <small>${esc(seat(t))}</small> has taken the most PAC money for 2026, ${money(+t.pac)}.` : ''}</p>`)}
${sec('Members with the most PAC money', rows(n.top.slice(0, 10).map(m => [`${a(P('member', m.id, m.name), who(m))} <small>${esc(seat(m))}</small>`, money(+m.pac)])))}` };
    },
  },
  'how-to-read-congressional-roll-call-votes': {
    short: 'How to read congressional roll call votes',
    published: '2026-12-28',
    seoTitle: 'How to Read Roll Call Votes in Congress',
    note: 'Procedural rules on this page follow the U.S. Senate, the House Clerk, Congress.gov and the Congressional Research Service. Vote records on Capitol Receipts come from Voteview.',
    async build() {
      const lead = 'A roll call vote is the public record of how each member voted. This guide explains roll call votes and voice votes, what yea, nay, present and not voting mean, how House and Senate thresholds work, and how to look up a vote.';
      const desc = 'How to read House and Senate roll call votes: yea, nay, present, voice votes, passage thresholds, and how to look up how your representative voted.';
      const qa = [
        ['What is a congressional roll call vote?', 'A roll call vote records how each member voted. In the House it is usually taken by electronic device. In the Senate the clerk calls each name and the senator answers yea or nay. Voice votes do not record names.'],
        ['What is the difference between a roll call vote and a voice vote?', 'On a voice vote, members call out aye or no, or yea or nay, and the chair decides which side is louder. Names and a tally are not recorded. A roll call vote records each member and the totals.'],
        ['What do yea, nay, present and not voting mean?', 'Yea means yes. Nay means no. Present means the member answered but did not vote yes or no. Not voting means the member did not cast a vote. Present and not voting do not count as yes or no votes.'],
        ['How many votes does a bill need to pass the House or Senate?', 'Most bills pass with a simple majority of members voting, a quorum being present. The House site describes that as 218 of 435 when every seat is filled. The Senate site describes a simple majority as 51 of 100. Some questions need two thirds. Most Senate legislation also needs 60 votes to end debate.'],
        ['Why can a bill fail even if most senators support it?', 'On most legislation, Senate rules require three fifths of senators duly chosen and sworn, usually 60, to invoke cloture and end debate. A bill can have majority support and still stall if cloture fails. Nominations now use a simple majority to end debate.'],
        ['Where can I look up how my representative voted?', 'House votes are posted by the Clerk of the House. Senate votes are posted by the Senate. Congress.gov also lists roll call votes. On Capitol Receipts, open the votes list, a bill page, or a member page to see recorded votes.'],
      ];
      return { h1: 'How to Read Congressional Roll Call Votes', lead, desc, qa, body: `
${facts([['House majority', '218 of 435 if all seats are filled'], ['Senate majority', '51 of 100'], ['Senate cloture on most bills', '60 of 100'], ['House record vote', 'At least 15 minutes']])}
${sec('What a roll call vote is', `<p>Congress decides most questions by voting. Some votes leave no record of names. A roll call vote does. Congress.gov defines a roll call vote as a vote that records the individual position of each member who voted.</p><p>In the House, those votes are usually taken by electronic device. Members insert a voting card and press yea, nay or present. House rules set a minimum of 15 minutes for a record vote by electronic device, unless a shorter time is allowed. If the electronic system fails, the clerk can call the roll by name.</p><p>The Senate has no electronic voting system. The clerk calls each senator by name. The senator answers yea or nay, and the clerk records the vote on a tally sheet. Each chamber gives the vote a roll call number.</p>`)}
${sec('Roll call votes and voice votes', `<p>Most questions are first put to a voice vote. In the House, the Speaker asks those in favor to say aye and those opposed to say no. In the Senate, the chair asks for yea and nay. The chair then says which side appears to have it. A voice vote does not record names or a tally.</p><p>If the result is unclear, a member can ask for a division vote. Members stand to be counted. A division vote can produce totals, but it still does not record how each person voted.</p><p>A recorded vote happens when enough members demand one. The Constitution says the yeas and nays of either House shall be entered on the Journal when one fifth of those present ask for it. House rules also allow a recorded vote when one fifth of a quorum supports the request. In the Senate, one fifth of a quorum of senators can request a roll call vote.</p><p>The Senate also passes much of its business by unanimous consent. A measure can pass that way if no senator objects. Unanimous consent is not a roll call vote.</p>`)}
${sec('Yea, nay, present and not voting', `<p>Official House vote pages list four results for each member: yea, nay, present and not voting. Senate pages list yea, nay and not voting. Capitol Receipts shows the same records as yes, no, present and did not vote.</p><p>Yea means the member voted yes. Nay means the member voted no. Present means the member answered the call but did not vote yes or no. Not voting means the member did not cast a vote. A present vote is not a yes vote and not a no vote. It does not add to either side of the tally.</p><p>Members miss votes for many reasons, including travel, illness and other official work. The Speaker of the House, by custom, rarely votes. Delegates from the District of Columbia and the territories can vote only in limited cases. A missed vote is a fact on the record. It is not, by itself, a finding of wrongdoing.</p>`)}
${sec('Procedural votes and final passage', `<p>A bill often faces several votes before a final vote on passage. Read the question line on the vote record. That line says what the chamber was deciding.</p><p>A procedural vote can decide whether debate continues, whether a bill comes to the floor, whether an amendment is adopted, or whether a motion is tabled. In the Senate, a cloture vote is a common procedural vote. It asks whether to end debate, not whether to pass the bill. A cloture vote can fail even when more than half the Senate supports the bill.</p><p>A vote on final passage asks whether the chamber passes the bill or resolution. The House also uses motions to suspend the rules and pass a bill. Those votes are labeled as a two thirds yea and nay vote. A nomination vote in the Senate asks whether to confirm a person, not whether to pass a bill.</p><p>If you want to know whether a bill passed a chamber, look for the passage vote, or the vote that sent the bill to the other chamber or to the President. A win on an earlier procedural vote is not the same thing as final passage.</p>`)}
${sec('House and Senate thresholds', `<p>The House site says a bill passes by a simple majority, 218 of 435, if every seat is filled. Vacancies can lower the number needed. The Senate site says most measures pass with a simple majority. With 100 senators, that is 51. If the Senate is tied, the vice president may cast the tie breaking vote.</p><p>Some questions need two thirds. The Senate site lists several: expelling a senator, overriding a presidential veto, proposing a constitutional amendment, convicting an impeached official, and consenting to ratification of a treaty. The Constitution also requires a two thirds vote in each chamber to override a veto, and those votes are taken by the yeas and nays. House votes to suspend the rules and pass a bill also need two thirds of members voting.</p><p>Senate debate rules add another threshold. To invoke cloture and end debate on most legislation, the Senate needs three fifths of senators duly chosen and sworn. That is 60 of 100. Cloture on a measure that would amend Senate rules needs two thirds. Senate precedents now allow a simple majority to end debate on nominations. After cloture, the bill itself still needs a majority to pass, unless a higher threshold applies.</p><p>Here is a hypothetical example, not a real vote. Suppose 100 senators vote on cloture for a bill. If 59 vote yea and 41 vote nay, cloture fails, even though 59 is more than half. The bill has not passed or failed on final passage. Debate has not been closed.</p>`)}
${sec('How to read a vote record', `<p>Start with the chamber, the date and the roll call number. Then read the question. It might say on passage, on cloture, on a motion to suspend the rules, or on an amendment. The question tells you what the vote decided.</p><p>Next read the result and the totals. House records show yea, nay, present and not voting. Senate records show yea, nay and not voting. Party tables show how Democrats, Republicans and independents voted. Those tables help you see whether a vote split along party lines. They do not tell you why a member voted that way.</p><p>Then look up one member. Find the name and read the vote. If you care about a bill, check every roll call on that bill, not only the last one. A member can vote yes on an amendment and no on passage, or the reverse.</p><p>If a vote you expected is missing, it may have been a voice vote or a unanimous consent agreement. Those actions can pass a measure without a roll call, so there is no list of names.</p>`)}
${sec('How to look up how a representative voted', `<p>For the official House record, use the ${a('https://clerk.house.gov/Votes', 'Clerk of the House roll call votes')}. For the official Senate record, use the ${a('https://www.senate.gov/legislative/votes_new.htm', 'Senate roll call votes')} page. Congress.gov also lists House and Senate votes, with the question, the result and each member’s vote.</p><p>On Capitol Receipts, open ${a('/votes', 'every vote in Congress')} to browse recorded House and Senate votes, newest first. Each vote page shows the result, the yes and no totals, the party split, and how each member voted. Open ${a('/bills', 'bills in Congress')} to see the roll call votes on a bill. Open ${a('/members', 'members of Congress')} or search by name to see a member’s recent votes. Vote records here come from Voteview. For how those records are counted, see ${a('/how-it-works', 'how Capitol Receipts counts votes and other records')}.</p><p>You can also start from your state, find your senators and representative, and open that member’s page. The recent votes list shows the last recorded votes, including votes where the member did not side with most of their party.</p>`)}
${sec('Official sources', `<p>The rules above come from public sources. The Senate explains roll call votes, voice votes, majority votes and two thirds votes on its ${a('https://www.senate.gov/about/powers-procedures/voting.htm', 'About Voting')} page, and cloture on its ${a('https://www.senate.gov/about/powers-procedures/filibusters-cloture.htm', 'filibuster and cloture')} page. House voting and quorum rules are in the House rules and in Congressional Research Service reports on ${a('https://www.congress.gov/crs-product/98-228', 'House voting procedures')}. Congress.gov defines a roll call vote in its ${a('https://www.congress.gov/help/legislative-glossary', 'legislative glossary')}.</p>`)}` };
    },
  },
  'who-owns-a-stock': {
    short: 'Which members of Congress own a given stock',
    async build() {
      const n = await stockNums();
      const lead = `To see which members of Congress traded a stock, open that stock’s page. It lists every member who bought or sold it since January 2025, with dates and amounts. ${n.list[0] ? `The most-traded stock is ${n.list[0].name} (${n.list[0].tk}), with ${num(n.list[0].trades.length)} trades by ${num(n.list[0].nm)} members.` : ''}`;
      const qa = [
        ['Can I see which members of Congress own a stock?', 'You can see who traded it. Members report each trade within 45 days. Their full holdings appear once a year on their annual financial disclosure, which can lag by more than a year.'],
        ['Is it legal for members of Congress to own stocks?', 'Yes. They have to report their trades, but they are not required to sell their stocks or use a blind trust.'],
        ['Does a trade by a spouse count?', 'Yes. Trades by a spouse or dependent child are reported and shown, marked with whose account they were in.'],
      ];
      return { h1: 'Which members of Congress own a given stock', lead, qa, body: `
${sec('How to look it up', `<p>Open the ${a('/stocks', 'stocks list')} or search for the company. Each stock page shows how many members traded it, how many trades were purchases or sales, the total reported value, a split by party and the latest trades.</p>`)}
${sec('Trades show what they bought and sold', `<p>Trade reports show buying and selling. They do not show what a member held before 2025 and never traded. For full holdings, each member files an annual financial disclosure, linked from their page.</p>`)}
${sec('Most-traded stocks in Congress', rows(n.list.slice(0, 25).map((s, i) => [`<b>${i + 1}.</b> ${a(P('stock', s.tk, s.name), `${s.name} (${s.tk})`)}`, `${num(s.trades.length)} trades · ${num(s.nm)} member${s.nm === 1 ? '' : 's'}`])))}` };
    },
  },
};

async function page(id) {
  const g = GUIDES[String(id || '').toLowerCase()]; if (!g) return null;
  // the guides' numbers come from the trade and FEC data: their date is the date that data last changed
  const [o, meta] = await Promise.all([g.build(), L.META(['asOf'])]), path = `/guides/${id}`;
  const asOf = (meta.asOf || {}).ptr, updated = g.published || L.isoOf(asOf);
  const published = g.published;
  // capitol-trades is settling after publication, so its More guides list stays as it was
  const more = Object.entries(GUIDES).filter(([s]) => s !== id && !(id === 'capitol-trades' && s === 'how-to-read-congressional-roll-call-votes'));
  return { title: title(g.seoTitle || o.h1), desc: clamp(o.desc || o.lead, 158), path, route: null, ogType: 'article', crumbs: [['Guides', L.abs('/guides')], [o.h1, null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: o.h1, description: clamp(o.lead, 300), url: L.abs(path), datePublished: published || undefined, dateModified: updated || undefined,
      author: { '@type': 'Organization', name: 'Capitol Receipts', url: L.SITE + '/' }, publisher: { '@type': 'Organization', name: 'Capitol Receipts', logo: { '@type': 'ImageObject', url: L.SITE + '/img/logo-512.png' } } }, faq(o.qa)],
    body: `<p class="sr-sub">Guide${published ? ` · Published ${esc(date(published))}` : updated ? ` · Updated ${esc(date(asOf))}` : ''}</p><h1>${esc(o.h1)}</h1><p class="sr-lead">${esc(o.lead)}</p>${o.body}
${faqHtml(o.qa)}
${sec('More guides', cols(more.map(([s, x]) => a(`/guides/${s}`, x.short)).concat([a('/reports', 'Monthly reports on Congress stock trades')])))}
${note(g.note || 'Numbers on this page come from House and Senate trade reports and FEC filings and update daily.')}` };
}
async function hub() {
  const lead = 'Short, plain-English answers about Congress: roll call votes, Capitol trades, stock trades, the STOCK Act, PACs and who owns what.';
  return { title: title('Guides: Votes, Stock Trades, PACs and Congress'), desc: lead, path: '/guides', route: null, crumbs: [['Guides', null]],
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Guides', description: lead, url: L.abs('/guides') }],
    body: `<h1>Guides</h1><p class="sr-lead">${esc(lead)}</p>${rows(Object.entries(GUIDES).map(([s, g]) => [a(`/guides/${s}`, g.short), '']))}` };
}
const sitemap = async () => [['/guides'], ...Object.keys(GUIDES).map(s => [`/guides/${s}`])];
module.exports = { page, hub, sitemap, GUIDES };
