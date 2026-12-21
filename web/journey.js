// A daily checkpoint is separate from the pre-import recovery slot.
window.Journey = (() => {
 const el=id=>document.getElementById(id);
 let opening, error='', lastDay='';
 function archive(){
   if(!opening) opening=new Promise((resolve,reject)=>{
     const r=indexedDB.open('noli-seoul1a-checkpoints',1);
     r.onupgradeneeded=()=>r.result.createObjectStore('daily',{keyPath:'day'});
     r.onsuccess=()=>resolve(r.result);
     r.onerror=()=>reject(r.error);
   });
   return opening;
 }
 async function checkpoint(){
   const day=KLAScheduler.localDate(new Date());
   if(lastDay===day)return;
   lastDay=day;
   try{
     const raw=dataStore.raw();
     if(!raw||dataStore.hasExternalChange()){lastDay='';return}
     const dbx=await archive();
     await new Promise((resolve,reject)=>{
       const tx=dbx.transaction('daily','readwrite'), table=tx.objectStore('daily');
       const keys=table.getAllKeys();
       keys.onsuccess=()=>{
         if(keys.result.includes(day))return;
         table.put({day,at:Date.now(),raw});
         for(const k of keys.result.slice(0,-6))table.delete(k);
       };
       tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
     });
     error='';
   }catch{lastDay='';error='Chưa lưu được bản tự động. Hãy xuất JSON để dự phòng.'}
 }
 async function list(){
   const parent=el('days99');parent.textContent='Đang đọc…';
   try{
     const dbx=await archive();
     const entries=await new Promise((resolve,reject)=>{
       const r=dbx.transaction('daily').objectStore('daily').getAll();
       r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
     });
     parent.textContent=error||(entries.length?'':'Chưa có bản tự động.');
     for(const row of entries.reverse()){
       const date=new Date(row.at).toLocaleString('vi-VN');
       const group=document.createElement('div');
       group.textContent=date;
       for(const action of ['Xuất JSON','Khôi phục']){
         const button=document.createElement('button');
         button.className='btn btn-secondary';button.textContent=action;
         button.onclick=()=>{
           try{
             const data=dataStore.parse(row.raw);
             if(action==='Xuất JSON')return downloadJSON(dataStore.export(data),'noli-'+row.day+'.json');
             if(confirm('Thay tiến độ hiện tại bằng bản '+date+'? Bản hiện tại sẽ được lưu ở mục Khôi phục bản trước.')){
               if(replaceData(data,'Trước khi khôi phục theo ngày'))location.reload();
             }
           }catch{alert('Không đọc được bản sao. Dữ liệu hiện tại vẫn được giữ.')}
         };
         group.append(button);
       }
       parent.append(group);
     }
   }catch{parent.textContent='Không mở được bộ nhớ sao lưu. Hãy dùng Xuất dữ liệu.'}
 }
 function render(){
   const grid=el('calendar99');
   const history=new Set(db.streak?.history||[]);
   grid.replaceChildren();
   for(let i=27;i>=0;i--){
     const d=new Date();d.setDate(d.getDate()-i);
     const date=KLAScheduler.localDate(d), done=history.has(date);
     const cell=document.createElement('span');
     cell.textContent=d.getDate();cell.title=date+(done?' · Đã học':' · Chưa ghi nhận');
     cell.setAttribute('aria-label',cell.title);cell.classList.toggle('done',done);
     grid.append(cell);
   }
 }
 el('undo99').onclick=()=>restoreData();
 el('archive99').ontoggle=e=>{if(e.target.open)list()};
 el('audio99').onclick=async()=>{
   const label=el('audioSize99');
   try{
     const cache=await caches.open('kla-v3-audio-cache-v1');
     const keys=(await cache.keys()).filter(k=>k.url.startsWith(new URL('./',location.href).href));
     let total=0;
     label.textContent='Đang tính dung lượng…';
     for(const key of keys){
       const res=await cache.match(key);
       if(res)total+=(await res.blob()).size;
     }
     label.textContent=keys.length+' tệp · '+(total/1048576).toFixed(1)+' MB';
   }catch{label.textContent='Không đọc được bộ nhớ audio.'}
 };
 el('clear99').onclick=async()=>{
   if(!confirm('Gỡ audio đã tải để nghe ngoại tuyến? Bạn có thể tải lại. Tiến độ học vẫn được giữ.'))return;
   try{
     const cache=await caches.open('kla-v3-audio-cache-v1');
     for(const k of await cache.keys())if(k.url.startsWith(new URL('./',location.href).href))await cache.delete(k);
     el('audioSize99').textContent='Đã gỡ các tệp audio tải riêng.';
     window.NoliToday?.refreshPacks?.();
   }catch{el('audioSize99').textContent='Không thể gỡ hết audio.'}
 };
 el('purge99').onclick=async()=>{
   if(!confirm('Gỡ tất cả bản sao theo ngày trên thiết bị? Tiến độ hiện tại vẫn được giữ.'))return;
   try{
     const tx=(await archive()).transaction('daily','readwrite');
     tx.objectStore('daily').clear();
     tx.oncomplete=()=>{lastDay='';list()};
     tx.onabort=()=>{el('days99').textContent='Không thể gỡ bản sao.'};
   }catch{el('days99').textContent='Không thể truy cập kho sao lưu.'}
 };
 return {render,checkpoint};
})();
