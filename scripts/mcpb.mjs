// Builds the Claude Desktop extension: swiftframe-<version>.mcpb in the repository root.
//
// Unlike the npm package, the extension carries every dependency in one bundled file, because Claude
// Desktop runs it as-is with its own Node.js and never runs npm install.
//
//   node scripts/mcpb.mjs            build the extension
//   node scripts/mcpb.mjs --install  build it, then open it in Claude Desktop to install
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const { version } = JSON.parse(readFileSync(at('package.json'), 'utf8'));
const stage = at('dist/mcpb');
const output = at(`swiftframe-${version}.mcpb`);

rmSync(stage, { recursive: true, force: true });
mkdirSync(`${stage}/server`, { recursive: true });

await build({
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
  entryPoints: [at('packages/mcp/src/index.ts')],
  outfile: `${stage}/server/index.mjs`,
  alias: { 'swiftframe-core': at('packages/core/src/index.ts') },
  define: { __SWIFTFRAME_VERSION__: JSON.stringify(version) },
  // Some bundled dependencies are CommonJS and call require() for Node built-ins.
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
});

// The manifest in the repository carries a placeholder version; the real one comes from package.json.
const manifest = JSON.parse(readFileSync(at('packages/mcp/manifest.json'), 'utf8'));
writeFileSync(`${stage}/manifest.json`, `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
copyFileSync(at('packages/mcp/icon.png'), `${stage}/icon.png`);
copyFileSync(at('LICENSE'), `${stage}/LICENSE`);
copyFileSync(at('packages/mcp/README.md'), `${stage}/README.md`);

execFileSync('npx', ['mcpb', 'pack', stage, output], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });

if (process.argv.includes('--install')) {
  if (process.platform === 'darwin') {
    execFileSync('open', [output]);
  } else if (process.platform === 'win32') {
    execFileSync('cmd', ['/c', 'start', '', output]);
  } else {
    console.log(`Open ${output} from Claude Desktop: Settings > Extensions > Advanced settings > Install Extension.`);
  }
}
