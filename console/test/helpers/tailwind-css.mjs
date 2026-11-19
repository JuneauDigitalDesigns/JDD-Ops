// Compile Tailwind CSS for one bundle with the console's own config and its own tailwindcss.
// Usage: node --import tsx tailwind-css.mjs <consoleDir> <bundle.js> <out.css>
// Run with NODE_PATH set to <consoleDir>/node_modules: the config loads the template's
// rhythm.plugin.ts, which requires `tailwindcss/plugin`, and CI has no template/node_modules
// (nav-groups-never-overlap.test.mjs).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [consoleDir, jsFile, outFile] = process.argv.slice(2);
const req = createRequire(path.join(consoleDir, 'package.json'));
const postcss = req('postcss');
const tailwindcss = req('tailwindcss');
const mod = await import(pathToFileURL(path.join(consoleDir, 'tailwind.config.ts')).href);
const config = mod.default?.default ?? mod.default;
const js = readFileSync(jsFile, 'utf8');
const out = await postcss([tailwindcss({ ...config, content: [{ raw: js, extension: 'js' }] })])
  .process('@tailwind base;\n@tailwind components;\n@tailwind utilities;', { from: undefined });
writeFileSync(outFile, out.css);
