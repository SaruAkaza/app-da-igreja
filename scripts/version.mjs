import { readFileSync, writeFileSync } from 'node:fs';
import manifest from '../package.json' with { type: 'json' };

// Executado pelo npm version antes de registrar uma nova versão.
for (const page of ['dist/index.html', 'dist/admin/index.html']) {
  const html = readFileSync(page, 'utf8');
  const assets = /((?:src|href)="[\w./-]+\.(?:js|css))(?:\?v=[^"]*)?"/g;
  writeFileSync(page, html.replace(assets, `$1?v=${manifest.version}"`));
}

const config = readFileSync('wrangler.jsonc', 'utf8');
writeFileSync('wrangler.jsonc', config.replace(/"APP_VERSION"\s*:\s*"[^"]+"/, `"APP_VERSION":"${manifest.version}"`));
