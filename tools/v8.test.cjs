const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const base = require('../site/curriculum.json');
const store = require('../site/modules/data-store.js');
const scheduler = require('../site/modules/scheduler.js');
const read = name => fs.readFileSync(path.join(__dirname, '../site', name), 'utf8');
const lessons = db => db.stages[0].books[0].lessons;
function storage() {
  const values = new Map();
  return { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,String(v)),
    removeItem: k => values.delete(k) };
}

test('Seoul 1A: 8 lessons, 224 items, workbook aligned with lesson IDs', () => {
  assert.deepEqual(require('../site/curriculum-data.js'), base);
  const wb = {};
  vm.runInNewContext(read('workbook-data.js'), wb);
  assert.equal(wb.WORKBOOK_HANGUL.length, 3);
  assert.equal(wb.WORKBOOK_REVIEWS.length, 4);
  assert.deepEqual(Object.keys(wb.WORKBOOK_PATTERNS).sort(), lessons(base).map(l=>l.id).sort());
  assert.equal(lessons(base).length, 8);
  for (const lesson of lessons(base)) assert.equal(lesson.items.length, 28);
});

test('HTML, PWA cache, icons and audio references resolve locally', () => {
  const html = read('index.html');
  assert.ok(html.includes('v'+require('../package.json').version));
  const refs = [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
  const assets = read('sw.js').split('const ASSETS = [')[1].split('];')[0];
  refs.push(...Array.from(assets.matchAll(/'([^']+)'/g),m=>m[1]));
  refs.push(...JSON.parse(read('manifest.json')).icons.map(i=>i.src));
  for (const name of ['audio-map.js','audio/tts-1a-map.js','workbook-data.js']) {
    refs.push(...Array.from(read(name).matchAll(/audio\/[\w/-]+\.mp3/g),m=>m[0]));
  }
  assert.ok(refs.length > 2200);
  for (const ref of new Set(refs)) {
    if (ref.startsWith('https:')) continue;
    const url = new URL(ref,'http://localhost/NoliKoreav2/');
    assert.ok(url.pathname.startsWith('/NoliKoreav2/'),ref);
    assert.ok(fs.existsSync('site/'+url.pathname.slice('/NoliKoreav2/'.length)),ref);
  }
  for (const file of fs.readdirSync('site',{recursive:true}).filter(f=>f.endsWith('.js')))
    require('node:child_process').execFileSync(process.execPath,['--check','site/'+file]);
});

test('progress survives reopening, export/import and detects conflicting writes', () => {
  const mem = storage(), a = store.create(mem, base);
  const db = a.read(), l = lessons(db)[0];
  Object.assign(l, scheduler.schedule(l, 'good'));
  a.save(db);
  const b = store.create(mem, base), reopened = b.read();
  assert.equal(lessons(reopened)[0].studied,true);
  assert.equal(lessons(reopened)[0].nextReview,l.nextReview);
  const fresh = store.create(storage(), base);
  fresh.read();
  fresh.replace(fresh.parse(b.export(reopened)), 'test');
  assert.equal(lessons(fresh.read())[0].nextReview,l.nextReview);
  Object.assign(lessons(reopened)[1],scheduler.schedule(lessons(reopened)[1],'hard'));
  b.save(reopened);
  assert.throws(()=>a.save(db));
  assert.equal(lessons(b.read())[1].studied,true);
});

test('Gemini: no key, simulated reply and rate limit, no outbound requests', async () => {
  const localStorage = storage();
  let calls = 0, status = 200;
  const ctx = {window:{},localStorage,AbortController,setTimeout,clearTimeout,
    fetch: async (_,opts) => {
      calls++;
      assert.equal(JSON.parse(opts.body).contents.at(-1).parts[0].text,'안녕');
      return {ok:status===200,status,json:async()=>({candidates:[{content:{parts:[{text:'안녕하세요'}]}}]})};
    }};
  vm.runInNewContext(read('modules/ai-request.js'),ctx);
  vm.runInNewContext(read('ai.js'),ctx);
  const ask = ()=>ctx.window.KoreanAI.client.generate({history:[],userMessage:'안녕',systemPrompt:'test'});
  await assert.rejects(ask(),/CHUA_CO_KEY/);
  assert.equal(calls,0);
  localStorage.setItem('kla_gemini_api_key','offline-fixture');
  assert.equal(await ask(),'안녕하세요');
  status = 429;
  await assert.rejects(ask(),/hạn mức/);
  assert.equal(calls,2);
});
