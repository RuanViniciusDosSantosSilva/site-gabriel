import * as esbuild from 'esbuild';
const dev = process.argv.includes('--dev');
const entries = process.argv.filter((a) => a.startsWith('--entry=')).map((a) => a.slice(8));
for (const e of entries.length ? entries : ['src/main.js:site/js/app.js']) {
  const [inp, out] = e.split(':');
  await esbuild.build({ entryPoints: [inp], outfile: out, bundle: true, format: 'iife', minify: !dev, sourcemap: dev ? 'inline' : false, target: ['es2020'], logLevel: 'warning' });
  console.log('built', out);
}
