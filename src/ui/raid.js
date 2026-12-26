// The boss list, the raid screen, and raid results.
import { BASIC, BOSSES, TYPE, autoPick, newBattle, resolve } from '../game/engine.js';
import { canRaid, finalBossOpen } from '../game/city.js';
import { state, save, currentDeck, addCard } from '../state.js';
import { art, model } from './assets.js';
import { cardHTML, collection } from './cards.js';
import { $, esc, icon, toast, typeIcon } from './dom.js';
import { close, dialog, head, show } from './dialog.js';
import { refreshHud } from './hud.js';

let battle = state.activeRaid || null; // a raid survives a page reload
let selected = [];
let onWin = () => {};
export const setWinHandler = (handler) => (onWin = handler);

function storeRaid() {
  if (battle) state.activeRaid = battle;
  else delete state.activeRaid;
  save();
}
export function abandonRaid() {
  battle = null;
  selected = [];
  storeRaid();
}

// Why the player cannot raid this boss right now, or '' when they can.
export function raidBlocker(boss) {
  if (canRaid({ deck: currentDeck(), defeated: state.defeated }, boss)) return '';
  if (boss.id === 'blackout' && !finalBossOpen(state.defeated)) return 'four other boss victories';
  if (boss.id === 'blackout') return '4 LVL 3 + 4 LVL 2 cards';
  return boss.need[0] ? '4 LVL 2+ cards' : '8 cards';
}

function bossList() {
  if (battle) return battleScreen();
  const row = (boss) => {
    const needs = raidBlocker(boss);
    return `<div class="raid-row"><div class="boss-icon">${art(boss.name, boss.icon)}</div>
      <div class="raid-info"><h3>${boss.name}</h3><p>${boss.desc}</p>
        <p>${boss.hp} HP · Pattern ${boss.pattern.map((hit) => hit || 'charge').join(' / ')}</p>
        ${needs ? `<p class="gold">Needs ${needs}</p>` : ''}</div>
      <button class="primary" data-action="fight" data-id="${boss.id}" ${needs ? 'disabled' : ''}>Raid</button></div>`;
  };
  show(
    'bosses',
    head('Raid encounters', 'Challenge solo bosses. Each turn, choose 2 of the 4 cards you draw.') +
      `<div class="boss-list">${BOSSES.map(row).join('')}</div>`,
  );
}

export function startFight(id) {
  const boss = BOSSES.find((b) => b.id === id);
  if (!boss) return;
  if (battle) {
    if (battle.boss.id !== id) toast(`Finish your raid against ${battle.boss.name} first.`);
    return battleScreen();
  }
  const needs = raidBlocker(boss);
  if (needs) {
    toast(`${boss.name} needs ${needs}.`);
    return needs.includes('victories') ? bossList() : collection();
  }
  battle = newBattle(currentDeck(), boss);
  selected = [];
  storeRaid();
  battleScreen();
}

function battleFrame(boss) {
  const health = (side, eyebrow, name) => `
    <div class="health-box ${side === 'boss' ? 'bosshealth' : ''}">
      <div class="eyebrow ${side === 'boss' ? 'gold' : ''}">${eyebrow}</div><h3>${esc(name)}</h3>
      <div class="hp"><span>HP</span><span id="${side}HP"></span></div>
      <div class="hp-track"><i id="${side}Bar"></i></div></div>`;
  return `${head('Raid in progress')}
    <div class="battle stable-battle">
      <div class="battle-hud">${health('player', 'YOUR TEAM', 'Raid player')}${health('boss', 'BOSS', boss.name)}</div>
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
      </div>
      <div class="battle-action">
        <div class="battle-summary"><span id="battleTurn"></span><span id="battleSummary" aria-live="polite"></span></div>
        <div class="battle-buttons"><button class="chip" data-action="auto-play">Pick for me</button>
          <button class="primary" data-action="resolve" id="battlePlay" disabled>Play selected cards</button></div>
      </div>
    </div>`;
}

// Updates the raid screen in place, so cards and models do not flicker between turns.
function battleScreen() {
  const b = battle;
  if (!b) return bossList();
  if (b.result) return resultScreen();
  if (dialog.name !== 'battle' || !$('#battleHand')) show('battle', battleFrame(b.boss));

  const scroll = $('#battleScroll');
  const top = scroll.scrollTop;
  selected = selected.filter((id) => b.hand.some((c) => c.id === id));
  $('#playerHP').textContent = b.hp + ' / 20';
  $('#bossHP').textContent = b.bossHP + ' / ' + b.boss.hp;
  $('#playerBar').style.width = (b.hp / 20) * 100 + '%';
  $('#bossBar').style.width = (b.bossHP / b.boss.hp) * 100 + '%';
  const hit = b.boss.pattern[(b.turn - 1) % 4];
  $('#battleIntent').textContent = hit ? 'Hit for ' + hit : 'Charging · no damage';
  $('#battleHint').textContent = hit ? 'Block with shield cards.' : 'Attack freely.';

  const hand = $('#battleHand');
  const dealt = b.hand.map((c) => c.id).join('|');
  if (hand.dataset.dealt !== dealt) {
    hand.innerHTML = b.hand.map((c) => cardHTML(c, 'play-card')).join('');
    hand.dataset.dealt = dealt;
  }
  for (const el of hand.querySelectorAll('.gamecard')) {
    const on = selected.includes(el.dataset.id);
    el.classList.toggle('selected', on);
    el.setAttribute('aria-pressed', String(on));
  }

  const picks = selected.map((id) => b.hand.find((c) => c.id === id));
  const total = (type) =>
    picks.reduce((sum, c) => sum + (c.values[type] || 0), 0) +
    (picks.length === 2 && picks.every((c) => c.values[type]) ? 2 : 0);
  $('#battleCount').textContent = selected.length + ' / 2';
  $('#battleTurn').textContent = `TURN ${b.turn} · ${b.pile.length} IN DRAW PILE`;
  $('#battleSummary').innerHTML =
    Object.keys(TYPE)
      .map((t) => `<strong class="legend-${t}">${typeIcon(t)} ${total(t)}</strong>`)
      .join(' ') + '<small>Match type +2</small>';
  $('#battlePlay').disabled = selected.length !== 2;
  $('#battleLog').textContent = b.log.slice(0, 3).join(' • ');
  scroll.scrollTop = top;
}

