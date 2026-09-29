#!/usr/bin/env node
// Checks a translation file (lib/i18n/<lang>.js) against the English texts in lib/i18n.js:
// every key and server message translated, same {placeholders} and $1 groups.
//   node scripts/check-i18n.mjs de      (no argument: all four languages)
import { allStrings, serverMessagesEn } from '../lib/i18n.js';

const langs = process.argv[2] ? [process.argv[2]] : ['de', 'fr', 'es', 'it'];
const holes = (s) => [...String(s).matchAll(/\{(\w+)\}|\$(\d)/g)].map((m) => m[0]).sort().join(' ');
let bad = 0;
for (const lang of langs) {
  const { default: data } = await import(`../lib/i18n/${lang}.js?${Date.now()}`);
  const problems = [];
  for (const [key, [, en]] of Object.entries(allStrings())) {
    const text = data.strings?.[key];
    if (typeof text !== 'string' || !text.trim()) problems.push(`missing string: ${key}`);
    else if (holes(text) !== holes(en)) problems.push(`placeholders differ in ${key}: "${holes(en)}" vs "${holes(text)}"`);
  }
  for (const key of Object.keys(data.strings ?? {})) if (!(key in allStrings())) problems.push(`unknown key: ${key}`);
  for (const en of serverMessagesEn()) {
    const text = data.server?.[en];
    if (typeof text !== 'string' || !text.trim()) problems.push(`missing server message: ${en}`);
    else if (holes(text) !== holes(en)) problems.push(`placeholders differ in server message "${en}"`);
  }
  console.log(`${lang}: ${problems.length ? problems.length + ' problems' : 'OK'} (${Object.keys(allStrings()).length} strings, ${serverMessagesEn().length} server messages)`);
  problems.slice(0, 40).forEach((p) => console.log('  ' + p));
  bad += problems.length;
}
process.exit(bad ? 1 : 0);
