'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const file = process.argv[2];
assert(file, 'Usage: node test-startup.cjs _site/index.html');
const html = fs.readFileSync(file, 'utf8');

// Read the asset manifest without executing any of the application code.
const start = html.indexOf('const BIN=');
const end = html.indexOf(';', start);
assert(start >= 0 && end > start, 'Missing embedded assets');
const assets = JSON.parse(html.slice(start + 'const BIN='.length, end));
for (const name of Object.keys(assets)) {
  assert(!/sample|portrait|^image$/i.test(name), `Unexpected placeholder asset: ${name}`);
}

const markup = html.slice(0, start).replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
const ids = new Set([...markup.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]));
const camera = markup.match(/<button\b[^>]*\sid=["']camera["'][^>]*>[\s\S]*?<\/button>/i);
assert(camera && /Start\s+camera/i.test(camera[0]), 'Missing Start camera button');
for (const id of ['studio', 'controls']) {
  const section = markup.match(new RegExp('<div\\b[^>]*id="'+id+'"[^>]*>'));
  assert(section && /\bhidden\b/.test(section[0]), 'Visible startup section: '+id);
}
for (const id of ['help', 'instructions', 'upload', 'sample']) {
  assert(!ids.has(id), `Unexpected control: #${id}`);
}
assert(!/Open\s+(?:file|video or photo)|Sample\s+(?:photo|image)|Return to sample|>\s*\?\s*</i.test(markup),
  'An old import, help or sample control is still present');

// Check direct element lookups in the bundled scripts, including app/main.js.
const scripts = html.slice(end + 1);
for (const [, id] of scripts.matchAll(/\$\(\s*["']([^"']+)["']\s*\)/g)) {
  assert(ids.has(id), `Script refers to missing element #${id}`);
}
console.log('OK: camera entry, placeholder removal and element references');
