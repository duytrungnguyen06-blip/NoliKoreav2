/* V9 • Dashboard, Workbook notebook and offline lesson packs */
window.NoliToday = (() => {
  const labels = {pron:'Phát âm',listening:'Nghe',contrast:'Phân biệt',reading:'Đọc và viết'};
  const pending = () => Object.entries(db.workbook?.errors || {})
    .filter(([,v])=>v.streak < 2).sort((a,b)=>a[1].due-b[1].due);
  const when = ms => new Date(ms).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  function button(label,action) {
    const b = document.createElement('button');
    b.className='btn btn-secondary btn-sm';
    b.textContent=label;
    b.onclick=action;
    return b;
  }
  function render() {
    const bar=$('today9'), list=$('errors9');
    if (!bar || !list || !db.workbook) return;
    const queue=pending();
    list.replaceChildren();
    list.hidden=!queue.length;
    if (queue.length) {
      const h=document.createElement('h3');
      h.textContent='Sổ lỗi Workbook · '+queue.length;
      list.append(h);
      for(const [key,rec] of queue) {
        const [rid,tab,id]=key.split(':');
        const row=document.createElement('div');
        const n=Number(id)+Number(tab==='reading'||tab==='contrast');
        row.textContent='Đề '+rid.slice(1)+' · '+labels[tab]+' '+n+' · Sai '+rec.count+' lần · '+(rec.due<=Date.now()?'Đến hạn':when(rec.due));
        row.append(button('Làm lại câu này',()=>NoliWorkbook.retry(key)));
        list.append(row);
      }
    }
    const lessons=db.stages.flatMap(s=>s.books.flatMap(b=>b.lessons.map(l=>({s,b,l}))));
    const sorted=lessons.slice().sort((a,b)=>(b.l.lastOpenedAt||0)-(a.l.lastOpenedAt||0));
    const next=sorted.find(x=>x.l.session||x.l.inProgress)||sorted.find(x=>x.l.lastOpenedAt&&!x.l.studied)||lessons.find(x=>!x.l.studied)||sorted[0];
    bar.replaceChildren();
    if(!next)return;
    const {s,b,l}=next;
    const title=document.createElement('strong');
    title.textContent='Hôm nay';
    const count=due().length+ItemReviews.dueItems().length+queue.filter(([,v])=>v.due<=Date.now()).length;
    const mistakes=queue.length+db.mistakes.filter(m=>!(m.correctStreak>=2)).length;
    const study=button((l.lastOpenedAt?'Tiếp tục · ':'Học · ')+l.title,()=>openStudyModal(s.id,b.id,l.id));
    study.classList.replace('btn-secondary','btn-primary');
    bar.append(title,study,button(count+' đến hạn · '+mistakes+' lỗi',()=>{
      document.querySelector('.nav-btn[data-view="review"]').click();
      if(queue.length)list.scrollIntoView({block:'start'});
    }));
    const done=lessons.filter(x=>x.l.lastCompletedAt).sort((a,b)=>b.l.lastCompletedAt-a.l.lastCompletedAt)[0]?.l;
    if(done) {
      const summary=document.createElement('small');
      summary.textContent='Đã học '+done.title+' · Ôn lại '+(done.nextReviewAt?when(done.nextReviewAt):done.nextReview)+' · '+mistakes+' lỗi còn lại';
      bar.append(summary);
    }
  }
  function packs() {
    const root=$('packs9');
    if(!root || typeof AUDIO_MAP==='undefined')return;
    for(const [lid,entry] of Object.entries(AUDIO_MAP)) {
      const review=WORKBOOK_REVIEWS.find(r=>r.lessons.includes(lid));
      const files=[...new Set([...entry.tracks.map(t=>t.file),WORKBOOK_PATTERNS[lid]?.file,
        review?.listening?.file,review?.pron?.file].filter(Boolean))];
      if(!files.length)continue;
      const row=document.createElement('div');
      row.textContent=entry.title;
      const btn=button('Kiểm tra',()=>check(true));
      row.append(btn);
      root.append(row);
      async function check(download) {
        btn.disabled=true;
        try {
          const cache=await caches.open('kla-v3-audio-cache-v1');
          let n=0;
          for(const url of files) {
            if(!await cache.match(url) && download){
              btn.textContent='Đang tải '+(n+1)+'/'+files.length;
              const res=await fetch(url);
              if(res.status!==200)throw Error();
              await cache.put(url,res);
            }
            if(await cache.match(url))n++;
          }
          btn.textContent=(n===files.length?'Đã tải ':'Tải audio ')+n+'/'+files.length;
        }catch{btn.textContent='Thử lại · Vẫn học được phần chữ'}
        finally{btn.disabled=false}
      }
      check(false);
    }
  }
  document.addEventListener('DOMContentLoaded',()=>{render();packs()});
  window.addEventListener('focus',render);
  document.addEventListener('error',e=>{
    if(e.target?.tagName==='AUDIO'){
      const msg=$('audioNotice9');
      msg.hidden=false;
      msg.textContent='Chưa phát được âm thanh. Bạn có thể học phần chữ hoặc kết nối lại và thử phát lại.';
      setTimeout(()=>msg.hidden=true,6500);
    }
  },true);
  return {render,pending};
})();
