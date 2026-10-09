// Kozmetikler: how the game looks and sounds for this player (only they see it). Five kinds, each with
// free choices and premium ones. On the website (desktop and mobile) all are open; in the Android app
// "Reklamları kaldır" (Google Play purchase) unlocks the premium ones. The choice is kept in a cookie (like the light/dark look, lib/theme.js), so the page
// comes from the server already in the chosen look, and set on <html data-tiles data-palette data-anim
// data-fx data-sound>. No dependencies (browser + server).

export const LOOK_COOKIE = 'kelime_look';

// Names: tr, en, de, fr, es, it
const n = (tr, en, de, fr, es, it) => ({ tr, en, de, fr, es, it });

export const COSMETICS = {
  // Letter cards on the board and the keyboard keys
  tiles: [
    { id: 'paper', free: true, name: n('Kâğıt', 'Paper', 'Papier', 'Papier', 'Papel', 'Carta') },
    { id: 'wood', name: n('Ahşap', 'Wood', 'Holz', 'Bois', 'Madera', 'Legno') },
    { id: 'marble', name: n('Mermer', 'Marble', 'Marmor', 'Marbre', 'Mármol', 'Marmo') },
    { id: 'iznik', name: n('İznik Çini', 'Iznik Tile', 'Iznik-Fliese', "Céramique d'Iznik", 'Azulejo de Iznik', 'Maiolica di Iznik') },
    { id: 'neon', name: n('Neon', 'Neon', 'Neon', 'Néon', 'Neón', 'Neon') },
    { id: 'velvet', name: n('Gece Kadifesi', 'Night Velvet', 'Nachtsamt', 'Velours de nuit', 'Terciopelo nocturno', 'Velluto notturno') },
    { id: 'slate', name: n('Kara Tahta', 'Chalkboard', 'Schultafel', 'Tableau noir', 'Pizarra', 'Lavagna') },
    { id: 'gold', name: n('Altın Varak', 'Gold Leaf', 'Blattgold', "Feuille d'or", 'Pan de oro', "Foglia d'oro") },
    { id: 'candy', name: n('Şekerleme', 'Candy', 'Bonbon', 'Bonbon', 'Caramelo', 'Caramella') },
  ],
  // Colours of right place / elsewhere / not in the word (the whole site)
  palette: [
    { id: 'classic', free: true, name: n('Klasik', 'Classic', 'Klassisch', 'Classique', 'Clásico', 'Classico'), colors: ['#2e7d6b', '#d49a2b', '#9c9181'] },
    { id: 'contrast', free: true, name: n('Yüksek kontrast', 'High contrast', 'Hoher Kontrast', 'Contraste élevé', 'Alto contraste', 'Alto contrasto'), colors: ['#e8711c', '#3d8fd6', '#7d7d7d'] },
    { id: 'ocean', name: n('Okyanus', 'Ocean', 'Ozean', 'Océan', 'Océano', 'Oceano'), colors: ['#1f6f9f', '#3fb3b0', '#8a98a3'] },
    { id: 'sunset', name: n('Gün Batımı', 'Sunset', 'Sonnenuntergang', 'Coucher de soleil', 'Atardecer', 'Tramonto'), colors: ['#d9534f', '#f0a43a', '#9b8a86'] },
    { id: 'forest', name: n('Orman', 'Forest', 'Wald', 'Forêt', 'Bosque', 'Foresta'), colors: ['#3f7d3a', '#b5a33a', '#8d8f7e'] },
    { id: 'tulip', name: n('Lale', 'Tulip', 'Tulpe', 'Tulipe', 'Tulipán', 'Tulipano'), colors: ['#c2185b', '#f48fb1', '#a19098'] },
    { id: 'lavender', name: n('Lavanta', 'Lavender', 'Lavendel', 'Lavande', 'Lavanda', 'Lavanda'), colors: ['#6a4c9c', '#b39ddb', '#98919f'] },
    { id: 'midnight', name: n('Gece Yarısı', 'Midnight', 'Mitternacht', 'Minuit', 'Medianoche', 'Mezzanotte'), colors: ['#283593', '#00acc1', '#6f7380'] },
  ],
  // How a guess turns over
  anim: [
    { id: 'flip', free: true, name: n('Döndür', 'Flip', 'Umdrehen', 'Retourner', 'Voltear', 'Girare') },
    { id: 'bounce', name: n('Zıpla', 'Bounce', 'Hüpfen', 'Rebond', 'Rebote', 'Rimbalzo') },
    { id: 'drop', name: n('Düş', 'Drop', 'Fallen', 'Chute', 'Caída', 'Caduta') },
    { id: 'pop', name: n('Patla', 'Pop', 'Plopp', 'Pop', 'Pop', 'Pop') },
    { id: 'spin', name: n('Takla', 'Somersault', 'Salto', 'Salto', 'Voltereta', 'Capriola') },
    { id: 'glow', name: n('Parılda', 'Glow', 'Glühen', 'Lueur', 'Brillo', 'Bagliore') },
  ],
  // Celebration when a word is found
  fx: [
    { id: 'none', free: true, name: n('Sade', 'Plain', 'Schlicht', 'Sobre', 'Sencillo', 'Semplice') },
    { id: 'confetti', name: n('Konfeti', 'Confetti', 'Konfetti', 'Confettis', 'Confeti', 'Coriandoli') },
    { id: 'fireworks', name: n('Havai Fişek', 'Fireworks', 'Feuerwerk', "Feu d'artifice", 'Fuegos artificiales', "Fuochi d'artificio") },
    { id: 'tulips', name: n('Lale Yağmuru', 'Tulip Rain', 'Tulpenregen', 'Pluie de tulipes', 'Lluvia de tulipanes', 'Pioggia di tulipani') },
    { id: 'stars', name: n('Yıldız Tozu', 'Stardust', 'Sternenstaub', "Poussière d'étoiles", 'Polvo de estrellas', 'Polvere di stelle') },
    { id: 'letters', name: n('Harf Yağmuru', 'Letter Rain', 'Buchstabenregen', 'Pluie de lettres', 'Lluvia de letras', 'Pioggia di lettere') },
    { id: 'bubbles', name: n('Baloncuk', 'Bubbles', 'Seifenblasen', 'Bulles', 'Burbujas', 'Bolle') },
  ],
  // Sound of the on-screen keys
  sound: [
    { id: 'off', free: true, name: n('Sessiz', 'Silent', 'Stumm', 'Muet', 'Silencio', 'Muto') },
    { id: 'typewriter', name: n('Daktilo', 'Typewriter', 'Schreibmaschine', 'Machine à écrire', 'Máquina de escribir', 'Macchina da scrivere') },
    { id: 'wood', name: n('Tahta Tık', 'Wood Knock', 'Holzklopfen', 'Toc de bois', 'Golpe de madera', 'Tocco di legno') },
    { id: 'bubble', name: n('Damla', 'Droplet', 'Tropfen', 'Goutte', 'Gota', 'Goccia') },
    { id: 'piano', name: n('Piyano', 'Piano', 'Klavier', 'Piano', 'Piano', 'Pianoforte') },
    { id: 'retro', name: n('Retro 8-bit', 'Retro 8-bit', 'Retro 8-Bit', 'Rétro 8 bits', 'Retro 8 bits', 'Retro 8 bit') },
  ],
};

