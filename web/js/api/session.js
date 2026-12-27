// Sign-in screen, first password and sign-out.
import { $ } from '../core/dom.js';
import { state } from '../core/state.js';
import { callAccounts, supabase } from './supabase.js';

let email = '';
let markSignedIn;

/** Resolves once someone with an active account has signed in. */
export const signedIn = new Promise(resolve => (markSignedIn = resolve));

function showBox(html) {
  $('login').innerHTML =
    `<div class="pn"><div class="logo" style="padding-left:0"><span>Marketing hub<small>AIESEC in BINUS</small></span></div>${html}<p id="lm" class="warn" role="alert" style="margin-top:12px"></p></div>`;
  $('login').hidden = false;
  $('app').hidden = true;
}

function hideBox() {
  $('login').hidden = true;
  $('app').hidden = false;
}

const say = text => ($('lm').textContent = text);

function showSignIn(note = '') {
  showBox(
    '<h1>Sign in</h1><form id="lf" class="d" style="padding:16px 0 0"><label class="f">Email<input id="l-e" type="email" autocomplete="username" required></label><label class="f">Password<input id="l-w" type="password" autocomplete="current-password" required></label><button class="b p">Sign in</button></form><p class="mut" style="margin-top:12px">No account yet, or forgot your password? Ask your VP.</p>',
  );
  say(note);
  $('l-e').focus();
  $('lf').onsubmit = async event => {
    event.preventDefault();
    const button = $('lf').querySelector('button');
    button.disabled = true;
    say('');
    const { error } = await supabase.auth.signInWithPassword({
      email: $('l-e').value.trim(),
      password: $('l-w').value,
    });
    button.disabled = false;
    if (!error) return openHub();
    if (/banned/i.test(error.message)) say('This account has been archived. Ask your VP.');
    else if (error.status === 400) say('Wrong email or password.');
    else say('Could not sign in. Check your connection and try again.');
  };
}

export function showPasswordForm(isFirstTime = false) {
  showBox(
    `<h1>${isFirstTime ? 'Choose your own password' : 'Change password'}</h1><p class="mut" style="margin-top:4px">At least 10 characters. Do not reuse one from another site.</p><form id="lf" class="d" style="padding:16px 0 0"><label class="f">New password<input id="l-n" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></label><label class="f">Repeat password<input id="l-r" type="password" autocomplete="new-password" required></label><button class="b p">Save password</button>${isFirstTime ? '' : '<button class="b" type="button" id="l-c">Cancel</button>'}</form>`,
  );
  if (!isFirstTime) $('l-c').onclick = hideBox;
  $('lf').onsubmit = async event => {
    event.preventDefault();
    const password = $('l-n').value;
    if (password !== $('l-r').value) return say('The passwords do not match.');
    const button = $('lf').querySelector('button');
    button.disabled = true;
    try {
      await callAccounts('password', { password });
      // changing the password ends the old session, so sign in again with the new one
      const { data } = await supabase.auth.getUser();
      await supabase.auth.signInWithPassword({ email: data?.user?.email || email, password });
      if (isFirstTime) openHub();
      else hideBox();
    } catch (error) {
      button.disabled = false;
      say(error.message);
    }
  };
}

export async function openHub() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return showSignIn();
  const { user } = data.session;
  email = user.email;
  const { data: member, error } = await supabase.from('members').select('*').eq('id', user.id).maybeSingle();
  if (error) return showSignIn('Could not load your account. Check your connection and try again.');
  if (!member || !member.active) {
    await supabase.auth.signOut();
    return showSignIn('This account has no access. Ask your VP.');
  }
  state.userId = user.id;
  if (member.must_change) return showPasswordForm(true);
  hideBox();
  markSignedIn();
}

export async function signOut() {
  await supabase.auth.signOut();
  location.reload();
}

export function startSession() {
  if (!supabase) {
    showBox(
      '<h1>Almost ready</h1><p style="margin-top:8px">Add your Supabase project URL and publishable key to <b>config.js</b>, then reload this page.</p>',
    );
    return;
  }
  openHub();
  supabase.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT' && state.userId) {
      state.userId = null;
      location.reload();
    }
  });
}
