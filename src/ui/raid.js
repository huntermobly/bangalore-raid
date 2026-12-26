// The boss list, the raid screen, and raid results.
import {
  BOSSES,
  DECK_SIZE,
  MAX_HP,
  TYPES,
  autoPick,
  eligible,
  levelOf,
  newBattle,
  nextHit,
  pairValues,
  resolve,
  rewardItem,
  xpFor,
} from '../game/engine.js';
import { isOpen } from '../game/city.js';
import { state, save, addCard, bossNow, currentDeck, today } from '../state.js';
import { art, model } from './assets.js';
import { cardHTML, collection, markSelected } from './cards.js';
import { close, dialog, head, show } from './dialog.js';
import { $, capital, esc, icon, toast, typeIcon } from './dom.js';
import { refreshHud } from './hud.js';
import { login } from './login.js';

const LAST_BLOW_MS = 900; // the final hit stays on screen this long before the result

let battle = null;
let picked = [];

// The city on the map. world.js connects it at the start, because it already depends on this module.
let city = null;
export function connectCity(hooks) {
  city = hooks;
  battle = state.activeRaid || null; // a raid survives a page reload
}

function storeRaid() {
  if (battle) state.activeRaid = battle;
  else delete state.activeRaid;
  save();
}
export function abandonRaid() {
  battle = null;
  picked = [];
  storeRaid();
}

// ---- Choosing a boss -------------------------------------------------------

// What keeps the player from raiding this boss now, and the screen that helps. Null if nothing does.
function obstacle(boss, again) {
  const winner = city.winnerOf(boss.id);
  if (winner && !again) {
    return { reason: `was cleared by ${winner}. It comes back within a minute.`, help: bossList };
  }
  if (!isOpen(boss, state.defeated)) {
    return { reason: 'needs four other boss victories.', help: bossList };
  }
  if (eligible(currentDeck(), boss)) return null;
  const missing = DECK_SIZE - state.cards.length;
  if (missing > 0) return { reason: `needs 8 cards. Collect ${missing} more on the map.`, help: close };
  const [level2, level3] = boss.need;
  let cards = '8 cards';
  if (level2) cards = `${level2} LVL 2+ cards`;
  if (level3) cards = `${level3} LVL 3 + ${level2 - level3} LVL 2 cards`;
  return { reason: `needs ${cards}.`, help: collection };
}

// A finished raid stays only while its reward is waiting.
function dropFinishedRaid() {
  if (battle?.result && !rewardOpen()) abandonRaid();
}

export function bossList() {
  dropFinishedRaid();
  if (battle) return battleScreen();
  const row = (boss) => {
    const blocked = obstacle(boss);
    return `<div class="raid-row"><div class="boss-icon">${art(boss.name)}</div>
      <div class="raid-info"><h3>${boss.name}</h3><p>${boss.desc}</p>
        <p>${boss.hp} HP · ${xpFor(boss)} XP · Pattern ${boss.pattern.map((hit) => hit || 'charge').join(' / ')}</p>
        ${blocked ? `<p class="gold">${capital(blocked.reason)}</p>` : ''}</div>
      <button class="primary" data-action="fight" data-id="${boss.id}" ${blocked ? 'disabled' : ''}>Raid</button></div>`;
  };
  show(
    'bosses',
    head(
      'Raid encounters',
      'Each turn, choose 2 of the 4 cards you draw. Bosses get tougher with every level you reach.',
    ) + `<div class="boss-list">${BOSSES.map(({ id }) => row(bossNow(id))).join('')}</div>`,
  );
}

// `again` lets a player retry at once, even if a bot has cleared the boss in the meantime.
export function startFight(id, again = false) {
  dropFinishedRaid();
  const boss = bossNow(id);
  if (battle) {
    if (battle.boss.id !== id) toast(`Finish your raid against ${battle.boss.name} first.`);
    return battleScreen();
  }
  const blocked = obstacle(boss, again);
  if (blocked) {
    toast(`${boss.name} ${blocked.reason}`);
    return blocked.help();
  }
  battle = newBattle(currentDeck(), boss);
  picked = [];
  storeRaid();
  battleScreen();
}

// ---- The raid screen -------------------------------------------------------

