// Android App Links: lets the GuessLetters app open invite links (/room/CODE) from this site.
// Android downloads this file once after installing the app and checks the app's signing
// certificate against it. Set ANDROID_CERT_SHA256 in .env to the SHA-256 certificate fingerprint(s)
// from Play Console → Test and release → App integrity → App signing (comma separated, e.g. the
// app signing key and the upload key). Without it the list is empty and links open in the browser.

export const dynamic = 'force-dynamic';

const PACKAGE = process.env.ANDROID_PACKAGE || 'com.guessletters';

export function GET() {
  const fingerprints = String(process.env.ANDROID_CERT_SHA256 ?? '')
    .split(',')
    .map((f) => f.trim().toUpperCase())
    .filter((f) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f));
  const body = fingerprints.length
    ? [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: { namespace: 'android_app', package_name: PACKAGE, sha256_cert_fingerprints: fingerprints },
        },
      ]
    : [];
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
  });
}
