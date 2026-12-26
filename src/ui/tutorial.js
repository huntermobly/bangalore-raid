// The first-visit lesson: ten short, scripted steps. It never touches a real raid.
import { BOSSES, MAX_HP, TYPES, fuse, makeCard, pairValues } from '../game/engine.js';
import { state, save, addCard } from '../state.js';
import { art, model } from './assets.js';
import { cardHTML, markSelected } from './cards.js';
import { close } from './dialog.js';
import { $, icon, toast, typeIcon } from './dom.js';
import { refreshHud } from './hud.js';

export const lesson = { open: false };

const BOSS_HP = 14;
const HINT_AFTER_MS = 3000;
const LANGUAGES = { en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी' };
// In a practice step, `use` is the type of card the player should pick two of.
const STEPS = [
  { name: 'Welcome', scene: welcome },
  { name: 'Collect', scene: () => pickup('Pen') },
  { name: 'Attack', scene: practice, cards: ['Pen', 'Scissors', 'Glass', 'Mug'], use: 'attack', hit: 4 },
  { name: 'Defend', scene: practice, cards: ['Pencil', 'Pen', 'Glass', 'Mug'], use: 'shield', hit: 8 },
  { name: 'Finish', scene: practice, cards: ['Pen', 'Scissors', 'Glass', 'Water bottle'], use: 'attack', hit: 4 },
  { name: 'Reward', scene: () => pickup('Pencil', streetFreed()) },
  { name: 'Fuse', scene: fusionTable },
  { name: 'Explore', scene: explore },
  { name: 'Collect', scene: () => pickup('Filter coffee', `<div class="coffee-stall">${model('tea_stall')}</div>`) },
  { name: 'Ready', scene: ready },
];
const LINES = {
  en: [
    'Bosses have jammed Bangalore. Take it back!',
    'Everyday things became fighters. Tap the pen.',
    'Pick two swords. Matching types add +2.',
    'It hits for 8. Pick two shields.',
    'Finish it! Pick two attack cards.',
    'You freed this street. Collect your pencil.',
    'Combine pen and pencil to make Twin Quill.',
    'Walk the roads. Bots race you for loot.',
    'Something smells good. Tap the coffee.',
    'Beat the four street bosses. Silk Board comes last.',
  ],
  kn: [
    'ಬಾಸ್‌ಗಳು ಬೆಂಗಳೂರನ್ನು ತಡೆದಿದ್ದಾರೆ. ನಗರವನ್ನು ಮರಳಿ ಪಡೆಯಿರಿ!',
    'ದಿನನಿತ್ಯದ ವಸ್ತುಗಳು ಯೋಧರು. ಪೆನ್ ಟ್ಯಾಪ್ ಮಾಡಿ.',
    'ಎರಡು ಕತ್ತಿಗಳನ್ನು ಆರಿಸಿ. ಒಂದೇ ಪ್ರಕಾರಕ್ಕೆ +2.',
    'ಬಾಸ್ 8 ಹೊಡೆಯುತ್ತದೆ. ಎರಡು ಗುರಾಣಿಗಳನ್ನು ಆರಿಸಿ.',
    'ಎರಡು ದಾಳಿ ಕಾರ್ಡ್‌ಗಳನ್ನು ಆರಿಸಿ!',
    'ನೀವು ಬೀದಿಯನ್ನು ಮುಕ್ತಗೊಳಿಸಿದ್ದೀರಿ. ಪೆನ್ಸಿಲ್ ಸಂಗ್ರಹಿಸಿ.',
    'ಪೆನ್ ಮತ್ತು ಪೆನ್ಸಿಲ್ ಸೇರಿಸಿ ಟ್ವಿನ್ ಕ್ವಿಲ್ ಮಾಡಿ.',
    'ರಸ್ತೆಗಳಲ್ಲಿ ನಡೆಯಿರಿ. ಬಾಟ್‌ಗಳು ವಸ್ತುಗಳಿಗಾಗಿ ಸ್ಪರ್ಧಿಸುತ್ತವೆ.',
    'ಕಾಫಿ ಟ್ಯಾಪ್ ಮಾಡಿ.',
    'ನೀವು ಸಿದ್ಧ! ನಗರವನ್ನು ಮುಕ್ತಗೊಳಿಸಿ!',
  ],
  hi: [
    'बॉस ने बेंगलुरु रोक दिया। शहर बचाओ!',
    'रोज़मर्रा की चीज़ें योद्धा बनीं। पेन दबाओ।',
    'दो तलवारें चुनो। समान प्रकार पर +2।',
    'बॉस 8 मारेगा। दो ढाल चुनो।',
    'दो अटैक कार्ड चुनकर जीत लो!',
    'सड़क आज़ाद हुई। पेंसिल इकट्ठी करो।',
    'पेन और पेंसिल मिलाकर ट्विन क्विल बनाओ।',
    'सड़कों पर चलो। बॉट भी चीज़ें इकट्ठी करते हैं।',
    'कॉफ़ी की खुशबू! कॉफ़ी दबाओ।',
    'तुम तैयार हो। शहर आज़ाद करो!',
  ],
};
const canSpeak = 'speechSynthesis' in window;
if (canSpeak) speechSynthesis.getVoices(); // starts loading the voice list

const root = $('#tutorial');
let t = null; // saved progress: { step, hp, bossHP, lang }
let hand = []; // the cards of a practice step
let chosen = []; // ids of the chosen cards, or names on the fusion table
let hintTimer = 0;

const twinQuill = () => fuse(makeCard('Pen'), makeCard('Pencil'));
// "Attack 7" with its icon, for a card with one type.
function power(card) {
  const [[type, value]] = Object.entries(card.values);
  return `${typeIcon(type)} ${TYPES[type]} ${value}`;
}

// ---- Opening, moving on and leaving ----------------------------------------

export function startLesson(replay = false) {
  const saved = replay ? null : state.tutorial;
  t = STEPS[saved?.step] ? saved : { step: 0, hp: MAX_HP, bossHP: BOSS_HP, lang: 'en' };
  close();
  $('#app').inert = true;
  lesson.open = true;
  root.hidden = false;
  showStep();
}

function next() {
  t.step++;
  showStep();
}

function leave(completed) {
  clearTimeout(hintTimer);
  if (canSpeak) speechSynthesis.cancel();
  lesson.open = false;
  root.hidden = true;
  root.replaceChildren();
  $('#app').inert = false;
  if (!state.tutorialDone) {
    giveCards();
    toast(
      completed
        ? 'Training complete! Twin Quill and Filter coffee added.'
        : 'Welcome to Bangalore! Your starter cards are ready.',
    );
  } else if (completed) toast('Training complete!');
  state.tutorialDone = true;
  delete state.tutorial;
  refreshHud();
}

function giveCards() {
  const quill = twinQuill();
  state.cards.push(quill);
  const coffee = addCard('Filter coffee');
  // A player who has not touched their deck yet gets the new cards swapped in.
  if (state.wins || state.fusions || state.collected || state.deck.length !== 8) return;
  for (const [type, card] of [
    ['attack', quill],
    ['heal', coffee],
  ]) {
    const slot = state.deck.findIndex((id) => state.cards.find((c) => c.id === id)?.values[type]);
    if (slot >= 0) state.deck[slot] = card.id;
  }
}

// ---- Scenes ----------------------------------------------------------------

function showStep() {
  const { step, lang } = t;
  const { name, scene, cards } = STEPS[step];
  hand = (cards || []).map((item) => makeCard(item));
  chosen = [];
  root.className = `tutorial stage-${step} ${cards ? 'practice-battle' : ''} ${step < 5 ? 'jammed' : ''}`;
  root.innerHTML = `<div class="tutorial-top">
      <div class="tutorial-progress" aria-label="Lesson step ${step + 1} of ${STEPS.length}">
        <span>${name} · ${step + 1}/${STEPS.length}</span>
        <div>${STEPS.map((_, i) => `<i class="${i <= step ? 'lit' : ''}"></i>`).join('')}</div></div>
      <div class="tutorial-utilities">
        <select id="lessonLanguage" aria-label="Lesson language">${Object.entries(LANGUAGES)
          .map(([id, label]) => `<option value="${id}" ${id === lang ? 'selected' : ''}>${label}</option>`)
          .join('')}</select>
        <button data-action="lesson-speak" aria-label="Read instruction aloud" title="Read instruction aloud">${icon('speaker')}</button>
        <button data-action="lesson-skip">Skip</button></div></div>
    <div class="tutorial-scene">${scene()}</div>
    <div class="coach"><div class="coach-icon">${art('raider')}</div>
      <div><small>YOUR GUIDE</small><strong id="lessonLine">${LINES[lang][step]}</strong></div></div>`;
  root.focus({ preventScroll: true });
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => root.classList.add('hinting'), HINT_AFTER_MS);
  state.tutorial = t;
  save();
}

