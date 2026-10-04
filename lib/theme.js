// Light / dark look. 'auto' follows the phone or computer; 'light' and 'dark' are the player's choice,
// kept in a cookie (so the page comes from the server already in the right colours, no flash) and set
// as <html data-theme="…"> (app/globals.css). No dependencies (browser + server).
export const THEME_COOKIE = 'kelime_theme';
export const THEMES = ['auto', 'light', 'dark'];
export const themeOf = (value) => (THEMES.includes(value) ? value : 'auto');
// The browser bar colour of each look (same as --paper in globals.css).
export const THEME_COLORS = { light: '#f3ead8', dark: '#1e1a16' };