function showTurnEffect() {
  const box = $('#turnFlare');
  const turn = battle?.lastTurn;
  if (!box || !turn) return;
  const effects = [
    turn.bossDamage && `${typeIcon('attack')} −${turn.bossDamage}`,
    turn.blocked && `${typeIcon('shield')} ${turn.blocked} blocked`,
    turn.healed && `${typeIcon('heal')} +${turn.healed}`,
    turn.damage && `−${turn.damage} HP`,
  ].filter(Boolean);
  box.className = 'turn-flare';
  box.innerHTML = effects.map((text, i) => `<span style="--i:${i}">${text}</span>`).join('');
  requestAnimationFrame(() => box.classList.add('burst'));
}

function togglePick(id) {
  if (!battle || battle.result || !battle.hand.some((c) => c.id === id)) return;
  if (selected.includes(id)) selected = selected.filter((x) => x !== id);
  else if (selected.length < 2) selected.push(id);
  else return toast('Deselect a card first.');
  battleScreen();
}

function pickForMe() {
  if (!battle || battle.result) return;
  selected = autoPick(battle);
  battleScreen();
}

function playTurn() {
  if (!battle || battle.result || selected.length !== 2) return;
  resolve(battle, selected);
  selected = [];
  if (battle.result === 'win' && !battle.winRecorded) {
    battle.winRecorded = true;
    state.wins++;
    state.defeated[battle.boss.id] = true;
    onWin(battle.boss.id);
    refreshHud();
  }
  storeRaid();
  battleScreen();
  showTurnEffect();
}

// ---- Results and rewards ---------------------------------------------------

const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

function resultScreen() {
  const b = battle;
  const win = b.result === 'win';
  const rewardOpen = !b.rewardClaimed && state.rewards[b.boss.id] !== today();
  if (dialog.name !== 'battle' || !$('#battleOutcome')) {
    const particles = Array.from(
      { length: 24 },
      (_, i) =>
        `<i style="--i:${i};--x:${(i * 37) % 100}%;--delay:${(i % 7) * 0.06}s;--rot:${(i * 53) % 360}deg"></i>`,
    ).join('');
    show(
      'battle',
      head(win ? 'Raid cleared!' : 'Raid ended') +
        `<div class="battle-outcome ${win ? 'victory' : 'defeat'}" id="battleOutcome">
          <div class="outcome-art"><div class="outcome-rays"></div>
            <div class="outcome-particles" aria-hidden="true">${particles}</div>
            <div class="outcome-model">${art(win ? 'raider' : b.boss.name)}</div>
            <div class="outcome-emblem">${icon(win ? 'trophy' : 'shield')}</div></div>
          <div class="outcome-copy"><h2>${win ? 'VICTORY!' : 'SO CLOSE!'}</h2>
            <p>${win ? 'You freed the streets!' : 'Regroup, upgrade your deck and try again.'}</p>
            <div class="outcome-stats"><span><b>${b.turn}</b> Turns</span><span><b>${b.hp}/20</b> Your HP</span>
              <span><b>${b.boss.hp - b.bossHP}/${b.boss.hp}</b> Boss damage</span></div>
            <p class="outcome-note">You keep all your cards.</p>
            <div id="rewardArea"></div>
            <div class="result-actions outcome-actions">
              ${win ? '' : '<button class="chip" data-action="retry">Retry raid</button>'}
              <button class="primary" data-action="finish">Return to world</button></div></div></div>`,
    );
  }
  const choices = Object.keys(TYPE).map(
    (t) =>
      `<button class="chip reward-choice legend-${t}" data-action="reward" data-id="${t}">${typeIcon(t)} ${TYPE[t].label}</button>`,
  );
  $('#rewardArea').innerHTML = rewardOpen
    ? `<p>Choose your level ${win ? b.boss.reward : 1} reward card:</p><div class="result-actions">${choices.join('')}</div>`
    : `<p role="status">${b.rewardClaimed ? 'Reward collected!' : 'Daily reward already collected.'}</p>`;
  for (const button of $('#battleOutcome').querySelectorAll('.outcome-actions button')) {
    button.disabled = rewardOpen;
  }
}

function claimReward(type) {
  if (!battle?.result || !TYPE[type] || battle.rewardClaimed) return;
  if (state.rewards[battle.boss.id] === today()) return;
  const level = battle.result === 'win' ? battle.boss.reward : 1;
  addCard(BASIC.find((c) => c.type === type).name, level);
  state.rewards[battle.boss.id] = today();
  battle.rewardClaimed = true;
  storeRaid();
  refreshHud();
  resultScreen();
  toast('Raid reward collected!');
}

function retry() {
  if (!battle?.result) return;
  const { id } = battle.boss;
  abandonRaid();
  close();
  startFight(id);
}

export const actions = {
  bosses: bossList,
  fight: startFight,
  'play-card': togglePick,
  'auto-play': pickForMe,
  resolve: playTurn,
  reward: claimReward,
  retry,
  finish() {
    abandonRaid();
    close();
  },
};
