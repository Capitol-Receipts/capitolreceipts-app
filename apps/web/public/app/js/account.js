/* ================= Accounts: sign in to follow people and save your representatives ================= */
const ACCT={user:null,ready:false,client:null,saveT:null,msg:''};
const USER_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.8 4.2-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/></svg>';
const signedIn=()=>!!ACCT.user;
// a password reset link lands here with type=recovery; after it signs the person in, ask for the new password
const RECOVERY=/type=recovery/.test(location.hash);

function loadSupabaseLib(){
  if(window.supabase)return Promise.resolve();
  return new Promise((ok,fail)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';s.onload=ok;s.onerror=fail;document.head.appendChild(s)});
}
/* first touch: where this visitor first came from (see apps/site/pages/_document.tsx), sent once after sign-in */
(function(){try{var C='cr_ft',d=document;if(d.cookie.split('; ').some(function(c){return c.indexOf(C+'=')===0}))return;var u=new URL(location.href);if(/^admin\./.test(u.hostname))return;var t={},k,v,ids={};['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){var v=u.searchParams.get(k);if(v)t[k]=v.slice(0,200)});['gclid','fbclid','ttclid','msclkid','gbraid','wbraid'].forEach(function(k){var v=u.searchParams.get(k);if(v)ids[k]=v.slice(0,200)});if(Object.keys(ids).length)t.click_ids=ids;var own=/(^|\.)capitolreceipts\.com$/i;if(d.referrer&&!own.test(new URL(d.referrer).hostname))t.referrer=d.referrer.slice(0,500);t.landing_page=(u.pathname+u.search).slice(0,500);t.at=new Date().toISOString();d.cookie=C+'='+encodeURIComponent(JSON.stringify(t))+'; max-age=7776000; path=/; samesite=lax'+(own.test(u.hostname)?'; domain=.capitolreceipts.com':'')+(u.protocol==='https:'?'; secure':'')}catch(e){}})();
function acctSendTouch(){try{if(localStorage.getItem('cr.attributed')||!ACCT.client)return;const raw=document.cookie.split('; ').find(c=>c.indexOf('cr_ft=')===0);let p={landing_page:null};try{if(raw)p=JSON.parse(decodeURIComponent(raw.slice(6)))}catch(e){}
  ACCT.client.rpc('record_attribution',{p}).then(({error})=>{if(!error)try{localStorage.setItem('cr.attributed','1')}catch(e){}})}catch(e){}}
async function acctInit(){
  try{await loadSupabaseLib()}catch(e){console.warn('Sign-in unavailable',e);ACCT.ready=true;return}
  ACCT.client=window.supabase.createClient(SB.url,SB.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'cr_auth',detectSessionInUrl:true}});
  if(window.__trackAuth)window.__trackAuth(ACCT.client);
  const {data}=await ACCT.client.auth.getSession();
  await acctSet(data.session?.user||null);
  ACCT.client.auth.onAuthStateChange((ev,session)=>{const u=session?.user||null;if((u&&u.id)!==(ACCT.user&&ACCT.user.id))acctSet(u);if(ev==='PASSWORD_RECOVERY')setTimeout(newPasswordSheet,300)});
  ACCT.ready=true;render();
  if(RECOVERY&&ACCT.user)setTimeout(newPasswordSheet,300);
}
/* while signed out, follows and saved reps aren't shown; signing in restores the account's own */
async function acctSet(u){
  ACCT.user=u;
  if(!u){S.following=new Set();render();return}
  acctSendTouch();
  let row=null;
  try{const r=await ACCT.client.from('user_prefs').select('zip,home,dist,following').eq('user_id',u.id).maybeSingle();row=r.data}catch(e){console.warn(e)}
  const localFollow=store.get('following',[]);
  if(row){
    S.following=new Set([...(row.following||[]),...localFollow]);
    if(row.home&&!S.home){S.home=row.home;S.dist=row.dist||null;S.zip=row.zip||'';store.set('home',S.home);store.set('dist',S.dist);store.set('zip',S.zip)}
  }else S.following=new Set(localFollow);
  acctSave(true);render();
}
function acctSave(now){
  if(!ACCT.user||!ACCT.client)return;
  clearTimeout(ACCT.saveT);
  ACCT.saveT=setTimeout(()=>{ACCT.client.from('user_prefs').upsert({user_id:ACCT.user.id,zip:S.zip||null,home:S.home||null,dist:S.dist&&S.dist.length?S.dist:null,following:[...S.following],updated_at:new Date().toISOString()}).then(({error})=>{if(error){console.warn(error);saveFailed()}else _storeSet('following',[]) /* the account is now the only copy */})},now?0:600);
}
/* keep follows in the account rather than this browser */
const _storeSet=store.set.bind(store);
store.set=function(k,v){
  if(k==='following'&&ACCT.user){acctSave();return}
  if(k==='following'&&!ACCT.user)return;
  _storeSet(k,v);
  if(['home','dist','zip'].includes(k)&&ACCT.user)acctSave();
};

/* a save to the account didn't go through: say so instead of looking saved */
let _saveFailT=0;
function saveFailed(){if(Date.now()-_saveFailT<4000)return;_saveFailT=Date.now();
  if(typeof toast==='function')toast(navigator.onLine===false?'You’re offline. That change wasn’t saved.':'That change wasn’t saved. Check your connection and try again.')}

/* ---------- sign-in sheet ---------- */
function authSheet(mode,reason){
  mode=mode||'in';ACCT.mode=mode;
  const title=mode==='up'?'Create your free account':mode==='reset'?'Reset your password':'Sign in';
  const why=reason?`<p class="authwhy">${reason}</p>`:'';
  const pw=mode==='reset'?'':`<label class="af">Password<input id="apw" type="password" autocomplete="${mode==='up'?'new-password':'current-password'}" minlength="8" required></label>`;
  openSheet(title,`<form class="authform" id="authform" novalidate>${why}
    <label class="af">Email<input id="aem" type="email" autocomplete="email" required></label>${pw}
    <div id="amsg" class="amsg" role="status"></div>
    <button class="abtn" type="submit">${mode==='up'?'Create account':mode==='reset'?'Email me a reset link':'Sign in'}</button>
    <div class="aswitch">${mode==='in'?`New here? <button type="button" data-auth="up">Create a free account</button><br><button type="button" data-auth="reset">Forgot your password?</button>`:`Already have an account? <button type="button" data-auth="in">Sign in</button>`}</div>
    <p class="afine">A free account saves your representatives and the people you follow, on any device.</p>
    <p class="afine alegal"><a href="https://www.capitolreceipts.com/terms" target="_blank" rel="noopener">Terms of Service</a> · <a href="https://www.capitolreceipts.com/privacy" target="_blank" rel="noopener">Privacy Policy</a></p></form>`);
  setTimeout(()=>$('#aem')?.focus(),60);
}
async function authSubmit(){
  const em=($('#aem')?.value||'').trim(),pw=$('#apw')?.value||'',msg=$('#amsg'),btn=$('#authform .abtn');
  const say=(t,ok)=>{msg.textContent=t;msg.className='amsg'+(ok?' ok':'')};
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return say('Enter a valid email address.');
  if(ACCT.mode!=='reset'&&pw.length<8)return say('Passwords need at least 8 characters.');
  if(!ACCT.client)return say('Sign-in isn’t available right now. Try again in a moment.');
  btn.disabled=true;say('One moment…',true);
  const back=location.origin+'/'; /* email links return to the app home (record addresses redirect to www) */
  try{
    if(ACCT.mode==='up'){
      const {data,error}=await ACCT.client.auth.signUp({email:em,password:pw,options:{emailRedirectTo:back}});
      if(error)throw error;
      track('sign_up',{method:'email'});
      if(data.session){$('#sheet').hidden=true;return}
      say('Almost done. We sent a link to '+em+'. Open it to confirm your email, then sign in here.',true);
    }else if(ACCT.mode==='reset'){
      const {error}=await ACCT.client.auth.resetPasswordForEmail(em,{redirectTo:back});
      if(error)throw error;
      say('If there’s an account for '+em+', a reset link is on its way.',true);
    }else{
      const {error}=await ACCT.client.auth.signInWithPassword({email:em,password:pw});
      if(error)throw error;
      track('login',{method:'email'});
      $('#sheet').hidden=true;
    }
  }catch(e){
    const m=String(e.message||e);
    say(/Invalid login/i.test(m)?'That email and password don’t match.':/not confirmed/i.test(m)?'Confirm your email first. Check your inbox for the link we sent.':/already registered/i.test(m)?'There’s already an account with that email. Sign in instead.':/rate limit/i.test(m)?'Too many tries. Wait a few minutes and try again.':m);
  }finally{btn.disabled=false}
}
function newPasswordSheet(){
  if(!ACCT.user||document.getElementById('npform'))return;
  openSheet('Choose a new password',`<form class="authform" id="npform" novalidate>
    <p class="authwhy">You opened a password reset link. Pick a new password for ${esc(ACCT.user.email||'your account')}.</p>
    <label class="af">New password<input id="np1" type="password" autocomplete="new-password" minlength="8" required></label>
    <label class="af">Type it again<input id="np2" type="password" autocomplete="new-password" minlength="8" required></label>
    <div id="npmsg" class="amsg" role="status"></div>
    <button class="abtn" type="submit">Save new password</button></form>`);
  setTimeout(()=>$('#np1')?.focus(),60);
}
async function newPasswordSubmit(){
  const a=$('#np1').value,b=$('#np2').value,msg=$('#npmsg'),btn=$('#npform .abtn');
  const say=(t,ok)=>{msg.textContent=t;msg.className='amsg'+(ok?' ok':'')};
  if(a.length<8)return say('Passwords need at least 8 characters.');
  if(a!==b)return say('The two passwords don’t match.');
  btn.disabled=true;say('One moment…',true);
  try{const {error}=await ACCT.client.auth.updateUser({password:a});if(error)throw error;
    history.replaceState(null,'',location.pathname+location.search);$('#sheet').hidden=true;toast('Your new password is saved.')}
  catch(e){say(/should be different/i.test(String(e.message))?'Pick a password you haven’t used for this account before.':/weak|pwned|leaked/i.test(String(e.message))?'That password is too easy to guess. Try a longer one.':'We couldn’t save it. Try again, or ask for a new reset link.')}
  finally{btn.disabled=false}
}
async function signOut(){if(ACCT.client)await ACCT.client.auth.signOut();ACCT.user=null;S.following=new Set();if(S.tab==='following')S.tab='home';render()}

window.addEventListener('submit',e=>{if(e.target.id==='authform'){e.preventDefault();authSubmit()}if(e.target.id==='npform'){e.preventDefault();newPasswordSubmit()}},true);
window.addEventListener('click',e=>{
  const g=s=>e.target.closest(s);let el;
  if(el=g('[data-auth]')){e.preventDefault();e.stopImmediatePropagation();closeDrawer?.();authSheet(el.dataset.auth);return}
  if(g('[data-signout]')){e.preventDefault();e.stopImmediatePropagation();signOut();return}
  if(!signedIn()&&(el=g('[data-follow]'))){e.preventDefault();e.stopImmediatePropagation();authSheet('in','Sign in to follow people. You’ll see everyone you follow in one place, on any device.');return}
  if(!signedIn()&&(g('[data-tab="following"]')||g('[data-go="following"]'))){e.preventDefault();e.stopImmediatePropagation();closeDrawer?.();authSheet('in','Sign in to save your representatives and the people you follow.');return}
},true);

/* ---------- navigation: My Reps only for signed-in accounts ---------- */
const TAB_REPS=TABS2.find(t=>t[0]==='following');
function syncTabs(){
  const i=TABS2.findIndex(t=>t[0]==='following'||t[0]==='signin');if(i<0)return;
  TABS2[i]=signedIn()?TAB_REPS:['signin','Sign in',USER_ICON];
}
const _drawerAcct=drawerHtml;
drawerHtml=function(){
  let h=_drawerAcct();
  if(!signedIn())h=h.replace(/<button class="ditem big" data-go="following">[\s\S]*?<\/button>/,`<button class="ditem big" data-auth="in">${USER_ICON}<span>Sign in</span><em>Free</em></button>`);
  else h=h.replace('<div class="dfoot">',`<div class="dsec"><div class="dlabel">Signed in</div><div class="ditem slim acctline"><span>${esc(ACCT.user.email||'')}</span></div><button class="ditem slim" data-signout><span>Sign out</span></button></div><div class="dfoot">`);
  return h;
};
const _moreAcct=more;
more=function(){
  const top=signedIn()?`<div class="sec"><div class="group"><div class="row plain" style="grid-template-columns:1fr auto;cursor:default"><span><span class="s">Signed in as</span><br><span class="t">${esc(ACCT.user.email||'')}</span></span><button class="link" data-signout>Sign out</button></div></div></div>`
   :`<div class="sec"><div class="signin-card"><b>Save your reps and follow people</b><span>Create a free account to keep your representatives and everyone you follow, on any device.</span><div><button class="abtn sm" data-auth="up">Create free account</button><button class="link" data-auth="in">Sign in</button></div></div></div>`;
  return _moreAcct().replace('<div class="sec" style="margin-top:16px">',top+'<div class="sec" style="margin-top:16px">');
};
const _renderAcct=render;
render=function(){
  syncTabs();
  if(!signedIn()&&S.tab==='following')S.tab='home';
  _renderAcct();
  if(!signedIn()){const tb=$('#tabbar');if(tb)tb.querySelectorAll('[data-tab="signin"]').forEach(b=>{b.removeAttribute('data-tab');b.setAttribute('data-auth','in')})}
};
acctInit();