function welcome() {
  return `<div class="welcome-copy"><div class="welcome-logo">BANGALORE<br><em>RAID</em></div>
      <p class="welcome-tag">Your city needs you.</p>
      <button class="primary giant" data-action="lesson-next">Start adventure <span>${icon('bolt')}</span></button></div>
    <div class="intro-character">${model('boss_auto_no')}</div>`;
}

function pickup(item, extra = '') {
  const card = makeCard(item);
  return `<div class="tutorial-pickup">${extra}
      <button class="pickup-orb pulse-target ${Object.keys(card.values)[0]}" data-action="lesson-next" aria-label="Collect ${item}">
        <span class="pickup-model">${model(item)}</span><b>${item}</b><small>${power(card)}</small></button>
      <div class="pickup-platform"></div></div>`;
}

const streetFreed = () =>
  `<div class="victory-character">${model('raider', 'Cheer')}</div><div class="victory-ribbon">STREET FREED!</div>`;

function explore() {
  return `<div class="tutorial-pickup"><div class="walk-raider">${model('raider', 'Walk')}</div>
    <div class="walk-card"><h2>Walk the city?</h2>
      <p>Click a road or use the arrow keys. Bots race you for loot and bosses. Everything runs offline.</p>
      <button class="primary giant" data-action="lesson-next">Start walking</button></div></div>`;
}

