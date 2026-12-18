const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const version = require('../scripts/version.cjs');
const root = join(__dirname, '..');

test('release, skill, extension and MCP handshake agree', async () => {
  const expected = version.readVersion(root);
  assert.equal(version.skillVersion(root), expected);
  assert.equal(version.extensionVersion(root), expected);
  assert.equal(await version.probe(join(root, 'scripts/server.mjs')), expected);
});

test('every installable file matches its published checksum', () => {
  const files = JSON.parse(readFileSync(join(root, 'checksums.json'), 'utf8'));
  for (const [filename, expected] of Object.entries(files)) {
    const digest = createHash('sha256').update(readFileSync(join(root, filename))).digest('hex');
    assert.equal(digest, expected, filename);
  }
});
