// "How to play" slides for every mode: shown the first time a player opens that mode (and from the
// "?" button in the game, and "How to play" in the menu). Texts live in i18n (tut* keys); each slide
// can have a small picture (demo) drawn by components/Tutorial.jsx. No dependencies.

export const TUTORIAL_MODES = ['classic', 'mix', 'meaning', 'idiom', 'proverb', 'opponent', 'liar', 'letters', 'grid', 'tornado', 'wordcalc'];

export const TUTORIALS = {
  classic: [
    { title: 'tutClassic1T', text: 'tutClassic1', demo: { type: 'tiles', word: 'tutDemoGuess', pattern: 'gybbg' } },
    { title: 'tutClassic2T', text: 'tutClassic2', demo: { type: 'legend' } },
    { title: 'tutClassic3T', text: 'tutClassic3', demo: { type: 'tiles', word: 'tutDemoWord', pattern: 'ggggg' } },
  ],
  mix: [
    { title: 'tutMix1T', text: 'tutMix1', demo: { type: 'lengths' } },
    { title: 'tutClassic2T', text: 'tutClassic2', demo: { type: 'legend' } },
  ],
  meaning: [
    { title: 'tutMeaning1T', text: 'tutMeaning1', demo: { type: 'clue', label: 'tutMeaningLabel', clue: 'tutMeaningClue', letters: 'tutMeaningAnswer' } },
    { title: 'tutMeaning2T', text: 'tutMeaning2', demo: { type: 'hint', word: 'tutMeaningAnswer', shown: [1] } },
    { title: 'tutMeaning3T', text: 'tutMeaning3' },
  ],
  idiom: [
    { title: 'tutIdiom1T', text: 'tutIdiom1', demo: { type: 'phrase', phrase: 'tutIdiomPhrase', meaning: 'tutIdiomMeaning' } },
    { title: 'tutMeaning2T', text: 'tutMeaning2', demo: { type: 'hint', word: 'tutIdiomAnswer', shown: [0] } },
  ],
  proverb: [
    { title: 'tutProverb1T', text: 'tutProverb1', demo: { type: 'phrase', phrase: 'tutProverbPhrase', meaning: 'tutProverbMeaning' } },
    { title: 'tutMeaning2T', text: 'tutMeaning2', demo: { type: 'hint', word: 'tutProverbAnswer', shown: [2] } },
  ],
  opponent: [
    { title: 'tutOpponent1T', text: 'tutOpponent1', demo: { type: 'tiles', word: 'tutDemoWord', pattern: 'nnnnn' } },
    { title: 'tutOpponent2T', text: 'tutOpponent2', demo: { type: 'tiles', word: 'tutDemoGuess', pattern: 'gybbg' } },
    { title: 'tutOpponent3T', text: 'tutOpponent3' },
  ],
  liar: [
    { title: 'tutLiar1T', text: 'tutLiar1', demo: { type: 'roles' } },
    { title: 'tutLiar2T', text: 'tutLiar2', demo: { type: 'chat' } },
    { title: 'tutLiar3T', text: 'tutLiar3' },
  ],
  grid: [
    { title: 'tutGrid1T', text: 'tutGrid1', demo: { type: 'grid', words: 'tutGridDemo' } },
    { title: 'tutGrid2T', text: 'tutGrid2' },
  ],
  tornado: [
    { title: 'tutTornado1T', text: 'tutTornado1', demo: { type: 'rules' } },
    { title: 'tutTornado2T', text: 'tutTornado2' },
  ],
  wordcalc: [
    { title: 'tutWordcalc1T', text: 'tutWordcalc1', demo: { type: 'letters', letters: 'tutDemoWordcalc' } },
    { title: 'tutWordcalc2T', text: 'tutWordcalc2', demo: { type: 'calc' } },
    { title: 'tutWordcalc3T', text: 'tutWordcalc3' },
  ],
  letters: [
    { title: 'tutLetters1T', text: 'tutLetters1', demo: { type: 'letters', letters: 'tutDemoLetters' } },
    { title: 'tutLetters2T', text: 'tutLetters2' },
  ],
};

/** The tutorial of a game: Karışık (classic with length 0) has its own. */
export function tutorialModeOf(mode, length) {
  if (mode === 'classic' && Number(length) === 0) return 'mix';
  return TUTORIAL_MODES.includes(mode) ? mode : 'classic';
}

export const TUTORIAL_TITLE = {
  classic: 'boardClassic',
  mix: 'labelClassicMixShort',
  meaning: 'boardMeaning',
  idiom: 'boardIdiom',
  proverb: 'boardProverb',
  opponent: 'boardOpponent',
  liar: 'boardLiar',
  letters: 'boardLetters',
  grid: 'gridTitle',
  tornado: 'tornadoTitle',
  wordcalc: 'wordcalcTitle',
};