function ready() {
  const goals = BOSSES.map((boss, i) => `<span class="${boss.final ? 'final' : ''}">${boss.final ? '★' : i + 1}</span>`);
  const reward = `<div class="reward-preview"><span>${power(twinQuill())} · Twin Quill</span>
    <span>${power(makeCard('Filter coffee'))} · Filter coffee</span></div>`;
  return `<div class="tutorial-pickup goal-scene"><div class="victory-ribbon">RAIDER READY!</div>
      <div class="goal-boss">${model('boss_silk_board_jam')}</div>
      <div class="goal-ladder" role="img" aria-label="Four street bosses, then The Silk Board Jam">${goals.join('')}</div>
      ${state.tutorialDone ? '' : reward}
      <button class="primary giant pulse-target" data-action="lesson-finish">Enter Bangalore</button></div>`;
}

// ---- The practice raid -----------------------------------------------------

function practice() {
  const { use, hit } = STEPS[t.step];
  const health = (title, hp, max, side) => `<div><strong>${title} · ${hp}/${max} HP</strong>
    <div class="practice-hp ${side}"><i style="width:${(hp / max) * 100}%"></i></div></div>`;
  const cards = hand.map(
    (card) => `<div class="${card.values[use] ? 'lesson-target' : ''}">${cardHTML(card, 'lesson-card')}</div>`,
  );
  return `<div class="practice-content">
      <div class="practice-status">${health(`${typeIcon('heal')} You`, t.hp, MAX_HP, '')}
        ${health(`${icon('printer')} Tiny Paper Jam`, t.bossHP, BOSS_HP, 'enemy')}</div>
      <div class="practice-monster"><span class="practice-model">${model('boss_paper_jam')}</span>
        <div class="intent-pill">⚠ Next hit: ${hit}</div></div>
      <div class="practice-deck">
        <div class="practice-row"><b>Choose 2 cards</b><span id="lessonCount">0 / 2</span></div>
        <div class="practice-hand" id="lessonHand">${cards.join('')}</div>
        <div class="practice-row"><span class="feedback" id="lessonFeedback" aria-live="polite"></span>
          <button class="chip" data-action="lesson-auto">Pick for me</button>
          <button class="primary turn-play pulse-target" id="lessonPlay" data-action="lesson-play" disabled>Play 2 cards</button>
        </div></div></div>`;
}

const chosenCards = () => chosen.map((id) => hand.find((card) => card.id === id));
const rightChoice = () => {
  const { use } = STEPS[t.step];
  return chosen.length === 2 && chosenCards().every((card) => card.values[use]);
};

