// Sign-in screen and database connection for the Supabase version
{
const {url,key}=window.HUB_CONFIG||{},$=i=>document.getElementById(i);
const sb=url&&key?supabase.createClient(url,key):null;let uid=null,signed;const ready=new Promise(r=>signed=r);
const box=h=>{$('login').innerHTML='<div class="pn"><div class="logo" style="padding-left:0"><span>Marketing hub<small>AIESEC in BINUS</small></span></div>'+h+'<p id="lm" class="warn" role="alert" style="margin-top:12px"></p></div>';$('login').hidden=false;$('app').hidden=true};
const say=t=>$('lm').textContent=t;
const fn=async(name,body)=>{const{data,error}=await sb.functions.invoke(name,{body});if(error){let m='';try{m=(await error.context.json()).error}catch{}throw new Error(m||'Could not reach the server. Try again.')}return data};
const call=(action,o={})=>fn('accounts',{action,...o});
function signIn(note=''){box('<h1>Sign in</h1><form id="lf" class="d" style="padding:16px 0 0"><label class="f">Email<input id="l-e" type="email" autocomplete="username" required></label><label class="f">Password<input id="l-w" type="password" autocomplete="current-password" required></label><button class="b p">Sign in</button></form><p class="mut" style="margin-top:12px">No account yet, or forgot your password? Ask your VP.</p>');say(note);$('l-e').focus();
 $('lf').onsubmit=async e=>{e.preventDefault();const b=e.submitter||$('lf').querySelector('button');b.disabled=true;say('');const{error}=await sb.auth.signInWithPassword({email:$('l-e').value.trim(),password:$('l-w').value});b.disabled=false;if(error)return say(/banned/i.test(error.message)?'This account has been archived. Ask your VP.':error.status===400?'Wrong email or password.':'Could not sign in. Check your connection and try again.');enter()}}
function newPw(first){box(`<h1>${first?'Choose your own password':'Change password'}</h1><p class="mut" style="margin-top:4px">At least 10 characters. Do not reuse one from another site.</p><form id="lf" class="d" style="padding:16px 0 0"><label class="f">New password<input id="l-n" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></label><label class="f">Repeat password<input id="l-r" type="password" autocomplete="new-password" required></label><button class="b p">Save password</button>${first?'':'<button class="b" type="button" id="l-c">Cancel</button>'}</form>`);
 if(!first)$('l-c').onclick=()=>{$('login').hidden=true;$('app').hidden=false};
 $('lf').onsubmit=async e=>{e.preventDefault();const p=$('l-n').value;if(p!==$('l-r').value)return say('The passwords do not match.');const b=$('lf').querySelector('button');b.disabled=true;try{await call('password',{password:p});const{data}=await sb.auth.getUser();await sb.auth.signInWithPassword({email:data?.user?.email||mail,password:p});if(first)enter();else{$('login').hidden=true;$('app').hidden=false}}catch(x){b.disabled=false;say(x.message)}}}
let mail='';
async function enter(){const{data:{session}}=await sb.auth.getSession();if(!session)return signIn();uid=session.user.id;mail=session.user.email;const{data:m,error}=await sb.from('members').select('*').eq('id',uid).maybeSingle();
 if(error)return signIn('Could not load your account. Check your connection and try again.');if(!m||!m.active){await sb.auth.signOut();return signIn('This account has no access. Ask your VP.')}if(m.must_change)return newPw(true);$('login').hidden=true;$('app').hidden=false;signed()}

// same small interface the page uses, on top of Supabase tables
const S={},mem=r=>({name:r.name,fn:r.fn,pos:r.pos,active:r.active,email:r.email,fresh:r.must_change,uid:r.id}),conv=(c,r)=>c==='members'?mem(r):r.data;
const fail=e=>({code:e?.code==='42501'||e?.code==='PGRST301'?'invalid_argument':e?.code==='23514'?'invalid_argument':'unavailable',message:e?.message||''});
function coll(c){if(S[c])return S[c];const s=S[c]={m:new Map(),cb:[],ok:false};let q;
 s.fire=()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>{const docs=[...s.m].map(([id,d])=>({id,exists:true,data:()=>d}));s.cb.forEach(f=>f({docs,metadata:{fromCache:!s.ok}}))})};
 s.load=async()=>{const n=new Map();let last='';for(;;){let r=sb.from(c).select('*').order('id').limit(1000);if(last)r=r.gt('id',last);const{data,error}=await r;if(error)throw error;data.forEach(x=>n.set(x.id,conv(c,x)));if(data.length<1000)break;last=data.at(-1).id}s.m=n;s.ok=true;s.fire()};
 let tm;const go=(i=0)=>{clearTimeout(tm);return s.load().catch(e=>{console.warn('hub',c,e?.code,e?.message);if(i===4)s.bad?.(fail(e));tm=setTimeout(go,i<4?1500*(i+1):15000,i+1)})};
 sb.channel('t-'+c).on('postgres_changes',{event:'*',schema:'public',table:c},p=>{if(p.eventType==='DELETE')s.m.delete(p.old.id);else s.m.set(p.new.id,conv(c,p.new));s.fire()}).subscribe(st=>{if(st==='SUBSCRIBED')go()});go();
 let hid=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hid=Date.now();else if(Date.now()-hid>6e4)go()});return s}
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?merge(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};
const doc=p=>{const[c,id]=p.split('/'),s=coll(c),set=async d=>{const{error}=await sb.from(c).upsert({id,data:d});if(error)throw fail(error);s.m.set(id,d);s.fire()};
 return{set,update:async d=>{const{data,error}=await sb.from(c).select('data').eq('id',id).maybeSingle();if(error)throw fail(error);if(!data)throw{code:'invalid_argument'};return set(merge(data.data,d))},
 delete:async()=>{const{data,error}=await sb.from(c).delete().eq('id',id).select('id');if(error)throw fail(error);if(!data.length&&s.m.has(id))throw{code:'invalid_argument'};s.m.delete(id);s.fire()}}};
const db={doc,collection:c=>({onSnapshot(f,bad){const s=coll(c);s.cb.push(f);s.bad=bad;if(s.ok)s.fire()}})};
const downloads={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}};
window.HUB={ready,call,fn,password:()=>newPw(false),signOut:async()=>{await sb.auth.signOut();location.reload()},reload:c=>S[c]?.load()};
window.claude={use:async n=>n==='db'?db:n==='downloads'?downloads:n==='user'?{isOwner:async()=>false,canEdit:async()=>false,id:async()=>uid}:null};
if(sb){enter();sb.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'&&uid){uid=null;location.reload()}})}else box('<h1>Almost ready</h1><p style="margin-top:8px">Add your Supabase project URL and publishable key to <b>config.js</b>, then reload this page.</p>');
}