export const COSMETIC_KINDS = Object.keys(COSMETICS);
export const DEFAULT_LOOK = Object.fromEntries(COSMETIC_KINDS.map((k) => [k, COSMETICS[k][0].id]));

/** How many premium cosmetics "Reklamları kaldır" unlocks. */
export const PREMIUM_COUNT = COSMETIC_KINDS.reduce((sum, k) => sum + COSMETICS[k].filter((c) => !c.free).length, 0);

export function cosmetic(kind, id) {
  return COSMETICS[kind]?.find((c) => c.id === id) ?? null;
}

export function cosmeticName(lang, kind, id) {
  const c = cosmetic(kind, id);
  return c ? c.name[lang] ?? c.name.en : '';
}

/** Cookie value "tiles.palette.anim.fx.sound" → a valid look (unknown parts: the default). */
export function parseLook(value) {
  const parts = String(value ?? '').split('.');
  const out = {};
  COSMETIC_KINDS.forEach((k, i) => {
    out[k] = cosmetic(k, parts[i]) ? parts[i] : DEFAULT_LOOK[k];
  });
  return out;
}

export function serializeLook(look) {
  return COSMETIC_KINDS.map((k) => (cosmetic(k, look?.[k]) ? look[k] : DEFAULT_LOOK[k])).join('.');
}

/** Without the purchase: premium choices go back to the default. */
export function allowedLook(look, unlocked) {
  if (unlocked) return { ...look };
  const out = {};
  for (const k of COSMETIC_KINDS) out[k] = cosmetic(k, look?.[k])?.free ? look[k] : DEFAULT_LOOK[k];
  return out;
}

/** <html> data-* attributes for a look (the defaults are left out). */
export function lookAttributes(look) {
  const attrs = {};
  for (const k of COSMETIC_KINDS) if (look[k] !== DEFAULT_LOOK[k]) attrs[`data-${k}`] = look[k];
  return attrs;
}
