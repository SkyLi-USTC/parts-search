const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

function worker() {
  const queries = [];
  const opened = [];
  const tabs = new Map();
  let receive;
  let now = 1_000_000;
  const runtime = {
    id: 'test', getURL: path => 'chrome-extension://test/' + path,
    onMessage: { addListener: handler => { receive = handler; } },
  };
  const chrome = {
    runtime,
    tabs: {
      async query(filter) { queries.push(filter.url[0]); return []; },
      async create(params) {
        assert.equal(params.active, false);
        opened.push(params.url);
        const tab = { ...params, id: opened.length, status: 'complete' };
        tabs.set(tab.id, tab);
        return tab;
      },
      async get(id) { return tabs.get(id); },
      async remove(id) { tabs.delete(id); },
      onActivated: { addListener() {}, removeListener() {} },
    },
    scripting: {
      async executeScript({ args: [site] }) {
        const result = site === 'JD'
          ? { status: 'verify', reason: 'challenge' }
          : { status: 'signed', reason: 'profile' };
        return [{ result }];
      },
    },
  };
  const ctx = vm.createContext({
    chrome, URL, connected: true, Date: { now: () => now },
    wait: async ms => {
      if (ms === 650) now += ms;
      else return new Promise(() => {}); // inspection timeout never wins
    },
  });
  const source = readFileSync(join(__dirname, '../assets/edge-extension/status.js'), 'utf8');
  vm.runInContext(source, ctx);
  async function send(msg, id = 'test') {
    let response;
    receive(msg, { id, url: runtime.getURL('popup.html') }, data => { response = data; });
    await new Promise(resolve => setImmediate(resolve));
    return response;
  }
  return { ctx, send, queries, opened, tabs };
}

test('opening the panel and reading cached status perform no site I/O', async () => {
  const w = worker();
  await w.send({ type: 'state' });
  await w.send({ type: 'scan', auto: false });
  assert.deepEqual(w.queries, []);
  assert.deepEqual(w.opened, []);
});

test('manual check targets one site and closes its temporary tab', async () => {
  const w = worker();
  await w.send({ type: 'scan', fresh: true, site: '1688' });
  assert.deepEqual(w.queries, ['https://www.1688.com/*']);
  assert.deepEqual(w.opened, ['https://www.1688.com/']);
  assert.equal(w.tabs.size, 0);
  const result = await w.send({ type: 'state' });
  assert.deepEqual(Object.keys(result.recent), ['1688']);
  assert.equal(result.recent['1688'].status, 'signed');
});

test('auto skips known results and preserves verification pages', async () => {
  const w = worker();
  await w.send({ type: 'scan', fresh: true });
  assert.equal(w.opened.length, 6);
  assert.equal(w.tabs.size, 1);
  assert.equal([...w.tabs.values()][0].url, 'https://www.jd.com/');
  w.queries.length = 0;
  vm.runInContext("recent.TM.status='guest';recent.TB={status:'unknown',time:0};delete recent.JLC", w.ctx);
  await w.send({ type: 'scan', auto: true });
  assert.deepEqual(w.queries.sort(), ['https://www.jlcfa.com/*', 'https://www.taobao.com/*']);
});

test('reject unrelated senders, arbitrary URLs and inherited keys', async () => {
  const w = worker();
  assert.equal(await w.send({ type: 'scan', fresh: true }, 'other'), undefined);
  for (const site of ['https://example.com/', '__proto__']) {
    assert.equal(w.ctx.loginStatus({ site }).status, 'invalid');
    await w.send({ type: 'scan', fresh: true, site });
  }
  assert.deepEqual(w.queries, []);
});
