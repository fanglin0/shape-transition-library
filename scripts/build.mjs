// Builds every distributable from src/.
//   dist/gestalt-morph.mjs     ES module (bundlers, <script type="module">)
//   dist/gestalt-morph.cjs     CommonJS (require)
//   dist/element.mjs           ES module that registers <gestalt-morph>
//   dist/gestalt-morph.min.js  classic <script> tag: global `GestaltMorph`
//                              and <gestalt-morph> auto-registered
import * as esbuild from 'esbuild';

const watch = process.argv.includes('--watch');
const common = { bundle: true, target: 'es2019', logLevel: 'info', legalComments: 'none' };

// dist/element.mjs imports the main ES module instead of bundling a second
// copy, so shapes/formations registered by the page are shared with it.
const shareCore = {
  name: 'share-core',
  setup(build) {
    build.onResolve({ filter: /^\.\/index\.js$/ }, () => ({ path: './gestalt-morph.mjs', external: true }));
  }
};

const builds = [
  { entryPoints: ['src/index.js'], format: 'esm', outfile: 'dist/gestalt-morph.mjs' },
  { entryPoints: ['src/index.js'], format: 'cjs', outfile: 'dist/gestalt-morph.cjs' },
  { entryPoints: ['src/element.js'], format: 'esm', outfile: 'dist/element.mjs', plugins: [shareCore] },
  {
    entryPoints: ['src/browser.js'],
    format: 'iife',
    globalName: 'GestaltMorph',
    minify: true,
    outfile: 'dist/gestalt-morph.min.js'
  }
];

if (watch) {
  for (const b of builds) (await esbuild.context({ ...common, ...b })).watch();
} else {
  await Promise.all(builds.map((b) => esbuild.build({ ...common, ...b })));
}
