// The login page: sign up and log in side by side. The game starts once a player is in.
import { NAME_RULE, PASSWORD_RULE, createAccounts } from '../accounts.js';
import { openStore } from '../database.js';
import { openProgress } from '../state.js';
import { $ } from './dom.js';

const SESSION_KEY = 'blr-raid-player'; // who plays in this tab: kept on a reload, forgotten when it closes
const CHECK_AFTER_MS = 250; // how long typing must pause before the name is looked up

export const login = { open: true, name: '' };

const root = $('#login');
let store = null;
let accounts = null;
let startGame = null;
let typingTimer = 0;

// ---- Coming in and going out -----------------------------------------------

function remember(name) {
  try {
    sessionStorage.setItem(SESSION_KEY, name);
  } catch {} // without storage, a reload asks for the password again
}
function remembered() {
  try {
    return sessionStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export async function startLogin(onEnter) {
  startGame = onEnter;
  store = await openStore();
  accounts = createAccounts(store);
  const player = await accounts.find(remembered());
  if (player) {
    await openProgress(store, player.id);
    return enter(player);
  }
  root.innerHTML = page(store.lasting);
  const [first, second] = root.querySelectorAll('[name="username"]');
  // On a touch screen the focus would open the keyboard over the page.
  if (!matchMedia('(pointer: coarse)').matches) ((await store.count('accounts')) ? second : first).focus();
}

function enter({ name }) {
  remember(name);
  Object.assign(login, { open: false, name });
  root.hidden = true;
  root.replaceChildren(); // also forgets the typed password
  $('#app').inert = false;
  startGame();
}

function logOut() {
  remember('');
  location.reload(); // the next player starts with a clean page
}

// ---- The two forms ---------------------------------------------------------

const form = (id, title, intro, nameNote, passwordNote, passwordKind) => `
  <form class="login-card" id="${id}" data-submit="${id}">
    <h2>${title}</h2><p class="sub">${intro}</p>
    <label for="${id}-name">Username</label>
    <input id="${id}-name" name="username" required autocomplete="username" autocapitalize="none"
      spellcheck="false" aria-describedby="${id}-name-note">
    <p class="login-note" id="${id}-name-note" role="status">${nameNote}</p>
    <label for="${id}-password">Password</label>
    <div class="password-field"><input id="${id}-password" name="password" type="password" required
        autocomplete="${passwordKind}" aria-describedby="${id}-password-note">
      <button type="button" class="chip" data-action="show-password" data-id="${id}"
        aria-label="Show password">Show</button></div>
    <p class="login-note" id="${id}-password-note" role="status">${passwordNote}</p>
    <button class="primary full">${title}</button>
  </form>`;

function page(lasting) {
  let note = 'Your account and progress stay in this browser. Nobody can recover a lost password.';
  if (!lasting) note = 'This browser blocks storage. Your account and progress end when you close the page.';
  const forms =
    form('sign-up', 'Sign up', 'New here? Pick a name and password.', NAME_RULE, PASSWORD_RULE, 'new-password') +
    form('log-in', 'Log in', 'Played here before? Your cards are waiting.', '', '', 'current-password');
  return `<h1 class="brand"><span class="brandmark">BR</span>
      <span>BANGALORE<span class="accent"> RAID</span><small>Take back your city!</small></span></h1>
    <div class="login-forms">${forms}</div>
    <p class="login-foot">${note}</p>`;
}

// Writes the line under a field. The mood is 'good', 'bad' or nothing.
function setNote(input, text, mood = '') {
  const note = input.form.querySelector(`#${input.id}-note`);
  note.textContent = text;
  note.dataset.mood = mood;
  input.setAttribute('aria-invalid', String(mood === 'bad'));
}

root.addEventListener('input', ({ target }) => {
  const signingUp = target.form.id === 'sign-up';
  if (target.name === 'password') return setNote(target, signingUp ? PASSWORD_RULE : '');
  setNote(target, signingUp ? NAME_RULE : '');
  clearTimeout(typingTimer);
  if (signingUp) typingTimer = setTimeout(() => lookUp(target), CHECK_AFTER_MS);
});

// Tells whether a new name is free while the player is still typing.
async function lookUp(input) {
  const typed = input.value;
  const problem = await accounts.nameProblem(typed);
  if (input.value !== typed || problem === NAME_RULE) return;
  setNote(input, problem || 'This name is free', problem ? 'bad' : 'good');
}

async function submit(id, ask) {
  const { elements } = $('#' + id);
  const button = $(`#${id} .primary`);
  clearTimeout(typingTimer);
  button.disabled = true;
  let account, field, problem;
  try {
    ({ account, field, problem } = await ask(elements.username.value, elements.password.value));
    if (account) await openProgress(store, account.id);
  } catch (error) {
    [account, field, problem] = [null, 'password', `That did not work: ${error.message}`];
  }
  button.disabled = false;
  if (account) return enter(account);
  setNote(elements[field], problem, 'bad');
  elements[field].select();
}

function togglePassword(id) {
  const input = $(`#${id}-password`);
  const button = $(`#${id} [data-action="show-password"]`);
  const hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  button.textContent = hidden ? 'Hide' : 'Show';
  button.setAttribute('aria-label', `${button.textContent} password`);
}

export const actions = {
  'sign-up': () => submit('sign-up', accounts.signUp),
  'log-in': () => submit('log-in', accounts.logIn),
  'show-password': togglePassword,
  'log-out': logOut,
};
