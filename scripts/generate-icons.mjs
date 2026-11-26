/* global console -- a Node script, which ESLint here reads as browser code */
// Regenerate all PWA / favicon / app-icon assets from the source logo.
//
//   Logo:    assets/logo/logo.svg       (Kreuz, Taube und Buch, viewBox 0 0 3102 3668)
//   Alt:     assets/logo/logo-alt.svg   (the Buch-Taube, gradient line-art, viewBox 0 0 686 677)
//   Run:     pnpm generate:icons
//
// The app's logo is Kreuz, Taube und Buch; inside the app it is drawn by
// components/shell/GesangbuchLogo.vue, made from the same file. The favicons
// and home-screen icons are drawn from it too, but not as it is: its hairlines
// are a pixel's width at 48 px and gone at 16. So the icons take it in the
// church blue, every shape given an outline of its own colour (EMBOLDEN), which
// thickens the lines without changing the drawing. logo.png and logo-black.png
// are still the Buch-Taube: nothing in the app shows them, but whatever outside
// links to them (a mail, a post) keeps the picture it was made with.
// Re-run whenever either source changes. Everything below is derived, so the
// generated files should never be hand-edited.
import { Buffer } from 'node:buffer';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pngToIco from 'png-to-ico';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOGO = path.join(root, 'assets/logo/logo.svg');
const SRC = path.join(root, 'assets/logo/logo-alt.svg');
const PUB = path.join(root, 'public');
const ANDROID = path.join(PUB, 'pwaicons/android');

// ---------------------------------------------------------------- config ----
// The established look is a transparent background with the gradient line-art.
// Flip TRANSPARENT to a hex string (e.g. '#ffffff') to put icons on a solid bg.
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const ICON_BG = TRANSPARENT; // standard app icons / favicons
const MASKABLE_BG = '#ffffff'; // Android maskable must be opaque (safe-zone fill)
// iOS composites transparent apple-touch-icons onto black, so give it a solid bg.
const APPLE_BG = '#ffffff';

const PAD = 0.06; // app icons: logo fills ~88% of the canvas
const FAVICON_PAD = 0.1; // small favicons: room for the tile's rounded corners
// A browser's tab strip may be light or dark, and the blue line-art all but
// vanishes on a dark one. The PNG favicons stand on a small tile of the app's
// paper, legible on either; favicon.svg, which every browser but Safari takes
// over them, changes its own colour with the scheme instead and needs none.
const FAVICON_TILE = '#faf9f6';
const FAVICON_DARK = '#9db0e0'; // the dark theme's --primary
// Android masks adaptive icons to the centre 66.7% of the canvas, which is
// stricter than the 80% safe zone the web maskable spec guarantees. Padding for
// 80% is what clipped the book corners flat against the launcher circle; 0.28
// keeps the logo (which fills its box corner to corner) clear of the mask.
const MASKABLE_PAD = 0.28; // Android adaptive safe-zone (logo fills ~44%)

