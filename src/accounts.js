// Player accounts. They are stored in this browser (see database.js) and never leave it.
// A password is kept only as a salted hash, so nobody can read it back.
const ROUNDS = 600_000; // of PBKDF2: they make every guess at a password slow

export const NAME_RULE = '3 to 16 letters, numbers, _ or -';
export const PASSWORD_RULE = 'At least 8 characters';
export const TAKEN = 'This name is taken. Pick another one, or log in.';

const tidy = (name) => name.trim().normalize('NFKC');
const keyOf = (name) => tidy(name).toLowerCase(); // "Raju" and "raju" are the same player
// \p{M} are the vowel signs of scripts such as Kannada and Hindi.
const isName = (name) => /^[\p{L}\p{M}\p{N}_-]{3,16}$/u.test(tidy(name));
const isPassword = (password) => [...password].length >= 8;

async function hashOf(password, salt, rounds) {
  // Browsers offer this only where they trust the page: on localhost, over https or opened from disk.
  if (!crypto.subtle) throw Error('passwords are not safe at this address. Open the game on localhost.');
  const secret = new TextEncoder().encode(password.normalize('NFKC'));
  const key = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveBits']);
  const method = { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds };
  return new Uint8Array(await crypto.subtle.deriveBits(method, key, 256));
}

// Signing up and logging in both answer with the account, or with the problem and the field it is in.
export function createAccounts(store) {
  const find = (name) => store.get('accounts', keyOf(name));

  async function nameProblem(name) {
    if (!isName(name)) return NAME_RULE;
    return (await find(name)) ? TAKEN : '';
  }

  async function signUp(name, password) {
    const problem = await nameProblem(name);
    if (problem) return { field: 'username', problem };
    if (!isPassword(password)) return { field: 'password', problem: PASSWORD_RULE };
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await hashOf(password, salt, ROUNDS);
    const account = { key: keyOf(name), name: tidy(name), id: crypto.randomUUID(), salt, rounds: ROUNDS, hash };
    // The database refuses a second account with the same key, even if two tabs sign up at once.
    const isNew = await store.add('accounts', account);
    return isNew ? { account } : { field: 'username', problem: TAKEN };
  }

  async function logIn(name, password) {
    const account = await find(name);
    if (!account) return { field: 'username', problem: 'No player has this name yet. Sign up first.' };
    const hash = await hashOf(password, account.salt, account.rounds);
    const same = hash.every((byte, i) => byte === account.hash[i]);
    return same ? { account } : { field: 'password', problem: 'Wrong password. Try again.' };
  }

  return { find, nameProblem, signUp, logIn };
}
