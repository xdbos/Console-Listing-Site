// npm run publish-prices: checks the stores from this computer and sends the result to
// the hosted site. Some stores refuse GitHub's servers but answer a home computer.
// Add --no-collect to send the prices already saved here.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collect } from './collect.js';
import { readData } from './lib/payload.js';

const cwd = fileURLToPath(new URL('.', import.meta.url));
const run = (cmd, args, input) => execFileSync(cmd, args, { cwd, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }).trim();
const sendOnly = process.argv.includes('--no-collect');

if (!sendOnly) await collect();
const { listings } = await readData();
if (listings.length < 50) throw new Error(`Only ${listings.length} listings, so nothing was sent.`);

// One file on its own branch, replaced each time, so the repository stays small.
const blob = run('git', ['hash-object', '-w', '--no-filters', 'data/listings.json']);
const tree = run('git', ['mktree'], `100644 blob ${blob}\tlistings.json\n`);
const commit = run('git', ['commit-tree', tree, '-m', `Prices from ${new Date().toISOString()}`]);
run('git', ['push', '--quiet', 'origin', `+${commit}:refs/heads/prices`]);
console.log(`Sent ${listings.length} listings.`);
if (!process.argv.includes('--no-run')) {
  run('gh', ['workflow', 'run', 'site.yml']);
  console.log('The site updates in about three minutes.');
}
