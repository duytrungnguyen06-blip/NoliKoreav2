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
    Studio.home(bar,queue);
  }
  const audioRows = new Map();
  function syncPacks() {
    document.querySelectorAll('[data-pack]').forEach(btn=>{
      const row=audioRows.get(btn.dataset.pack);
      if(!row)return;
      btn.disabled=row.disabled;
      btn.textContent=row.textContent;
    });
  }
  function download(btn) {
    const row=audioRows.get(btn.dataset.pack);
    if(row && !row.disabled) row.click();
  }
  function packs() {
    const root=$('packs9');
    if(!root || typeof AUDIO_MAP==='undefined')return;
    root.querySelectorAll(':scope > div').forEach(row=>row.remove());
    for(const [lid,entry] of Object.entries(AUDIO_MAP)) {
      const review=WORKBOOK_REVIEWS.find(r=>r.lessons.includes(lid));
      const files=[...new Set([...entry.tracks.map(t=>t.file),WORKBOOK_PATTERNS[lid]?.file,
        review?.listening?.file,review?.pron?.file].filter(Boolean))];
      if(!files.length)continue;
      const row=document.createElement('div');
      row.textContent=entry.title;
      const btn=button('Kiểm tra',()=>check(true));
      audioRows.set(lid,btn);
      row.append(btn);
      root.append(row);
      async function check(download) {
        btn.disabled=true;syncPacks();
        try {
          const cache=await caches.open('kla-v3-audio-cache-v1');
          let n=0;
          for(const url of files) {
            if(await cache.match(url)){n++;continue}
            if(download){
              btn.textContent='Đang tải '+(n+1)+'/'+files.length;
              const res=await fetch(url);
              if(res.status!==200)throw Error();
              await cache.put(url,res);
              n++;
            }
          }
          btn.textContent=(n===files.length?'Đã tải ':'Tải audio ')+n+'/'+files.length;
        }catch{btn.textContent='Thử lại · Vẫn học được phần chữ'}
        finally{btn.disabled=false;syncPacks()}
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
  return {render,pending,syncPacks,download,refreshPacks:packs};
})();
