import test from 'node:test';
import assert from 'node:assert/strict';
import {readSearchHistory,normalizeSearchEntry} from '../lib/recent-searches.ts';
test('recent terms preserve pasted identifiers, deduplicate case and remain local-sized',()=>{
 assert.deepEqual(readSearchHistory(JSON.stringify([' @Diggy ', '@diggy', '', 2, 'one','two','three','four','five','six'])),['@Diggy','one','two','three','four','five']);
 assert.deepEqual(readSearchHistory('not json'),[]);
 assert.equal(normalizeSearchEntry('  two   words  '),'two words');
});
