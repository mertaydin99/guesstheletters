import test from 'node:test';
import assert from 'node:assert/strict';
import { censorText, hasProfanity, isOffensiveUsername, isOffensiveWord } from '../lib/profanity.js';

test('chat: swear words become asterisks, in every language', () => {
  assert.equal(censorText('siktir git', 'tr'), '****** git');
  assert.equal(censorText('what the fuuuck', 'en'), 'what the ******');
  assert.equal(censorText('sh1t happens', 'en'), '**** happens');
  assert.equal(censorText('f*ck this', 'en'), '**** this');
  assert.equal(censorText('du Arschloch', 'de'), 'du *********');
  assert.equal(censorText('putain de merde', 'fr'), '****** de *****');
  assert.equal(censorText('eres un pendejo', 'es'), 'eres un *******');
  assert.equal(censorText('vaffanculo', 'it'), '**********');
});

test('chat: tricks are caught', () => {
  assert.equal(censorText('s.i.k.t.i.r', 'tr'), '*.*.*.*.*.*');
  assert.equal(censorText('f u c k you', 'en'), '* * * * you');
  assert.equal(censorText('AMK', 'tr'), '***');
  assert.ok(hasProfanity('$hit', 'en'));
});

test('chat: normal words stay (no false alarms)', () => {
  for (const [lang, text] of [
    ['tr', 'Bu çok sıkıcı, sık sık oluyor'],
    ['tr', 'götürmek, amca, sikke'],
    ['en', 'Classic assessment, great pic, I got it'],
    ['en', 'The Niger river, Scunthorpe'],
    ['de', 'Ich esse gern Fisch'],
    ['fr', 'un cône de glace, un conte'],
    ['es', 'con mi amigo, gato negro, un cono'],
    ['it', 'un gatto nero, passo pedonale'],
  ]) {
    assert.equal(censorText(text, lang), text, `${lang}: ${text}`);
  }
});

test('words that are only bad in one language are only censored in that language', () => {
  assert.equal(censorText('nice pic', 'en'), 'nice pic');
  assert.equal(censorText('piç', 'tr'), '***');
  assert.equal(censorText('con leche', 'es'), 'con leche');
  assert.equal(censorText('quel con', 'fr'), 'quel ***');
});

test('usernames', () => {
  for (const bad of ['xXfuckXx', 'BigShit', 'orospu_cocugu', 'mr.sh1t', 'Putain', 'admin', 'Moderator', 'fuuuckboy']) {
    assert.ok(isOffensiveUsername(bad), bad);
  }
  for (const ok of ['mert', 'Stamina99', 'classic_player', 'ScunthorpeFan', 'oynayarak', 'Niger', 'SıkıntıYok', 'reputation', 'pic_lover']) {
    assert.ok(!isOffensiveUsername(ok), ok);
  }
});

test('secret words', () => {
  assert.ok(isOffensiveWord('merde', 'fr'));
  assert.ok(isOffensiveWord('göt', 'tr'));
  assert.ok(!isOffensiveWord('götür', 'tr'));
  assert.ok(!isOffensiveWord('sıkı', 'tr'));
  assert.ok(!isOffensiveWord('plage', 'fr'));
});