function battleFrame(boss) {
  const health = (side, eyebrow, name) => `
    <div class="health-box ${side === 'boss' ? 'bosshealth' : ''}">
      <div class="eyebrow ${side === 'boss' ? 'gold' : ''}">${eyebrow}</div><h3>${name}</h3>
      <div class="hp"><span>HP</span><span id="${side}HP"></span></div>
      <div class="hp-track"><i id="${side}Bar"></i></div></div>`;
  return `${head('Raid in progress')}
    <div class="stable-battle">
      <div class="battle-hud">${health('player', 'YOUR TEAM', esc(login.name))}${health('boss', 'BOSS', boss.name)}</div>
      <div class="battle-scroll" id="battleScroll">
        <div class="battle-scene">
          <div class="fighter-player"><span>${art('raider')}</span></div>
          <div class="fighter-boss"><span>${model(boss.name)}</span></div>
          <div id="turnFlare" class="turn-flare" aria-hidden="true"></div>
          <div class="fight-intent"><div class="eyebrow">NEXT BOSS MOVE</div>
            <strong id="battleIntent"></strong><small id="battleHint"></small></div>
        </div>
        <div class="sectiontitle battle-choice"><h3>Choose 2 cards</h3><span class="smallpill" id="battleCount"></span></div>
        <div class="battle-hand" id="battleHand"></div>
        <div class="turnlog" id="battleLog"></div>
        <button class="text-button" data-action="give-up">Give up this raid</button>
      </div>
      <div class="battle-action">
        <div class="battle-summary"><span id="battleTurn"></span><span id="battleSummary" aria-live="polite"></span></div>
        <div class="battle-buttons"><button class="chip" data-action="auto-play" id="battleAuto">Pick for me</button>
          <button class="primary" data-action="resolve" id="battlePlay">Play selected cards</button></div>
      </div>
    </div>`;
}

function nextMove() {
  if (battle.result === 'win') return ['Boss defeated!', ''];
  if (battle.result) return ['You are out of the fight', ''];
  const hit = nextHit(battle);
  return hit ? [`Hit for ${hit}`, 'Block with shield cards.'] : ['Charging · no damage', 'Attack freely.'];
}

// Updates the raid in place, so the boss model and the cards do not flicker between turns.
function battleScreen() {
  const { boss, hand, pile, log, turn, result } = battle;
  if (dialog.name !== 'battle' || !$('#battleHand')) {
    if (result) return resultScreen();
    show('battle', battleFrame(boss));
  }
  for (const [side, hp, max] of [
    ['player', battle.hp, MAX_HP],
    ['boss', battle.bossHP, boss.hp],
  ]) {
    $(`#${side}HP`).textContent = `${hp} / ${max}`;
    $(`#${side}Bar`).style.width = (hp / max) * 100 + '%';
  }
  [$('#battleIntent').textContent, $('#battleHint').textContent] = nextMove();

  const box = $('#battleHand');
  const dealt = hand.map((c) => c.id).join();
  if (box.dataset.dealt !== dealt) {
    box.innerHTML = hand.map((c) => cardHTML(c, 'play-card')).join('');
    box.dataset.dealt = dealt;
  }
  markSelected(box, picked);

  const values = pairValues(picked.map((id) => hand.find((c) => c.id === id)));
  const total = (type) => `<strong class="legend-${type}">${typeIcon(type)} ${values[type]}</strong>`;
  $('#battleCount').textContent = `${picked.length} / 2`;
  $('#battleTurn').textContent = `TURN ${turn} · ${pile.length} IN DRAW PILE`;
  $('#battleSummary').innerHTML = `${Object.keys(TYPES).map(total).join(' ')}<small>Match type +2</small>`;
  $('#battlePlay').disabled = picked.length !== 2;
  $('#battleAuto').disabled = Boolean(result);
  $('#battleLog').textContent = log.slice(0, 3).join(' • ');
}

function showTurnEffect() {
  const { bossDamage, blocked, healed, damage } = battle.lastTurn;
  const effects = [
    bossDamage && `${typeIcon('attack')} −${bossDamage}`,
    blocked && `${typeIcon('shield')} ${blocked} blocked`,
    healed && `${typeIcon('heal')} +${healed}`,
    damage && `−${damage} HP`,
  ].filter(Boolean);
  const box = $('#turnFlare');
  box.className = 'turn-flare';
  box.innerHTML = effects.map((text, i) => `<span style="--i:${i}">${text}</span>`).join('');
  requestAnimationFrame(() => box.classList.add('burst'));
}

function togglePick(id) {
  if (battle.result) return;
  picked = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id].slice(-2);
  battleScreen();
}

function pickForMe() {
  picked = autoPick(battle);
  battleScreen();
}