// ------------------------------------------------------------- rendering ----
const svg = await readFile(SRC, 'utf8');
// Black monochrome variant: swap the gradient fill for solid black.
const svgBlack = svg.replace(/url\(#_Linear1\)/g, '#000000');

// The icon: the logo in church blue, its lines thickened. EMBOLDEN is in the
// logo's own units: 60 of 3668 is a pixel at 61 px, which keeps the dove, the
// cross and the book apart at 32 px and readable as one mark at 16. The cross is
// a stroked line whose width sits in its style, so it is widened there; every
// filled shape gets an outline. The viewBox grows by half an outline each side,
// so the outermost lines are not cut off at the edge.
const ICON_COLOR = '#273c77';
const EMBOLDEN = 60;
const icon = (await readFile(LOGO, 'utf8'))
    .replace(/#58595b/gi, ICON_COLOR)
    .replace(/stroke-width:([\d.]+)px/g, (_, w) => `stroke-width:${Number(w) + EMBOLDEN}px`)
    .replace(
        /<path /g,
        `<path stroke="${ICON_COLOR}" stroke-width="${EMBOLDEN}" stroke-linejoin="round" `,
    )
    .replace(
        'viewBox="0 0 3102 3668"',
        `viewBox="${-EMBOLDEN / 2} ${-EMBOLDEN / 2} ${3102 + EMBOLDEN} ${3668 + EMBOLDEN}"`,
    );
if (!icon.includes(ICON_COLOR) || !icon.includes(`${-EMBOLDEN / 2} ${-EMBOLDEN / 2}`)) {
    throw new Error('logo.svg has changed shape: check the colour and viewBox the icon expects');
}

/** Render an SVG string to a centered, padded SIZE×SIZE PNG buffer. */
async function renderIcon(svgStr, size, { pad = PAD, bg = ICON_BG, tile = null } = {}) {
    const inner = Math.round(size * (1 - 2 * pad));
    // ~2x supersample so downscaled edges stay crisp at every size.
    const density = Math.max(96, Math.ceil(size * 0.3));
    const logo = await sharp(Buffer.from(svgStr), { density })
        .resize(inner, inner, { fit: 'contain', background: TRANSPARENT })
        .png()
        .toBuffer();
    // A rounded square of `tile` under the logo, the rest left transparent.
    const under = tile
        ? [
              {
                  input: Buffer.from(
                      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.2}" fill="${tile}"/></svg>`,
                  ),
              },
          ]
        : [];
    return sharp({ create: { width: size, height: size, channels: 4, background: bg } })
        .composite([...under, { input: logo, gravity: 'center' }])
        .png()
        .toBuffer();
}

/** Render the logo at its native aspect ratio (no square padding). */
async function renderNative(svgStr, width) {
    const density = Math.max(96, Math.ceil(width * 0.4));
    return sharp(Buffer.from(svgStr), { density })
        .resize({ width, fit: 'inside' })
        .png()
        .toBuffer();
}

async function write(file, buf) {
    await writeFile(file, buf);
    const { width, height } = await sharp(buf).metadata();
    console.log(`  ${path.relative(root, file).replace(/\\/g, '/')}  ${width}x${height}`);
}

// ----------------------------------------------------------------- build ----
await mkdir(ANDROID, { recursive: true });

console.log('logo (served in-app):');
await copyFile(LOGO, path.join(PUB, 'logo.svg'));
console.log(`  public/logo.svg  (copied)`);
await write(path.join(PUB, 'logo.png'), await renderNative(svg, 686));
await write(path.join(PUB, 'logo-black.png'), await renderNative(svgBlack, 686));

console.log('favicons:');
const favicon = { pad: FAVICON_PAD, tile: FAVICON_TILE };
const fav16 = await renderIcon(icon, 16, favicon);
const fav32 = await renderIcon(icon, 32, favicon);
const fav48 = await renderIcon(icon, 48, favicon);
// Inline styles carry the fills, so the dark scheme's rule needs !important.
const faviconSvg = icon.replace(
    /(<svg[^>]*>)/,
    `$1<style>@media (prefers-color-scheme: dark) { path { fill: ${FAVICON_DARK} !important; stroke: ${FAVICON_DARK} !important; } }</style>`,
);
await writeFile(path.join(PUB, 'favicon.svg'), faviconSvg);
console.log('  public/favicon.svg  (light and dark)');
await write(path.join(PUB, 'favicon-16x16.png'), fav16);
await write(path.join(PUB, 'favicon-32x32.png'), fav32);
await write(path.join(PUB, 'favicon.png'), fav48);
await writeFile(path.join(PUB, 'favicon.ico'), await pngToIco([fav16, fav32, fav48]));
console.log('  public/favicon.ico  (16/32/48)');

console.log('apple / android-chrome:');
await write(
    path.join(PUB, 'apple-touch-icon.png'),
    await renderIcon(icon, 180, { pad: 0.1, bg: APPLE_BG }),
);
// iPad home screens ask for their own sizes rather than downscaling the 180.
for (const s of [120, 152, 167]) {
    await write(
        path.join(PUB, `apple-touch-icon-${s}.png`),
        await renderIcon(icon, s, { pad: 0.1, bg: APPLE_BG }),
    );
}
await write(path.join(PUB, 'android-chrome-192x192.png'), await renderIcon(icon, 192));
await write(path.join(PUB, 'android-chrome-512x512.png'), await renderIcon(icon, 512));

console.log('pwa manifest icons (pwaicons/android):');
for (const s of [48, 72, 96, 144, 192, 512]) {
    await write(
        path.join(ANDROID, `android-launchericon-${s}-${s}.png`),
        await renderIcon(icon, s),
    );
}
// Dedicated maskable icons: opaque bg + safe-zone padding (referenced in manifest).
// 192 as well as 512, so Android picks one at size instead of downscaling.
for (const s of [192, 512]) {
    await write(
        path.join(ANDROID, `maskable-${s}.png`),
        await renderIcon(icon, s, { pad: MASKABLE_PAD, bg: MASKABLE_BG }),
    );
}

console.log('\nDone.');
