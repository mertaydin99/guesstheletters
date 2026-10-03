// Words that make poor secret words: grammar words (what, they, from …) in every language, and in
// English past-tense forms (went, took, arrived …). Only secret words are filtered — they are still
// accepted as guesses. No dependencies (scripts + tests). Secret words are 4–8 letters, so shorter
// grammar words aren't listed.

const LIST = {
  en: `about above across after again against along also although among another anybody anyone anything anyway
    anywhere around because before behind being below beneath beside besides between beyond cannot could does
    doing during each either else enough every everybody everyone everything everywhere from have having hence
    here hers herself himself however into itself many maybe more most much myself neither nobody none nothing
    nowhere often only onto other others ought ours ourselves perhaps quite rather same shall should since some
    somebody someone something somewhere such than that their theirs them themselves then there thereby therefore
    these they this those though through throughout thus till toward towards under unless until unto upon very
    were what whatever when whence whenever where whereas wherever whether which whichever while whom whomever
    whose whoever with within without would your yours yourself yourselves been were wasn weren isnt arent didnt
    doesnt dont wont cant couldnt wouldnt shouldnt hath doth thee thou thine thyself whilst amongst amid`,
  tr: `ancak bazen belki bile birçok birisi biri bize bizi bizim bunlar bunu bunun burada buraya çünkü daha diye
    eğer fakat gibi hangi hangisi hatta hem hemen henüz için ile işte kadar kendi kendine kendisi kimse lakin nasıl
    neden nereye nerede niçin niye onlar onların onları onun orada oraya öyle sanki şimdi şöyle şunlar şunu siz
    sizin sizi sonra şayet tabii üzere veya veyahut yani yine zaten bunca şunca onca nice herkes hiçbir herhangi
    birkaç bazı bütün tüm hepsi rağmen dolayı karşın göre beri önce böyle`,
  de: `aber alle allem allen aller alles also anderer andere anderen auch auf aus außer bevor bisher damit dann
    darum dass deine deinen deiner denn deren dessen diese diesem diesen dieser dieses doch dort durch eine einem
    einen einer eines etwas euch euer eure gegen haben hatte hätte ihnen ihrer ihre ihren ihrem immer indem jede
    jedem jeden jeder jedes jemand jene jener jetzt kann keine keinen keiner können konnte manche mehr meine
    meinem meinen meiner mich mir muss müssen nach nicht nichts noch nun oder ohne schon sehr sein seine seinem
    seinen seiner sich sind solche sollte sondern über unser unsere unter viel vielleicht vom von vor während warum
    weil welche welchem welchen welcher welches wenn werden wieder wird wurde würde zwischen dieser woher wohin`,
  fr: `alors aucun aucune aussi autre autres avant avec avoir beaucoup cela celle celles celui ceux chacun chaque
    comme comment dans depuis donc dont elle elles encore entre être leur leurs lorsque mais même mêmes moins notre
    nous parce parmi pendant peut plus plusieurs pour pourquoi quand quel quelle quelles quels quelque quelques
    quoi sans selon sinon sont sous surtout tandis toujours tous tout toute toutes très vers votre vous déjà ainsi
    puis voici voilà jamais rien personne celui-ci`,
  es: `ahora algo alguien algún alguna algunas alguno algunos ante antes aquel aquella aquellas aquellos aquí bajo
    cada como cómo con contra cual cuál cuales cuando cuándo cuanto desde donde dónde durante ella ellas ellos entre
    esta estas este esto estos hacia hasta mientras mucho muchos nada nadie ningún ninguna ninguno nosotros nuestra
    nuestro otra otras otro otros para pero porque quien quién quienes siempre sino sobre también tanto todavía
    toda todas todo todos usted ustedes vosotros vuestra vuestro según aunque entonces luego además`,
  it: `alcuni alcuna alcuno allora altra altre altri altro ancora anche attraverso avere benché ciascuno come
    comunque contro cosa dalla dalle dallo dentro dopo dove dunque durante essere fino fuori invece loro mentre
    molto nella nelle nello nessuno niente nostra nostro ogni oppure perché però piuttosto poiché presso qualche
    quale quando quanto quella quelle quelli quello questa queste questi questo sempre senza sopra sotto stessa
    stesso subito tanto tutta tutte tutti tutto verso vostra vostro sebbene secondo quindi`,
};

// English past tense / past participle forms (irregular); regular -ed forms are left out when the
// English lists are built (see data/en/blocklist.txt).
const EN_PAST = `arose arisen awoke awoken beaten became begat began begun blew blown bought bred broke broken brought
  built burnt came caught chose chosen clad clung crept dealt done drank drawn dreamt drew driven drove eaten fallen
  fled flew flown flung forbade forgave forgiven forgot forgotten forsook forsaken fought froze frozen gave given gone
  gotten grew grown heard held hewn hidden hung knelt knew known laid lain leapt learnt lent lost made meant mown
  overcame overdid overdone overrun paid proven rang ridden risen rode sang sank seen sent sewn shaken shone shook
  shown shrank shrunk slept slid slung sold sought sown sped spelt spent spoke spoken spun stole stolen stood
  struck strung stuck stung stunk sung sunk swam swept swollen swore sworn swung taken taught tore torn thought threw
  thrown told took trod undone wept went withdrew withheld woke woken wore worn woven wrote written wrung wrought said`;

const SETS = Object.fromEntries(
  Object.entries(LIST).map(([lang, text]) => [lang, new Set(text.split(/\s+/).filter(Boolean))]),
);
for (const w of EN_PAST.split(/\s+/).filter(Boolean)) SETS.en.add(w);

/** Is this (normalized, lower-case) word a grammar word (or, in English, a past form)? */
export function isFunctionWord(word, lang) {
  return Boolean(SETS[lang]?.has(String(word ?? '')));
}
