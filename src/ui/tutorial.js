import { makeCard, fuse, TYPE } from '../game/engine.js';
import { art, model } from './assets.js';
import { icon, toast, typeIcon } from './dom.js';

// Scripted, replayable practice session. It never modifies an active raid.
export const PRACTICE = [
  { names: ['Pen', 'Scissors', 'Glass', 'Mug'], type: 'attack', intent: 4 },
  { names: ['Pencil', 'Pen', 'Glass', 'Mug'], type: 'shield', intent: 8 },
  { names: ['Pen', 'Scissors', 'Glass', 'Water bottle'], type: 'attack', intent: 4 },
];
export function practiceTurn(turn, picked, hp, bossHP) {
  const spec = PRACTICE[turn];
  if (!spec || picked.length !== 2 || !picked.every((c) => c.values[spec.type])) return null;
  const values = { attack: 0, shield: 0, heal: 0 };
  for (const t in values)
    values[t] =
      picked.reduce((sum, c) => sum + (c.values[t] || 0), 0) + (picked.every((c) => c.values[t]) ? 2 : 0);
  const remaining = Math.max(0, bossHP - values.attack);
  return {
    hp: Math.max(
      1,
      Math.min(20, hp + values.heal) - (remaining ? Math.max(0, spec.intent - values.shield) : 0),
    ),
    bossHP: remaining,
    values,
  };
}
const lines = {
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
    'Free eight areas. Silk Board comes last.',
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
if ('speechSynthesis' in globalThis) speechSynthesis.getVoices(); // starts loading the voice list
const newState = () => ({ step: 0, hp: 20, bossHP: 14, lang: 'en' });
export function initTutorial({ getState, saveState, cardHTML, finish, lock }) {
  const root = document.querySelector('#tutorial');
  let t = null,
    hand = [],
    chosen = [],
    fuseSelected = [],
    hintTimer = null,
    open = false,
    feedback = '';
  const stageNames = [
    'Welcome',
    'Collect',
    'Attack',
    'Defend',
    'Finish',
    'Reward',
    'Fuse',
    'Explore',
    'Collect',
    'Ready',
  ];
  const label = (c) =>
    Object.entries(c.values)
      .map(([k, v]) => typeIcon(k) + ' ' + v + ' ' + TYPE[k].label)
      .join(' · ');
  const persist = () => {
    getState().tutorial = t;
    saveState();
  };
  function start(replay = false) {
    t = replay ? newState() : getState().tutorial || newState();
    if (!Number.isInteger(t.step) || t.step < 0 || t.step > 9) t = newState();
    chosen = [];
    fuseSelected = [];
    feedback = '';
    open = true;
    root.hidden = false;
    lock(true);
    render();
    persist();
  }
  function stop(completed) {
    clearTimeout(hintTimer);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    open = false;
    root.hidden = true;
    lock(false);
    finish(completed);
    t = null;
  }
  function advance() {
    t.step++;
    chosen = [];
    fuseSelected = [];
    feedback = '';
    persist();
    render();
  }
  function speech() {
    if (!('speechSynthesis' in window)) return;
    // Some browsers send text to an online voice. Use only voices installed on this device.
    const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith(t.lang));
    if (!voice) return toast('This device has no offline voice for this language.');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(lines[t.lang][t.step]);
    u.voice = voice;
    u.lang = voice.lang;
    speechSynthesis.speak(u);
  }
  function render() {
    clearTimeout(hintTimer);
    const step = t.step,
      battle = step >= 2 && step <= 4;
    root.className =
      'tutorial stage-' + step + (battle ? ' practice-battle' : '') + (step < 5 ? ' jammed' : '');
    let body = '';
    if (step === 0)
      body =
        '<div class="welcome-copy"><div class="welcome-logo">BANGALORE<br><em>RAID</em></div><p class="welcome-tag">Your city needs you.</p><button class="primary giant" data-t="next">Start adventure <span>' +
        icon('bolt') +
        '</span></button></div><div class="intro-character">' +
        model('boss_auto_no') +
        '</div>';
    if (step === 1)
      body =
        '<div class="tutorial-pickup"><button class="pickup-orb pulse-target" data-t="next" aria-label="Collect Pen"><span class="pickup-model">' +
        model('Pen') +
        '</span><b>Pen</b><small>' +
        typeIcon('attack') +
        ' Attack 3</small></button><div class="pickup-platform"></div></div>';
    if (battle) {
      const spec = PRACTICE[step - 2];
      if (hand.length !== 4 || hand[0].lessonStep !== step) {
        hand = spec.names.map((n) => ({ ...makeCard(n), lessonStep: step }));
        chosen = [];
      }
      const correct =
        chosen.length === 2 && chosen.every((id) => hand.find((c) => c.id === id)?.values[spec.type]);
      body =
        '<div class="practice-content"><div class="practice-status"><div><strong>' +
        typeIcon('heal') +
        ' You · ' +
        t.hp +
        '/20 HP</strong><div class="practice-hp"><i style="width:' +
        t.hp * 5 +
        '%"></i></div></div><div><strong>' +
        icon('printer') +
        ' Tiny Paper Jam · ' +
        t.bossHP +
        '/14 HP</strong><div class="practice-hp enemy"><i style="width:' +
        (t.bossHP / 14) * 100 +
        '%"></i></div></div></div><div class="practice-monster"><span class="practice-model">' +
        model('boss_paper_jam') +
        '</span><div class="intent-pill">⚠ Next hit: ' +
        spec.intent +
        '</div></div><div class="practice-deck"><div class="practice-row"><b>Choose 2 cards</b><span>' +
        chosen.length +
        ' / 2</span></div><div class="practice-hand">' +
        hand
          .map(
            (c) =>
              '<div class="' +
              (c.values[spec.type] ? 'lesson-target' : '') +
              '">' +
              cardHTML(c, 'tutorial-card', chosen.includes(c.id)).replace(
                'data-action="tutorial-card"',
                'data-t="card"',
              ) +
              '</div>',
          )
          .join('') +
        '</div><div class="practice-row"><span class="feedback" aria-live="polite">' +
        (feedback ||
          (correct ? '✓ ' + (spec.type === 'attack' ? '8 damage' : '8 block') + ' · +2 match bonus' : '')) +
        '</span><button class="primary" data-t="auto" title="Select recommended cards">Pick for me</button><button class="primary turn-play pulse-target" data-t="play" ' +
        (chosen.length !== 2 ? 'disabled' : '') +
        '>Play 2 cards</button></div></div></div>';
    }
    if (step === 5)
      body =
        '<div class="tutorial-pickup"><div class="victory-character">' +
        model('raider', 'Cheer') +
        '</div><div class="victory-ribbon">STREET FREED!</div><button class="pickup-orb pulse-target" data-t="next" aria-label="Collect Pencil"><span class="pickup-model">' +
        model('Pencil') +
        '</span><b>Pencil</b><small>' +
        typeIcon('attack') +
        ' Attack 3</small></button><div class="pickup-platform"></div></div>';
    if (step === 6) {
      const a = makeCard('Pen'),
        b = makeCard('Pencil'),
        c = fuse(a, b);
      body =
        '<div class="tutorial-fusion"><div class="fusion-rack"><button class="practice-fuse-card ' +
        (fuseSelected.includes('pen') ? 'chosen' : '') +
        '" draggable="true" data-fuse="pen" data-t="fuse-card"><span class="fuse-art">' +
        art('Pen') +
        '</span><b>Pen</b><small>' +
        typeIcon('attack') +
        ' Attack 3</small></button><span>+</span><button class="practice-fuse-card ' +
        (fuseSelected.includes('pencil') ? 'chosen' : '') +
        '" draggable="true" data-fuse="pencil" data-t="fuse-card"><span class="fuse-art">' +
        art('Pencil') +
        '</span><b>Pencil</b><small>' +
        typeIcon('attack') +
        ' Attack 3</small></button><span>=</span><div class="practice-fuse-card result-preview"><span class="fuse-art">' +
        art('Pen') +
        '</span><b>' +
        c.name +
        '</b><small>' +
        label(c) +
        '</small><small>Level 2</small></div></div><button class="primary giant pulse-target" data-t="fuse" ' +
        (fuseSelected.length === 2 ? '' : 'disabled') +
        '>Fuse cards</button><p class="fuse-note">Drag together or tap both cards.</p></div>';
    }
    if (step === 7)
      body =
        '<div class="tutorial-pickup location-lesson"><div class="location-raider">' +
        model('raider', 'Walk') +
        '</div><div class="location-consent"><h2>Walk the city?</h2><p>Click a road or use the arrow keys. Bots race you for loot and bosses. Everything runs offline.</p><button class="primary giant" data-t="next">Start walking</button></div></div>';
    if (step === 8)
      body =
        '<div class="tutorial-pickup"><div class="coffee-stall">' +
        model('tea_stall') +
        '</div><button class="pickup-orb heal pulse-target" data-t="next" aria-label="Collect Filter coffee"><span class="pickup-model">' +
        model('Filter coffee') +
        '</span><b>Filter Coffee</b><small>' +
        typeIcon('heal') +
        ' Heal 2</small></button><div class="pickup-platform"></div></div>';
    if (step === 9)
      body =
        '<div class="tutorial-pickup goal-scene"><div class="victory-ribbon">RAIDER READY!</div><div class="goal-boss">' +
        model('boss_silk_board_jam') +
        '</div><div class="goal-ladder" aria-label="City roadmap, eight areas planned">' +
        Array.from(
          { length: 8 },
          (_, i) =>
            '<span class="' +
            (i === 0 ? 'cleared' : i === 7 ? 'final' : '') +
            '">' +
            (i === 0 ? '✓' : i === 7 ? '★' : i + 1) +
            '</span>',
        ).join('') +
        '</div><div class="reward-preview"><span>' +
        typeIcon('attack') +
        ' Twin Quill · Attack 7</span><span>' +
        typeIcon('heal') +
        ' Filter Coffee · Heal 2</span></div><button class="primary giant pulse-target" data-t="finish">Enter Bangalore</button></div>';
    root.innerHTML =
      '<div class="tutorial-top"><div class="tutorial-progress" aria-label="Tutorial step ' +
      (step + 1) +
      ' of 10"><span>' +
      stageNames[step] +
      ' · ' +
      (step + 1) +
      '/10</span><div>' +
      stageNames.map((_, i) => '<i class="' + (i <= step ? 'lit' : '') + '"></i>').join('') +
      '</div></div><div class="tutorial-utilities"><select data-t-lang aria-label="Tutorial language"><option value="en" ' +
      (t.lang === 'en' ? 'selected' : '') +
      '>English</option><option value="kn" ' +
      (t.lang === 'kn' ? 'selected' : '') +
      '>ಕನ್ನಡ</option><option value="hi" ' +
      (t.lang === 'hi' ? 'selected' : '') +
      '>हिन्दी</option></select><button data-t="speech" aria-label="Read instruction aloud" title="Read instruction aloud">' +
      icon('speaker') +
      '</button><button data-t="skip">Skip</button></div></div><div class="tutorial-scene">' +
      body +
      '</div><div class="coach" role="status"><div class="coach-icon">' +
      art('raider', '⚡') +
      '</div><div><small>YOUR GUIDE</small><strong>' +
      lines[t.lang][step] +
      '</strong></div></div>';
    hintTimer = setTimeout(() => root.classList.add('hinting'), 3000);
  }
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-t-lang]') && t) {
      t.lang = e.target.value;
      persist();
      render();
    }
  });
  root.addEventListener('click', (e) => {
    const button = e.target.closest('[data-t]');
    if (!button || button.disabled || !open) return;
    const a = button.dataset.t;
    if (a === 'skip') {
      if (t.step < 7) {
        t.step = 7;
        chosen = [];
        fuseSelected = [];
        feedback = '';
        persist();
        render();
        return;
      }
      return stop(false);
    }
    if (a === 'finish') return stop(true);
    if (a === 'speech') return speech();
    if (a === 'next') return advance();
    if (a === 'card') {
      let id = button.dataset.id;
      chosen = chosen.includes(id)
        ? chosen.filter((x) => x !== id)
        : chosen.length < 2
          ? [...chosen, id]
          : [chosen[1], id];
      feedback = '';
      render();
    }
    if (a === 'auto') {
      chosen = hand
        .filter((c) => c.values[PRACTICE[t.step - 2].type])
        .slice(0, 2)
        .map((c) => c.id);
      feedback = '';
      render();
    }
    if (a === 'play') {
      const result = practiceTurn(
        t.step - 2,
        chosen.map((id) => hand.find((c) => c.id === id)),
        t.hp,
        t.bossHP,
      );
      if (!result) {
        feedback = 'Try the highlighted matching cards.';
        render();
        return;
      }
      t.hp = result.hp;
      t.bossHP = result.bossHP;
      advance();
    }
    if (a === 'fuse-card') {
      const id = button.dataset.fuse;
      fuseSelected = fuseSelected.includes(id) ? fuseSelected.filter((x) => x !== id) : [...fuseSelected, id];
      render();
    }
    if (a === 'fuse' && fuseSelected.length === 2) advance();
  });
  root.addEventListener('dragstart', (e) => {
    const el = e.target.closest('[data-fuse]');
    if (el) e.dataTransfer.setData('text/plain', el.dataset.fuse);
  });
  root.addEventListener('dragover', (e) => {
    if (e.target.closest('[data-fuse]')) e.preventDefault();
  });
  root.addEventListener('drop', (e) => {
    let el = e.target.closest('[data-fuse]');
    if (
      el &&
      e.dataTransfer.getData('text/plain') &&
      e.dataTransfer.getData('text/plain') !== el.dataset.fuse
    ) {
      e.preventDefault();
      fuseSelected = ['pen', 'pencil'];
      advance();
    }
  });
  return { start, isOpen: () => open };
}
