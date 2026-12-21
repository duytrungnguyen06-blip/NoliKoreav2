// Seoul 1A • the reading cursor is independent from graded recall and SRS.
window.Studio = (() => {
  const paths = {
    home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
    curriculum:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
    practice:'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M10 9l5 3-5 3Z',
    review:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',
    progress:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 21v-2a8 6 0 0 1 16 0v2Z',
    hear:'M3 16v-4a9 9 0 1 1 18 0v4 M3 13h4v8H5q-2 0-2-2Z M21 13h-4v8h2q2 0 2-2Z',
    mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z M5 10a7 7 0 0 0 14 0 M12 17v5 M8 22h8',
    book:'M5 3h14v18H5Z M3 7h4 M3 12h4 M3 17h4 M10 8h5 M10 12h4',
    sound:'M3 9h4l5-5v16l-5-5H3Z M16 8q4 4 0 8 M19 5q6 7 0 14',
    mark:'M5 3h14v18l-7-5-7 5Z',
    clock:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M12 6v6l4 2',
    arrow:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6-6-6 6 6 6', close:'M5 5l14 14M19 5 5 19'
  };
  const icon = k => paths[k] ? '<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>' : '';
  const titles=['Chào hỏi','Đồ vật','Sinh hoạt','Địa điểm','Cuối tuần','Mua sắm','Thời tiết','Hẹn hò'];
  const ids=['l_snu1a_01',...Array.from({length:7},(_,i)=>'b1a_l'+(i+2))];
  const scene=i=>'<span class="scene" aria-hidden="true" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*50+'%"></span>';
  const keyOf=x=>JSON.stringify([x.s.id,x.b.id,x.l.id]);
  const cursor=x=>Math.max(0,x.l.items.findIndex(v=>v.id===db.reading9?.[keyOf(x)]?.id));
  const action=(name,svg,label='')=>'<button type="button" data-act="'+name+'" aria-label="'+esc(label||name)+'">'+icon(svg)+(label?'':esc(name))+'</button>';
  let current, index, chosen;
  const modal=$('focus9');
  function home(bar,queue) {
    const all=db.stages.flatMap(s=>s.books.flatMap(b=>b.lessons.filter(l=>l.items.length).map(l=>({s,b,l}))));
    const time=x=>Math.max(x.l.lastOpenedAt||0,db.reading9?.[keyOf(x)]?.at||0);
    const recent=all.slice().sort((a,b)=>time(b)-time(a));
    chosen=recent.find(x=>time(x) && (x.l.inProgress || time(x)>(x.l.lastCompletedAt||0)))||all.find(x=>!x.l.studied)||recent[0];
    if(!chosen){
      bar.innerHTML='<h1>Hôm nay</h1>'+action('Mở giáo trình','curriculum');
      bar.querySelector('button').onclick=()=>SeoulUI.navigate('curriculum');
      return;
    }
    const {l}=chosen,i=ids.indexOf(l.id),pos=cursor(chosen),n=l.items.length;
    const label=i<0?l.title:titles[i];
    const ko=l.title.match(/\(([^()]*)\)\s*$/)?.[1]||'';
    const count=due().length+ItemReviews.dueItems().length+queue.filter(([,v])=>v.due<=Date.now()).length;
    const errors=queue.length+db.mistakes.filter(m=>!(m.correctStreak>=2)).length;
    const quick=action('Nghe','hear')+action('Nói','mic')+action('Bài tập','book');
    const normal=l.session && (l.lastOpenedAt||0)>(db.reading9?.[keyOf(chosen)]?.at||0);
    const txt=normal?'Tiếp tục phiên học':time(chosen)?'Tiếp tục học':'Bắt đầu học';
    const lessonTag=i<0?chosen.b.name:'Seoul 1A　/　Bài '+(i+1);
    const hour=new Date().getHours();
    const hello=hour<5?'Chào bạn':hour<12?'Chào buổi sáng':hour<18?'Chào buổi chiều':'Chào buổi tối';
    const html='<div class="hello99"><span>'+hello+' · '+new Date().toLocaleDateString('vi-VN')+'</span><button data-act="coach99">Noli Coach ↗</button></div><h1>Hôm nay</h1><div class="home-grid"><article class="cover"><div><small>'+esc(lessonTag)+'</small><h2>'+esc(label)+'</h2><p lang="ko">'+esc(ko)+'</p><progress max="'+n+'" value="'+(pos+1)+'"></progress><span>'+(normal?'Phiên đang học':'Mục '+(pos+1)+' / '+n)+'</span></div>'+scene(i<0?1:i)+
      '<button class="go9" data-act="resume">'+txt+icon('arrow')+'</button></article>'+
      '<div class="home-side"><h2>Cần ôn</h2><div class="rows9">'+(count||errors?
      '<button data-act="due">'+icon('clock')+'Đến hạn <b>'+count+'</b> ›</button><button data-act="wrong">'+icon('mark')+'Câu sai <b>'+errors+'</b> ›</button>':
      '<p>Chưa có mục đến hạn.</p><button data-act="free">'+icon('practice')+'Ôn tự do <b>›</b></button>')+
      '</div><h2>Luyện nhanh</h2><div class="quick9">'+quick+'</div></div></div>';
    if(bar._html!==html){bar.innerHTML=html;bar._html=html}
    const drills=$('drills');
    if(!drills.childElementCount)drills.innerHTML='<div class="quick9">'+quick+action('Luyện nhanh','practice')+action('Đã lưu','mark')+action('Hangul','curriculum')+action('Nói với Noli','progress')+'</div>';
    bar.onclick=drills.onclick=e=>{
      const a=e.target.closest('button')?.dataset.act;
      if(!a)return;
      if(a==='coach99')return $('open95').click();
      if(a==='resume')return normal?full(chosen):start(chosen);
      if(a==='wrong'||a==='due'){
        SeoulUI.navigate('review');
        if(a==='wrong')$('mistakesView').scrollIntoView({block:'start'});
        else if(queue.some(([,v])=>v.due<=Date.now()))$('errors9').scrollIntoView({block:'start'});
      } else if(a==='Bài tập')NoliWorkbook.openHub('pattern',{lessonId:chosen.l.id});
      else if(a==='Hangul')NoliHangulLab.open('alphabet');
      else if(a==='Nói với Noli')openGlobalAIBot('chat');
      else if(a==='Nghe'){full(chosen);switchStudyTab('input');setInputSubPanel('dialogue')}
      else NoliInfiniteStream.open({mode:a==='Nói'?'speaking':a==='Đã lưu'?'favorites':'global'});
    };
  }
  function full(x){openStudyModal(x.s.id,x.b.id,x.l.id)}
  function start(x){
    current=x;index=cursor(x);
    modal.showModal();
    draw();
  }
  function fromLesson(){
    if(!ctx)return;
    const {sid,bid,lid}=ctx;
    const x={s:stage(sid),b:book(sid,bid),l:lesson(sid,bid,lid)};
    if(!x.l?.items.length)return;
    closeStudyModal();
    start(x);
  }
  let conceal = false, startTouch;
  modal.addEventListener('touchstart', e => {
    const t = e.touches[0];
    startTouch = e.touches.length===1 && e.target.closest('main') &&
      !e.target.closest('button,input,textarea,a') && t.clientX>28 && t.clientX<innerWidth-28
      ? {x:t.clientX,y:t.clientY,index} : null;
  },{passive:true});
  modal.addEventListener('touchcancel',()=>{startTouch=null});
  modal.addEventListener('touchend', e => {
    const from=startTouch;
    startTouch=null;
    if(!from || from.index!==index || e.touches.length || window.getSelection()?.toString())return;
    const t=e.changedTouches[0], dx=t.clientX-from.x;
    if(Math.abs(dx)<60 || Math.abs(dx)<2*Math.abs(t.clientY-from.y))return;
    const next=index+(dx<0?1:-1);
    if(next>=0 && next<current.l.items.length){index=next;draw()}
  },{passive:true});

  function draw(){
    KoreanVoice.stop();
    const {l}=current,it=l.items[index],n=l.items.length,k=it.korean;
    const idx=ids.indexOf(l.id);
    const apple=idx===5 && ['얼마','사과'].includes(k);
    const lines=String(l.examples||'').split('\n').map(line=>line.split('|')).filter(parts=>parts.length>=4);
    const ex=lines.find(p=>p[1].trim()===k)||lines.find(p=>p[0].includes(k));
    const example=ex?.[0].replace('___',ex[1])||window.KLALearning?.chunkFor?.(it,l)||'';
    const fav=isStudyFavorite(k,l.id);
    db.reading9 ||= {};
    db.reading9[keyOf(current)]={id:it.id,at:Date.now()};
    const saved=save();
    modal.innerHTML='<div class="reader"><header>'+action('exit','close','Đóng')+'<strong>'+esc(idx<0?l.title:'Bài '+(idx+1)+' · '+titles[idx])+'</strong>'+action('fav','mark','Lưu mục')+'</header>'+
      '<div class="meter"><progress value="'+(index+1)+'" max="'+n+'"></progress><span>'+(index+1)+' / '+n+'</span></div>'+
      '<main>'+(saved?'':'<p role="alert">Chưa lưu được vị trí. Kiểm tra dung lượng hoặc tab khác.</p>')+
      (apple?scene(8):'')+'<h2 tabindex="-1" lang="ko">'+esc(k)+'</h2>'+
      '<button data-act="meaning" aria-expanded="'+!conceal+'">'+(conceal?'Xem nghĩa':'Ẩn nghĩa')+'</button>'+
      '<p class="translation91" '+(conceal?'hidden':'')+'>'+esc(it.vi)+'</p>'+
      '<div class="voice9"><button data-act="slow" aria-label="Nghe chậm">0.75×</button>'+action('play','sound','Nghe mẫu')+
      '<button data-practice="'+esc(k)+'" data-feedback="speech9" aria-label="Luyện nói">'+icon('mic')+'</button></div><div id="speech9" aria-live="polite"></div>'+
      (example?'<section><small>VÍ DỤ</small><button data-speak="'+esc(example)+'" aria-label="Nghe ví dụ">'+icon('sound')+'</button><p lang="ko">'+esc(example)+'</p>'+(ex?'<span class="translation91" '+(conceal?'hidden':'')+'>'+esc(ex[3])+'</span>':'')+'</section>':'')+
      '<div class="links91"><button data-act="grammar">Ngữ pháp</button><button data-act="dialogue">Hội thoại</button><button data-act="list">Danh sách</button></div></main>'+
      '<footer>'+action('prev','back','Mục trước')+'<button class="go9" data-act="next">'+(index+1===n?'Luyện ghi nhớ':'Tiếp theo')+icon('arrow')+'</button></footer></div>';
    modal.querySelector('[data-act=prev]').disabled=index===0;
    modal.querySelector('[data-act=fav]').setAttribute('aria-pressed',fav);
    modal.querySelector('h2').focus({preventScroll:true});
  }
  modal.onclick=e=>{
    const a=e.target.closest('button')?.dataset.act;
    if(!a)return;
    const {s,b,l}=current,it=l.items[index],k=it.korean;
    if(a==='exit')return modal.close();
    if(a==='play'||a==='slow')return KoreanVoice.speak(k,{rate:a==='slow'?0.75:1});
    if(a==='prev'&&index){index--;return draw()}
    if(a==='next'&&index<l.items.length-1){index++;return draw()}
    if(a==='fav'){
      db.favorites ||= [];
      if(isStudyFavorite(k,l.id))db.favorites=db.favorites.filter(f=>f.korean!==k||f.lid!==l.id);
      else db.favorites.push({sid:s.id,bid:b.id,lid:l.id,korean:k,vi:it.vi,addedAt:Date.now()});
      if(save())modal.querySelector('[data-act=fav]').setAttribute('aria-pressed',isStudyFavorite(k,l.id));
      return;
    }
    if(a==='meaning'){
      conceal=!conceal;
      modal.querySelectorAll('.translation91').forEach(el=>el.hidden=conceal);
      const btn=modal.querySelector('[data-act=meaning]');
      btn.textContent=conceal?'Xem nghĩa':'Ẩn nghĩa';
      btn.setAttribute('aria-expanded',String(!conceal));
      return;
    }
    if(['list','grammar','dialogue','next'].includes(a)){
      modal.close();full(current);
      switchStudyTab(a==='next'?'recall':'input');
      if(a!=='next')setInputSubPanel(a==='list'?'vocab':a);
    }
  };
  modal.onclose=()=>{KoreanVoice.stop();NoliToday.render()};
  modal.addEventListener('keydown',e=>{
    if(['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();modal.querySelector(e.key==='ArrowRight'?'[data-act=next]':'[data-act=prev]').click();
    }
  });
  return {home,icon,fromLesson};
})();