// Shows the choice in place, so the 3D boss does not start again and the focus stays on the card.
function choose(ids) {
  chosen = ids;
  markSelected($('#lessonHand'), chosen);
  $('#lessonCount').textContent = `${chosen.length} / 2`;
  $('#lessonPlay').disabled = chosen.length !== 2;
  const { attack, shield } = pairValues(chosenCards());
  const effect = STEPS[t.step].use === 'attack' ? `${attack} damage` : `${shield} block`;
  $('#lessonFeedback').textContent = rightChoice() ? `✓ ${effect} · +2 match bonus` : '';
}

function pickCard(id) {
  choose(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-2));
}

function pickForMe() {
  const { use } = STEPS[t.step];
  choose(
    hand
      .filter((card) => card.values[use])
      .slice(0, 2)
      .map((card) => card.id),
  );
}

function play() {
  if (!rightChoice()) {
    $('#lessonFeedback').textContent = 'Try the highlighted matching cards.';
    return;
  }
  const { attack, shield } = pairValues(chosenCards());
  t.bossHP = Math.max(0, t.bossHP - attack);
  if (t.bossHP) t.hp -= Math.max(0, STEPS[t.step].hit - shield);
  next();
}

// ---- The fusion lesson -----------------------------------------------------

function fusionTable() {
  const quill = twinQuill();
  const card = (item) => `<button class="practice-fuse-card" draggable="true" data-action="lesson-pair" data-id="${item}"
      aria-pressed="false"><span class="fuse-art">${art(item)}</span><b>${item}</b><small>${power(makeCard(item))}</small></button>`;
  return `<div class="tutorial-fusion">
      <div class="fusion-rack">${card('Pen')}<span>+</span>${card('Pencil')}<span>=</span>
        <div class="practice-fuse-card result-preview"><span class="fuse-art">${art(quill.name)}</span><b>${quill.name}</b>
          <small>${power(quill)}</small><small>Level ${quill.level}</small></div></div>
      <button class="primary giant pulse-target" id="lessonFuse" data-action="lesson-fuse" disabled>Fuse cards</button>
      <p class="fuse-note">Drag together or tap both cards.</p></div>`;
}

function pairCard(item) {
  chosen = chosen.includes(item) ? chosen.filter((x) => x !== item) : [...chosen, item];
  for (const button of root.querySelectorAll('[data-action="lesson-pair"]')) {
    const on = chosen.includes(button.dataset.id);
    button.classList.toggle('chosen', on);
    button.setAttribute('aria-pressed', String(on));
  }
  $('#lessonFuse').disabled = chosen.length !== 2;
}

const dragCard = (e) => e.target.closest('[data-action="lesson-pair"]');
root.addEventListener('dragstart', (e) => {
  const card = dragCard(e);
  if (card) e.dataTransfer.setData('text/plain', card.dataset.id);
});
root.addEventListener('dragover', (e) => {
  if (dragCard(e)) e.preventDefault();
});
root.addEventListener('drop', (e) => {
  const card = dragCard(e);
  const dropped = e.dataTransfer.getData('text/plain');
  if (!card || !['Pen', 'Pencil'].includes(dropped) || dropped === card.dataset.id) return;
  e.preventDefault();
  next();
});

// ---- Language and speech ---------------------------------------------------

root.addEventListener('change', (e) => {
  if (e.target.id !== 'lessonLanguage') return;
  t.lang = e.target.value;
  $('#lessonLine').textContent = LINES[t.lang][t.step];
  save();
});

function speak() {
  // Some browsers send text to an online voice. Use only voices installed on this device.
  const voice =
    canSpeak && speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith(t.lang));
  if (!voice) return toast('This device has no offline voice for this language.');
  speechSynthesis.cancel();
  const words = new SpeechSynthesisUtterance(LINES[t.lang][t.step]);
  words.voice = voice;
  words.lang = voice.lang;
  speechSynthesis.speak(words);
}

export const actions = {
  tutorial: () => startLesson(true),
  'lesson-next': next,
  'lesson-skip': () => leave(false),
  'lesson-finish': () => leave(true),
  'lesson-speak': speak,
  'lesson-card': pickCard,
  'lesson-auto': pickForMe,
  'lesson-play': play,
  'lesson-pair': pairCard,
  'lesson-fuse': next,
};
