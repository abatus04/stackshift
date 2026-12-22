import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import { loadEngine } from '../site/engine.js';
const wasm = await loadEngine(fs.readFileSync('site/solver.wasm'));
const runs = JSON.parse(fs.readFileSync('benchmarks/runs.json', 'utf8'));
const decode = s => s.split(',').map(c => c === '-' ? '' : c);
if (process.argv.includes('--native')) {
  const raw = execFileSync('build/stackshift', [], {
    input: runs.map(r=>r.request).join('\n')+'\n', encoding:'utf8',
  });
  const current = raw.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(current.length, runs.length);
  runs.forEach((ref,i) => {
    for (const k of ['status','expanded','moves','frontier'])
      assert.deepEqual(current[i][k], ref[k], 'native ' + ref.request);
  });
  console.log('Fresh native results match all recorded paths.');
}
let steps = 0;
for (const record of runs) {
  const [name, flags, budget, height, targets, layout] = record.request.split(' ');
  const board = { height: +height, targets, stacks: decode(layout) };
  const result = wasm(board, ['bfs','astar','ida','greedy','weighted'].indexOf(name), +flags, +budget);
  for (const field of ['status','expanded','moves','frontier'])
    assert.deepEqual(result[field], record[field], record.case + ': ' + field);
  for (const [from, to] of result.moves) {
    const move = wasm(board, -1, 0, 0, from, to);
    assert.equal(move.status, 'ok');
    board.stacks = decode(move.layout);
    if (to === -1) board.targets = board.targets.slice(1);
    ++steps;
  }
  if (result.status === 'solved') assert.equal(board.targets, '');
}
const p = { height: 2, stacks: ['AB', 'CD'], targets: 'A' };
assert.equal(wasm(p, -1, 0, 0, 0, 1).status, 'invalid');
assert.equal(wasm(p, 1).status, 'impossible');
assert.equal(wasm({...p, stacks:['AB','AC']}, 1).status, 'invalid');
console.log(runs.length + ' native/WASM results matched. Replayed ' + steps + ' legal moves.');