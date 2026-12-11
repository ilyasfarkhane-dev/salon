// Downloads every remote image/video in src/siteConfig.js into public/media/
// and rewrites the config to use the local copies (faster + no hotlinking).
// Usage:  npm run media
import fs from 'node:fs/promises';
import path from 'node:path';

const CONFIG = 'src/siteConfig.js';
const OUT = 'public/media';
let src = await fs.readFile(CONFIG, 'utf8');

// Expand the u('id', w) helper calls into full URLs first
src = src.replace(/u\('([\w-]+)'(?:,\s*(\d+))?\)/g, (_, id, w = 900) =>
  `'https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75'`);

const urls = [...new Set(src.match(/https:\/\/(images\.unsplash\.com|images\.pexels\.com|videos\.pexels\.com)[^'"`\s]+/g) || []).filter((x) => !x.includes('${'))];
await fs.mkdir(OUT, { recursive: true });

for (const [i, url] of urls.entries()) {
  const isVideo = url.includes('.mp4');
  const name = `${isVideo ? 'video' : 'img'}-${String(i + 1).padStart(2, '0')}.${isVideo ? 'mp4' : 'jpg'}`;
  process.stdout.write(`↓ ${name} … `);
  const res = await fetch(isVideo ? url : url.replace('auto=format', 'fm=jpg'));
  if (!res.ok) { console.log(`failed (${res.status}), keeping remote URL`); continue; }
  await fs.writeFile(path.join(OUT, name), Buffer.from(await res.arrayBuffer()));
  src = src.split(url).join(`/media/${name}`);
  console.log('ok');
}
await fs.writeFile(CONFIG, src);
console.log(`\nDone: ${urls.length} files in ${OUT}, ${CONFIG} updated.`);
