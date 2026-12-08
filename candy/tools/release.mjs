// Releases the game to one of its two homes on Reddit, the same way every time:
//   npm run release:test   the test app (test-hack-26-02) on r/test_hack_26_dev2: try things here first
//   npm run release:main   the real app (taffy-town) on the public subreddit judges and players use
// Each one checks the game (types, lint, unit tests), uploads a new version, then installs it on its
// subreddit, trying again for a minute or so while Reddit finishes preparing the version.
import { execSync, spawnSync } from 'node:child_process';

const TARGETS = {
  test: { config: 'devvit.test.json', app: 'test-hack-26-02', subreddit: 'test_hack_26_dev2' },
  main: { config: 'devvit.json', app: 'taffy-town', subreddit: process.env.MAIN_SUBREDDIT ?? 'TaffyTown' },
};
const which = process.argv[2];
const t = TARGETS[which];
if (!t) {
  console.error('Say which: node tools/release.mjs test | main');
  process.exit(1);
}
const run = (cmd) => {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

run('npm run test:types');
run('npm run lint');
run('npm run test:unit');
run(`npx devvit upload --config ${t.config}`);
for (let k = 1; k <= 6; k++) {
  console.log(`\n$ npx devvit install ${t.subreddit} ${t.app}   (try ${k} of 6)`);
  const r = spawnSync('npx', ['devvit', 'install', t.subreddit, t.app], { encoding: 'utf8' });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  process.stdout.write(out.replace(/\r/g, '\n').split('\n').filter((l) => /install|rror/i.test(l)).slice(-2).join('\n') + '\n');
  if (r.status === 0 && /Successfully installed/.test(out)) {
    console.log(`\nDone: ${t.app} is on r/${t.subreddit}.`);
    process.exit(0);
  }
  if (!/isn't ready|not ready/i.test(out)) {
    console.error('\nThe install failed (see above).');
    process.exit(1);
  }
  await sleep(15_000);
}
console.error('\nReddit did not get the version ready in time; run the install again in a minute.');
process.exit(1);