function playTurn() {
  resolve(battle, picked);
  picked = [];
  if (battle.result === 'win') {
    state.wins++;
    state.xp += xpFor(battle.boss);
    state.defeated[battle.boss.id] = true;
    city.onWin(battle.boss.id);
    refreshHud();
  }
  storeRaid();
  battleScreen();
  showTurnEffect();
  if (!battle.result) return;
  setTimeout(() => {
    if (battle?.result && $('#battleHand')) resultScreen();
  }, LAST_BLOW_MS);
}

// ---- Results and rewards ---------------------------------------------------

// Each boss gives one reward a day for a win, and one small card a day for a loss.
const rewardKey = () => battle.boss.id + (battle.result === 'win' ? '' : '-loss');
const rewardOpen = () => !battle.rewardClaimed && state.rewards[rewardKey()] !== today();
const rewardLevel = () => (battle.result === 'win' ? battle.boss.reward : 1);

function resultScreen() {
  const { boss, bossHP, hp, turn } = battle;
  const win = battle.result === 'win';
  const stat = (value, name) => `<span><b>${value}</b> ${name}</span>`;
  const particle = (_, i) =>
    `<i style="--i:${i};--x:${(i * 37) % 100}%;--delay:${(i % 7) * 0.06}s;--rot:${(i * 53) % 360}deg"></i>`;
  show(
    'battle',
    head(win ? 'Raid cleared!' : 'Raid ended') +
      `<div class="battle-outcome ${win ? 'victory' : 'defeat'}" id="battleOutcome">
        <div class="outcome-art"><div class="outcome-rays"></div>
          <div class="outcome-particles" aria-hidden="true">${Array.from({ length: 24 }, particle).join('')}</div>
          <div class="outcome-model">${art(win ? 'raider' : boss.name)}</div>
          <div class="outcome-emblem">${icon(win ? 'trophy' : 'shield')}</div></div>
        <div class="outcome-copy"><h2>${win ? 'VICTORY!' : 'SO CLOSE!'}</h2>
          <p>${win ? 'You freed the streets!' : 'Regroup, upgrade your deck and try again.'}</p>
          <div class="outcome-stats">${stat(turn, 'Turns') + stat(`${hp}/${MAX_HP}`, 'Your HP')}
            ${stat(`${boss.hp - bossHP}/${boss.hp}`, 'Boss damage')}${win ? stat(`+${xpFor(boss)}`, 'XP') : ''}</div>
          <p class="outcome-note">${win ? levelNews(boss) : 'You keep all your cards.'}</p>
          <div id="rewardArea"></div>
          <div class="result-actions outcome-actions">
            ${win ? '' : '<button class="chip" data-action="retry">Retry raid</button>'}
            <button class="primary" data-action="finish">Return to world</button></div></div></div>`,
  );
  showReward();
}

// What the XP of the win that has just been counted did.
function levelNews(boss) {
  const { level, xp, limit } = levelOf(state.xp);
  const before = levelOf(state.xp - xpFor(boss)).level;
  if (level > before) return `You reached level ${level}! Bosses are tougher now.`;
  return `${limit - xp} XP to go until level ${level + 1}.`;
}

function showReward() {
  const open = rewardOpen();
  const choice = (t) =>
    `<button class="chip reward-choice legend-${t}" data-action="reward" data-id="${t}">${typeIcon(t)} ${TYPES[t]}</button>`;
  $('#rewardArea').innerHTML = open
    ? `<p>Choose your level ${rewardLevel()} reward card:</p>
      <div class="result-actions">${Object.keys(TYPES).map(choice).join('')}</div>`
    : `<p role="status">${battle.rewardClaimed ? 'Reward collected!' : 'Daily reward already collected.'}</p>`;
  for (const button of document.querySelectorAll('.outcome-actions button')) button.disabled = open;
}

function claimReward(type) {
  addCard(rewardItem(type), rewardLevel());
  state.rewards[rewardKey()] = today();
  battle.rewardClaimed = true;
  storeRaid();
  refreshHud();
  showReward();
  toast('Raid reward collected!');
}

function retry() {
  const { id } = battle.boss;
  abandonRaid();
  startFight(id, true);
}

function giveUp() {
  if (battle.result) return;
  abandonRaid();
  bossList();
}

function finish() {
  abandonRaid();
  close();
}

export const actions = {
  bosses: bossList,
  fight: (id) => startFight(id),
  'play-card': togglePick,
  'auto-play': pickForMe,
  resolve: playTurn,
  reward: claimReward,
  'give-up': giveUp,
  retry,
  finish,
};
