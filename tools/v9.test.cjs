const test=require('node:test'), assert=require('node:assert/strict');
const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const base=require('../site/curriculum.json');
const store=require('../site/modules/data-store.js');
const scheduler=require('../site/modules/scheduler.js');
function memory(){
  const m=new Map();
  return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
function fixture(){
  const storage=memory(), a=store.create(storage,base), db=a.read();
  const ctx={db,KLAScheduler:scheduler,save:()=>true,document:{getElementById:()=>null},
    $:()=>null,cleanKoreanStr:s=>s.trim(),today:()=>'2026-12-20',uid:()=>String(db.mistakes.length)};
  ctx.window=ctx;
  for(const file of ['workbook-data','workbook','modules/mistakes','modules/item-review'])
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../site/'+file+'.js'),'utf8'),ctx);
  return {a,db,ctx,storage};
}
test('V9 • 80 listening errors survive export, import, retry and recovery',()=>{
  const {ctx,a,db}=fixture(), wb=ctx.NoliWorkbook;
  for(const r of ctx.WORKBOOK_REVIEWS)for(const q of r.listening.questions){
    for(let n=0;n<2;n++)wb.answerListening(r.id,q.num,q.answer===0?1:0);
    assert.equal(db.workbook.errors[r.id+':listening:'+q.num].count,2);
  }
  assert.equal(Object.keys(db.workbook.errors).length,80);
  assert.equal(Object.keys(db.workbook.lisAns).length,80);
  const b=fixture().a;
  b.replace(b.parse(a.export(db)),'transfer');
  assert.deepEqual(b.read().workbook,structuredClone(db.workbook));
  const q=ctx.WORKBOOK_REVIEWS[0].listening.questions[0];
  for(let n=0;n<2;n++)wb.answerListening('r1',q.num,q.answer);
  assert.equal(db.workbook.errors['r1:listening:'+q.num].streak,1);
  assert.equal(Object.keys(db.workbook.xpAwarded).length,1);
  b.replace({...db,workbook:{}},'clear');
  assert.equal(Object.keys(b.restore().workbook.errors).length,80);
});
test('V9 • Workbook pronunciation, contrast, reading and writing',()=>{
  const {ctx,db}=fixture(),wb=ctx.NoliWorkbook,r=ctx.WORKBOOK_REVIEWS[0];
  const wrong=x=>x.answer===0?1:0;
  wb.answerPron('r1',r.pron.items[0].id,wrong(r.pron.items[0]));
  wb.answerContrast('r1',0,wrong(r.contrast.items[0]));
  wb.answerReadingMcq('r1',0,wrong(r.reading.items[0]));
  ctx.document.getElementById=id=>id.startsWith('wbReadTxt')?{value:'오답'}:null;
  wb.checkReadingText('r1',r.reading.items.findIndex(x=>x.type==='text'));
  assert.equal(Object.keys(db.workbook.errors).length,4);
});
test('V9 • upgrade V8, stale tab, bad data, storage failure',()=>{
  const mem=memory();
  mem.setItem('kla_wb_state_v1',JSON.stringify({lisAns:{r1_1:2}}));
  mem.setItem('kla_gemini_api_key','private-key');
  const a=store.create(mem,base),db=a.read(),b=store.create(mem,base),old=b.read();
  assert.equal(db.workbook.lisAns.r1_1,2);
  assert.ok(!a.export(db).includes('private-key'));
  db.workbook.lisAns.r1_1=3;
  a.save(db);
  assert.throws(()=>b.save(old));
  const plain=JSON.parse(a.export(db));
  delete plain.extra.workbook;
  a.replace(a.parse(JSON.stringify(plain)),'legacy');
  assert.equal(a.read().workbook.lisAns.r1_1,3);
  assert.throws(()=>a.replace({...db,workbook:{lisAns:{bad:'bad'}}},'invalid'));
  const put=mem.setItem;
  mem.setItem=(k,v)=>{if(k==='kla_v4_data')throw Error('quota');put(k,v)};
  assert.throws(()=>a.replace({...db,workbook:{}},'full'));
  assert.equal(a.read().workbook.lisAns.r1_1,3);
});
test('V9 • five repeated words, both orders, only source lesson changes',()=>{
  const {ctx,db}=fixture(),s=db.stages[0],b=s.books[0],byWord=new Map();
  for(const l of b.lessons)for(const i of l.items)byWord.set(i.korean,[...(byWord.get(i.korean)||[]),l]);
  let cases=0;
  for(const [word,ls] of byWord)if(ls.length===2)for(const order of [ls,[...ls].reverse()]){
    db.itemReviews={};db.mistakes=[];
    for(const l of order){
      ctx.ctx={sid:s.id,bid:b.id,lid:l.id};
      ctx.ItemReviews.fromRecall({correct:word,state:'wrong'},l);
      ctx.recordMistake({korean:word,lessonId:l.id});
    }
    assert.equal(db.mistakes.length,2);
    ctx.ItemReviews.syncFromMistake(db.mistakes[0],true);
    assert.deepEqual(Object.values(db.itemReviews).filter(x=>x.level).map(x=>x.lid),[order[1].id]);
    cases++;
  }
  assert.equal(cases,10);
});
test('Studio • loop A to B, cancel loop, export cursor without changing SRS',()=>{
  const {ctx,a,db}=fixture();
  let time=2,listener;
  ctx.document.querySelectorAll=()=>[];
  const player={currentTrack:'sample',isPlaying:true,onChange:fn=>listener=fn,
    getCurrentTime:()=>time,seek:t=>time=t,setSpeed:()=>{}};
  ctx.KoreanVoice={nativeAudio:player};
  const btn={closest:()=>({dataset:{file:'sample'}})};
  const wb=ctx.NoliWorkbook;
  wb.setSpeed(1);
  wb.loopSegment(btn);
  time=5;wb.loopSegment(btn);
  assert.equal(time,2);
  time=6;listener('timeupdate');assert.equal(time,2);
  wb.loopSegment(btn);time=7;listener('timeupdate');assert.equal(time,7);
  db.reading9={lesson:{id:'b1a_l6-item-9',at:Date.now()}};
  a.save(db);
  const next=a.parse(a.export(db));
  assert.deepEqual(next.reading9,db.reading9);
  assert.deepEqual(next.itemReviews,db.itemReviews);
  assert.throws(()=>a.replace({...db,reading9:'bad'},'invalid'));
});

test('Shadowing ignores stale audio, resumes from current line and scales pauses',()=>{
  const plays=[],timers=[];
  const window={KoreanVoice:{speak:(text,opts)=>plays.push({text,...opts}),tts:{stop(){}}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../site/shadowing.js'),'utf8'),
    {window,setTimeout:(fn,ms)=>timers.push({fn,ms}),clearTimeout(){}});
  const s=window.NoliShadowing;
  s.startRunner([{text:'가'},{text:'나'}],{mode:'chase'});
  s.togglePause();
  plays[0].onEnd();
  plays[0].onError();
  assert.equal(timers.length,0);
  assert.match(s.transport(),/Tiếp tục/);
  s.setPace('rate',0.75);
  s.setPace('gapFactor',2);
  s.togglePause();
  assert.equal(plays[1].rate,0.75);
  plays[1].onEnd();
  assert.equal(timers[0].ms,760);
  timers[0].fn();
  assert.equal(plays[2].text,'나');
  s.jumpRunner(0);
  assert.equal(plays[3].text,'가');
  s.stopRunner();
  plays[3].onEnd();
  assert.equal(timers.length,1);
  assert.equal(s.transport(),'');
});

test('Closing study cancels a pending mic request and failed setup releases tracks',async()=>{
  let grant,stopped=0;
  const stream={getTracks:()=>[{stop:()=>stopped++}]};
  const window={}, navigator={mediaDevices:{getUserMedia:()=>new Promise(r=>grant=r)}};
  class MediaRecorder {constructor(){throw Error('setup failed')}}
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../site/shadowing.js'),'utf8'),
    {window,navigator,MediaRecorder,clearTimeout});
  const s=window.NoliShadowing;
  const pending=s.startRecording();
  s.cleanupAll();
  grant(stream);
  assert.equal(await pending,false);
  assert.equal(stopped,1);
  const retry=s.startRecording();
  grant(stream);
  assert.equal(await retry,false);
  assert.equal(stopped,2);
  assert.equal(s.isRecording(),false);
});

test('Noli Voice · three scenes per lesson, complete turns and answer variants',()=>{
  const {scenes,matches}=require('../site/coach.js');
  assert.equal(scenes.length,24);
  assert.equal(new Set(scenes.map(s=>s.title)).size,24);
  for(const scene of scenes){
    assert.ok(scene.turns.length>=2);
    for(const turn of scene.turns){
      assert.equal(turn.length,4);
      assert.ok(turn.every(Boolean));
      assert.ok(matches(turn[3].split('/')[0],turn[3]));
      assert.ok(!matches('???',turn[3]));
    }
  }
  assert.ok(matches('사과 3개 주세요!',scenes[15].turns[1][3]));
});

test('Coach separates aided success and retires after two independent first attempts',()=>{
 const {priority,assess}=require('../site/coach.js');
 let s=assess({good:1,bad:1},true,true);
 assert.equal(s.run,0);
 assert.equal(s.help,1);
 assert.ok(priority(s)>0);
 s=assess(s,true,false);
 assert.ok(priority(s)>0);
 s=assess(s,true,false);
 assert.equal(priority(s),0);
 assert.ok(priority(assess(s,false,false))>0);
 const {a,db}=fixture();
 db.coach95={scores:{s0:s}};
 assert.deepEqual(a.parse(a.export(db)).coach95,db.coach95);
 db.coach95.scores.s0.good=-1;
 assert.throws(()=>a.save(db));
});
