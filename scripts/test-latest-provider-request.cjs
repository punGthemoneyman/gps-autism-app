const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exportsObject = {};
const source = fs.readFileSync('lib/latest-request.ts', 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exportsObject });

test('a slow old provider response is discarded after search inputs change or a newer search starts', async () => {
  const gate = exportsObject.createLatestRequest();
  let resolveOld;
  const oldResponse = new Promise(resolve => { resolveOld = resolve; });
  let visible = '';
  const oldCurrent = gate.start();
  const pending = oldResponse.then(value => { if (oldCurrent()) visible = value; });
  gate.invalidate();
  const newCurrent = gate.start();
  if (newCurrent()) visible = 'new ZIP results';
  resolveOld('old ZIP results');
  await pending;
  assert.equal(visible, 'new ZIP results');
  const first = gate.start();
  const second = gate.start();
  assert.equal(first(), false);
  assert.equal(second(), true);
  gate.invalidate();
  assert.equal(second(), false);
});
