import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Run in the isolated release checkout before packaging and again before publication.
const [expected, live] = process.argv.slice(2);
for (const sha of [expected, live]) assert.match(sha ?? '', /^[0-9a-f]{40}$/, 'Supply the candidate SHA and observed live Sites SHA');
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
const repository = 'https://github.com/LandoCrissian/RMT.git';
assert.equal(git('rev-parse','HEAD'), expected, 'Release checkout differs from candidate');
assert.equal(git('status','--porcelain','--untracked-files=all'), '', 'Uncommitted release source');
assert.equal(git('ls-remote','--exit-code',repository,'refs/heads/main').split(/\s+/)[0], expected, 'GitHub main differs from candidate');
git('merge-base','--is-ancestor',live,expected);
console.log(`Verified GitHub main ${expected} includes live source ${live}`);
