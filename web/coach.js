// Each turn pairs Noli's line, its translation, a speaking goal and accepted models.
(() => {
const scenes = `Gặp bạn mới|안녕하세요!|Xin chào!|Chào lại|안녕하세요|이름이 뭐예요?|Bạn tên gì?|Giới thiệu tên Min|저는 민이에요/민이에요
Quốc tịch|어느 나라 사람이에요?|Bạn là người nước nào?|Người Việt Nam|베트남 사람이에요/저는 베트남 사람이에요|학생이에요?|Bạn là sinh viên à?|Xác nhận|네 학생이에요
Nghề nghiệp|무슨 일을 해요?|Bạn làm nghề gì?|Giáo viên|선생님이에요/저는 선생님이에요|한국어 선생님이에요?|Giáo viên tiếng Hàn à?|Xác nhận|네 맞아요/네
Trong lớp|이게 뭐예요?|Đây là gì?|Quyển sách|책이에요/이건 책이에요|누구 책이에요?|Sách của ai?|Của tôi|제 책이에요
Mượn bút|뭐가 필요해요?|Bạn cần gì?|Xin bút chì|연필 주세요/연필을 주세요|여기 있어요.|Đây nhé.|Cảm ơn|감사합니다/고맙습니다
Đồ thất lạc|이거 누구 가방이에요?|Đây là túi ai?|Của tôi|제 가방이에요|이것도 민 씨 거예요?|Cái này cũng của Min à?|Phủ nhận|아니요/아니요 제 거 아니에요
Ở trường|어디에 가요?|Bạn đi đâu?|Đến trường|학교에 가요|학교에서 뭐 해요?|Làm gì ở trường?|Học tiếng Hàn|한국어를 공부해요/한국어 공부해요
Bữa trưa|뭐 먹어요?|Bạn ăn gì?|Ăn cơm|밥을 먹어요/밥 먹어요|어디에서 먹어요?|Ăn ở đâu?|Tại nhà ăn|식당에서 먹어요
Buổi tối|저녁에 뭐 해요?|Buổi tối làm gì?|Đọc sách|책을 읽어요/책 읽어요|어디에서 읽어요?|Đọc ở đâu?|Ở nhà|집에서 읽어요
Thư viện|어디를 찾으세요?|Bạn tìm nơi nào?|Hỏi thư viện ở đâu|도서관이 어디에 있어요/도서관이 어디예요|은행 옆에 있어요.|Ở cạnh ngân hàng.|Cảm ơn|감사합니다/고맙습니다
Tìm điện thoại|휴대폰이 어디에 있어요?|Điện thoại ở đâu?|Trên bàn học|책상 위에 있어요|가방은요?|Còn túi?|Dưới bàn học|책상 밑에 있어요/책상 아래에 있어요
Hẹn ở trường|지금 어디예요?|Bạn đang ở đâu?|Trước trường|학교 앞이에요/학교 앞에 있어요|근처에 카페가 있어요?|Có quán cà phê gần đây không?|Có|네 있어요
Cuối tuần|주말에 뭐 했어요?|Cuối tuần làm gì?|Xem phim|영화를 봤어요/영화 봤어요|누구하고 봤어요?|Xem với ai?|Với bạn|친구하고 봤어요/친구랑 봤어요
Ngày nghỉ|어제 어디에 갔어요?|Hôm qua đi đâu?|Đi công viên|공원에 갔어요|거기에서 뭐 했어요?|Làm gì ở đó?|Tập thể dục|운동했어요/운동을 했어요
Thứ bảy|토요일에 뭐 했어요?|Thứ bảy làm gì?|Nghỉ ở nhà|집에서 쉬었어요|일요일에도 쉬었어요?|Chủ nhật cũng nghỉ à?|Không, đã học|아니요 공부했어요
Cửa hàng trái cây|어서 오세요!|Xin chào quý khách!|Hỏi giá táo|사과 얼마예요/사과가 얼마예요/사과 한 개에 얼마예요|한 개에 천 원이에요.|Một nghìn won một quả.|Mua ba quả táo|사과 세 개 주세요/세 개 주세요/사과 3개 주세요/사과 세 개를 주세요|더 필요하세요?|Bạn cần gì thêm không?|Hỏi tổng tiền|모두 얼마예요/다 얼마예요/전부 얼마예요|삼천 원입니다.|Ba nghìn won.|Đưa tiền và cảm ơn|여기요 감사합니다/여기 있어요 감사합니다
Quán cà phê|뭘 드릴까요?|Bạn dùng gì?|Một cốc cà phê|커피 한 잔 주세요/커피 한 잔을 주세요|따뜻한 걸로 드릴까요?|Dùng nóng nhé?|Đồng ý|네 좋아요/네
Cửa hàng tiện lợi|뭐 찾으세요?|Bạn tìm gì?|Hai chai nước|물 두 병 주세요/물 2병 주세요|봉투 필요하세요?|Cần túi không?|Từ chối lịch sự|아니요 괜찮아요/괜찮아요
Thời tiết hôm nay|오늘 날씨가 어때요?|Hôm nay thời tiết thế nào?|Trời đẹp|날씨가 좋아요/좋아요|더워요?|Nóng không?|Hơi nóng|조금 더워요/네 조금 더워요
Ngày mưa|지금 비가 와요?|Bây giờ mưa à?|Xác nhận|네 비가 와요/네 와요|우산이 있어요?|Có ô không?|Không có|아니요 없어요/없어요
Bốn mùa|어떤 계절을 좋아해요?|Thích mùa nào?|Mùa xuân|봄을 좋아해요/봄이 좋아요|봄에는 날씨가 어때요?|Mùa xuân thời tiết thế nào?|Ấm áp|따뜻해요
Đi xem phim|주말에 시간이 있어요?|Cuối tuần có rảnh không?|Có|네 있어요/네 시간이 있어요|같이 뭐 할까요?|Cùng làm gì nhỉ?|Rủ xem phim|영화 볼까요/같이 영화 볼까요/영화를 볼까요
Hẹn giờ|몇 시에 만날까요?|Gặp lúc mấy giờ?|Ba giờ|세 시에 만나요/3시에 만나요|어디에서 만날까요?|Gặp ở đâu?|Trước rạp phim|영화관 앞에서 만나요
Đổi lịch|오늘 만날까요?|Hôm nay gặp nhé?|Xin lỗi vì bận|미안해요 오늘 바빠요/죄송해요 오늘 바빠요|그럼 내일은 어때요?|Vậy mai thế nào?|Đồng ý|네 좋아요/좋아요`.split('\n').map(line=>{
 const [title,...fields]=line.split('|'), turns=[];
 while(fields.length) turns.push(fields.splice(0,4));
 return {title,turns};
});
const norm=s=>s.normalize('NFC').toLowerCase().replace(/[\s.,!?。？！]/gu,'');
const matches=(v,s)=>s.split('/').some(x=>norm(v)===norm(x));
function priority(s){
 if(!s||s.run>=2)return 0;
 return (s.bad+(s.help||0)*.6)/Math.max(1,s.good+s.bad);
}
function assess(previous,ok,helped){
 const s={good:0,bad:0,run:0,help:0,...previous};
 if(ok)s.good++;else s.bad++;
 if(ok&&helped)s.help++;
 s.run=ok&&!helped?s.run+1:0;
 return s;
}
if(typeof module!=='undefined'){module.exports={scenes,matches,priority,assess};return}
const $=id=>document.getElementById(id), box=$('coach95'), esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const btn=(id,label)=>'<button type="button" data-do="'+id+'">'+label+'</button>';
const opts=arr=>arr.map(x=>'<option>'+esc(x)+'</option>').join('');
const stats=()=>db.coach95?.scores||{};
const weakness=k=>priority(stats()[k]);
let helped,limit=5,voiceOnly=false,pace=0;
function reviewPool(){
 const tasks=scenes.flatMap((_,i)=>turns(i));
 for(const w of words()){
   for(const kind of ['ear','ko','vi'])tasks.push(quiz(w,kind));
   if(stats()[w.key])tasks.push({...quiz(w,'vi'),key:w.key});
 }
 return tasks.filter(x=>weakness(x.key)>0).sort((a,b)=>weakness(b.key)-weakness(a.key));
}
const client=()=>window.KoreanAI?.client;
let scene=15,mode=0,mood=0,queue,pos,log,results,hints,start,gen=0,mic,hands=false,pending=false,attempts,showVi=true,showKo=true;
function stop(){
 gen++;hands=false;
 const old=mic;mic=null;old?.abort();
 window.KoreanVoice?.stop();
 if($('orb95'))$('orb95').dataset.phase='';
}
const icons={
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
 hear:'M3 11h4l5-5v13l-5-5H3ZM16 9q3 3 0 6M19 6q6 6 0 12',
 hint:'M9 18c0-5-4-4-4-9a7 7 0 1 1 14 0c0 5-4 4-4 9ZM10 22h4',
 skip:'M5 5l10 7-10 7ZM19 5v14',
 history:'M3 12a9 9 0 1 0 3-6L3 9m0-5v5h5m4-2v6l3 2',
 finish:'M2 14q10-11 20 0l-3 4-4-2v-3h-6v3l-4 2Z'
};
function icon(id){
 return '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
}
function control(id,label){return btn(id,icon(id)+'<span>'+label+'</span>')}
function shell(title,html,call=false){
 box.classList.toggle('calling',call);
 box.innerHTML='<div class="top95"><strong>'+esc(title)+'</strong>'+(call?control('finish','Kết thúc'):btn('close','Đóng ×'))+'</div>'+html;
 box.scrollTop=0;
}
function words(){
 return db.stages.flatMap(s=>s.books.flatMap(b=>b.lessons.flatMap(l=>l.items.filter(i=>i.korean&&i.vi).map(i=>({
   key:JSON.stringify([s.id,b.id,l.id,i.id]),ko:i.korean,vi:i.vi
 })))));
}
function setup(){
 stop();pending=false;
 const scores=Object.values(stats()), good=scores.reduce((n,s)=>n+s.good,0),bad=scores.reduce((n,s)=>n+s.bad,0);
 const due=reviewPool();
 const weak=due.length;
 const labels={ko:'Đọc hiểu',vi:'Viết từ',ear:'Nghe viết',talk:'Hội thoại'};
 const advice=weak?labels[due[0].kind]+' · '+due[0].goal:'Thử một tình huống không nhìn mẫu';
 const help=scores.reduce((n,s)=>n+(s.help||0),0);
 const groups=[['Hội thoại','s'],['Nghe viết','ear:'],['Đọc hiểu','ko:'],['Viết từ','vi:'],['Từ vựng trước V9.9','[']].map(([label,prefix])=>{
   const rows=Object.entries(stats()).filter(([k])=>k.startsWith(prefix)).map(([,s])=>s);
   const hits=rows.reduce((n,s)=>n+s.good,0), total=rows.reduce((n,s)=>n+s.good+s.bad,0);
   return total?'<p>'+label+' · '+hits+'/'+total+' lượt khớp mẫu<progress style="width:100%" max="'+total+'" value="'+hits+'"></progress></p>':'';
 }).join('');
 shell('Noli Voice',`<div class="pad95">
 <div class="preview951"><div><small id="lesson951"></small><h2 id="title951"></h2><span id="goal951"></span></div><span class="scene" id="art951" aria-hidden="true"></span></div>
 <label>Tình huống<select id="scene95">${opts(scenes.map((s,i)=>'Bài '+(1+Math.floor(i/3))+' · '+s.title))}</select></label>
 <div class="pair951"><label>Chế độ<select id="mode95">${opts(['Có câu mẫu','Tự trả lời','Tự do · Gemini'])}</select></label>
 <label>Giọng điệu<select id="mood95">${opts(['Dịu dàng','Năng động','Điềm tĩnh'])}</select></label></div>
 <div class="pair951"><label>Tốc độ phát<select id="rate99"><option value="0">Theo giọng</option><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.15">1.15×</option></select></label>
 <label>Hiển thị<select id="view99"><option>Có phụ đề</option><option>Chỉ nghe</option></select></label></div>
 <p id="note95"></p>${btn('begin','Bắt đầu hội thoại')}
 <section class="journal99"><strong>Noli Coach</strong><p>${esc(advice)}</p>
 <label>Độ dài lượt ôn<select id="limit99">${opts(['3 mục','5 mục','10 mục'])}</select></label>
 ${weak?btn('weak','Ôn ưu tiên · '+weak+' mục'):''}</section><h3>Ôn từ</h3><div class="row95">${btn('ko','Hàn → Việt')}${btn('vi','Việt → Hàn')}${btn('ear','Nghe → Hàn')}</div>
 <h3>Kết quả luyện có đáp án</h3>${groups}<p>${good} lượt khớp mẫu · ${bad} lượt chưa khớp · ${help} lượt khớp có trợ giúp từ V9.9</p>
 </div>`);
 for(const [id,v] of [['scene95',scene],['mode95',mode],['mood95',mood]])$(id).selectedIndex=v;
 $('rate99').value=String(pace);
 $('view99').selectedIndex=voiceOnly?1:0;
 $('limit99').selectedIndex=[3,5,10].indexOf(limit);
 function notice(){
   const listening=$('view99').selectedIndex===1;
   $('mode95').options[0].disabled=listening;
   if(listening&&$('mode95').selectedIndex===0)$('mode95').selectedIndex=1;
   const live=$('mode95').selectedIndex===2;
   const i=$('scene95').selectedIndex, art=Math.floor(i/3);
   $('lesson951').textContent='SEOUL 1A  ·  BÀI '+(art+1)+(live?'  ·  TỰ DO':'  ·  '+scenes[i].turns.length+' LƯỢT');
   $('title951').textContent=scenes[i].title;
   $('goal951').textContent=scenes[i].turns[0][0];
   $('art951').style.backgroundPosition=(art%3*50)+'% '+(Math.floor(art/3)*50)+'%';
   $('note95').textContent=(live?'Gemini nhận nội dung cuộc trò chuyện, có thể tính phí. '+(client()?.hasApiKey()?'':'Cần đặt khóa Gemini trong Cài đặt. '):'Kịch bản dùng được ngoại tuyến bằng bàn phím. ')+'Micro có thể gửi âm thanh đến dịch vụ nhận giọng của trình duyệt.';
   box.querySelector('[data-do=begin]').disabled=live&&!client()?.hasApiKey();
 }
 $('view99').onchange=$('scene95').onchange=$('mode95').onchange=notice;notice();
}
function turns(n){
 return scenes[n].turns.map(([ko,vi,goal,answers],i)=>({ko,vi,goal,answers,key:'s'+n+'-'+i,kind:'talk'}));
}
function quiz(w,kind){
 return {...w,key:kind+':'+w.key,kind,goal:kind==='ko'?'Nhập nghĩa tiếng Việt':kind==='ear'?'Nghe rồi viết tiếng Hàn':'Nhập từ tiếng Hàn',answers:kind==='ko'?w.vi:w.ko};
}
function begin(type){
 limit=[3,5,10][$('limit99').selectedIndex];
 pace=Number($('rate99').value);
 voiceOnly=$('view99').selectedIndex===1;
 showKo=showVi=type!=='begin'||!voiceOnly;
 scene=$('scene95').selectedIndex;mood=$('mood95').selectedIndex;
 mode=type==='begin'?$('mode95').selectedIndex:1;
 if(mode===0&&voiceOnly)mode=1;
 let pool=words();
 if(type==='begin')queue=turns(scene);
 else if(type==='weak'){
   queue=reviewPool().slice(0,limit);
 }else{
   pool=pool.map(w=>({...w,rank:weakness(type+':'+w.key)+Math.random()*.4})).sort((a,b)=>b.rank-a.rank);
   queue=pool.slice(0,limit).map(w=>quiz(w,type));
 }
 if(!queue.length){$('note95').textContent='Chưa có mục phù hợp.';return}
 pos=0;log=[];results=[];hints=0;start=Date.now();attempts=new Set();
 shell(type==='begin'?scenes[scene].title:'Luyện nhanh',`<div class="pad95">
 <div class="row95 subs951"><small id="step95"></small>${btn('koSub','한국어')}${btn('viSub','Tiếng Việt')}</div>
 <progress id="meter951" aria-label="Lượt hiện tại"></progress>
 <div id="scroll951"><div class="middle951"><div id="orb95" data-tone="${mood}"><img src="assets/noli-shiba.webp" width="108" alt="Noli"><span id="face95"></span></div>
 <div id="status95" role="status"></div>
 <div id="line95"></div>
 <section class="cue951"><small>NHIỆM VỤ</small><p id="goal95"></p><p id="sample95"></p></section></div>
 <div id="history95" hidden><h3>Lịch sử phiên</h3><div></div></div></div>
 <div class="dock951">
 <form id="form95"><input id="text95" maxlength="240" autocomplete="off" aria-label="Câu trả lời" placeholder="Nhập câu trả lời"><button>Gửi</button></form>
 <div class="controls951">${control('history','Lịch sử')}${control('hear','Nghe lại')}${control('mic','Micro')}${control('hint','Gợi ý')}${control('skip','Bỏ qua')}</div></div></div>`,true);
 $('meter951').hidden=mode===2;
 $('form95').onfocusin=()=>box.classList.add('typing951');
 $('form95').onfocusout=()=>box.classList.remove('typing951');
 $('form95').onsubmit=e=>{e.preventDefault();submit($('text95').value)};
 box.querySelector('[data-do=skip]').hidden=mode===2;
 box.querySelector('[data-do=hint]').hidden=mode===2;
 $('text95').oninput=()=>{if(hands||mic){stop();status('Đang nhập')}};
 promptTurn();
}
function status(msg,phase=''){
 $('status95').textContent=msg;$('orb95').dataset.phase=phase;
 $('face95').textContent=({listen:'♫',think:'…',retry:'♡',talk:'♪',good:'★'})[phase]||['♡','✦','☾'][mood];
 const button=box.querySelector('[data-do=mic]');
 button.setAttribute('aria-pressed',String(phase==='listen'));
 button.querySelector('span').textContent=phase==='talk'?'Nói ngay':hands?'Tắt micro':'Micro';
}
function line(){
 const q=queue[pos];
 $('line95').innerHTML=q.kind==='talk'?'<strong lang="ko">'+(showKo?esc(q.ko):'•••')+'</strong><p>'+(showVi?esc(q.vi):'')+'</p>':
 q.kind==='ear'?'♪':esc(q.kind==='ko'?q.ko:q.vi);
 for(const [k,v] of [['koSub',showKo],['viSub',showVi]]){
   const b=box.querySelector('[data-do='+k+']');b.hidden=q.kind!=='talk'||(mode===2&&k==='viSub');b.setAttribute('aria-pressed',v);
 }
}
function promptTurn(){
 const q=queue[pos];
 box.querySelector('[data-do=hint]').hidden=mode!==1;
 helped=mode===0;
 $('meter951').max=queue.length;
 $('meter951').value=pos+1;
 toggleHistory(false);
 $('step95').textContent=mode===2?'Lượt '+(pos+1):(pos+1)+' / '+queue.length;
 line();
 $('goal95').textContent=mode===2?'Trả lời bằng tiếng Hàn':q.goal;
 $('sample95').textContent=mode===0?q.answers.split('/')[0]:'';
 $('text95').value='';
 status('Đến lượt bạn');
 if(q.kind==='talk'||q.kind==='ear')speak();
}
function speak(){
 const enable=hands;stop();hands=enable;
 const token=gen;
 status('Noli đang nói','talk');
 function done(ok){
   if(token!==gen)return;
   if(!ok)hands=false;
   if(hands)listen();else status(ok?'Đến lượt bạn':'Chưa phát được. Thử lại hoặc dùng bàn phím.');
 }
 window.KoreanVoice.speak(queue[pos].ko,{rate:pace||[.8,1,.9][mood],onEnd:()=>done(true),onError:()=>done(false)});
}
function listen(){
 stop();
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech)return status('Trình duyệt chưa hỗ trợ nhận giọng. Hãy nhập chữ.');
 const token=gen;
 try{
   mic=new Speech();mic.interimResults=true;mic.lang=queue[pos].kind==='ko'?'vi-VN':'ko-KR';
   mic.onresult=e=>{
     if(token!==gen)return;
     const result=e.results[e.resultIndex||0];
     const answer=result[0].transcript;
     if(result.isFinal===false){$('text95').value=answer;return}
     if(!answer.trim()){stop();status('Chưa nghe rõ. Chạm micro để thử lại.');return}
     mic=null;gen++;$('text95').value=answer;submit(answer);
   };
   mic.onerror=mic.onend=()=>{
     if(token!==gen)return;
     gen++;mic=null;hands=false;status('Micro đã dừng. Kiểm tra quyền, thử lại hoặc nhập chữ.');
   };
   hands=true;status('Đang nghe · tự gửi khi bạn ngừng nói','listen');mic.start();
 }catch{stop();status('Không mở được micro. Hãy nhập chữ.')}
}
function toggleHistory(open){
 $('history95').hidden=!open;
 box.querySelector('.middle951').hidden=open;
 box.querySelector('[data-do=history]').setAttribute('aria-pressed',String(open));
 $('scroll951').scrollTop=open?$('scroll951').scrollHeight:0;
}
function history(){
 $('history95').querySelector('div').innerHTML=log.length?log.map((x,i)=>'<p class="'+(i%2?'me951':'them951')+'">'+esc(x)+'</p>').join(''):'<p>Chưa có lượt trả lời.</p>';
}
function record(ok){
 const key=queue[pos].key;
 if(attempts.has(pos))return;
 attempts.add(pos);
 results.push({key,ok,helped,model:queue[pos].answers.split('/')[0],goal:queue[pos].goal});
}
async function submit(raw){
 const answer=raw.trim();if(!answer||pending)return;
 const auto=hands;stop();const q=queue[pos];
 if(mode===2){
   pending=true;const token=gen;
   status('Noli đang suy nghĩ…','think');
   $('text95').disabled=true;box.querySelector('[data-do=mic] span').textContent='Hủy chờ';
   const past=log.slice(-12).map((text,i)=>({text:text.slice(text.indexOf('·')+2),role:i%2?'user':'model'}));
   try{
     const reply=await client().generate({systemPrompt:'Roleplay in polite beginner Korean only. One short reply and question. Scene: '+scenes[scene].title+'. Tone: '+['gentle','energetic','calm'][mood]+'. Current line: '+q.ko,history:past,userMessage:answer});
     if(token!==gen)return;
     if(!reply?.trim())throw Error();
     queue.push({...q,ko:reply.trim(),vi:''});
   }catch{
     if(token===gen)status('Gemini chưa trả lời. Thử gửi lại hoặc kết thúc.');
     return;
   }finally{if(token===gen){pending=false;$('text95').disabled=false}}
 }else{
   const ok=matches(answer,q.answers);record(ok);
   if(!ok){
     status('Chưa khớp mẫu. Mình thử lại nhé!','retry');
     $('sample95').textContent='Mẫu · '+q.answers.split('/')[0];
     return;
   }
 }
 log.push('Noli · '+(q.kind==='talk'?q.ko:q.goal+' · '+(q.kind==='ko'?q.ko:q.vi)),'Bạn · '+answer);history();
 hands=auto;
 if(++pos===queue.length)return finish();
 promptTurn();
 if(mode!==2){
   $('orb95').classList.remove('cheer99');
   requestAnimationFrame(()=>{if($('orb95'))$('orb95').classList.add('cheer99')});
 }
}
function finish(){
 stop();pending=false;
 const seconds=Math.floor((Date.now()-start)/1000);
 const misses=results.filter(x=>!x.ok);
 let saved=true;
 if(results.length){
   const scores={...stats()};
   for(const {key,ok,helped} of results){
     scores[key]=assess(scores[key],ok,helped);
   }
   const prev=db.coach95;
   db.coach95={scores};
   saved=save();if(!saved)db.coach95=prev;
 }
 shell('Tổng kết',`<div class="pad95"><div class="hero95 celebrate99"><img src="assets/noli-shiba.webp" alt="" width="90"><h2>${pos===queue.length?'잘했어요!':'수고했어요!'}</h2>
 ${Math.floor(seconds/60)} phút ${seconds%60} giây · ${pos} lượt hoàn thành</div>
 ${mode===2?'Trò chuyện tự do · Không chấm điểm':`<p>${results.length?((results.length-misses.length)+'/'+results.length+' khớp mẫu lần đầu'):'Chưa có lượt chấm'} · ${results.filter(x=>x.ok&&!x.helped).length} lượt tự nhớ · ${hints} lần mở gợi ý</p>
 <p>${!results.length?'':saved?'Kết quả luyện được lưu trên thiết bị.':'Chưa lưu được kết quả.'}</p>
 ${misses.map(x=>'<p>'+esc(x.goal)+'<br><b>'+esc(x.model)+'</b></p>').join('')}`}
 <details id="history95"><summary>Xem lại lượt trả lời</summary><div></div></details>${btn('again','Luyện tiếp')}</div>`);
 history();queue=null;
}
box.onclick=e=>{
 const a=e.target.closest('button')?.dataset.do;if(!a)return;
 if(a==='close'){if(queue)return finish();box.close();return}
 if(a==='finish')return finish();
 if(pending){
   if(a==='mic'){stop();pending=false;$('text95').disabled=false;status('Đã bỏ qua phản hồi. Chạm micro để nói lại.')}
   return;
 }
 if(a==='again')return setup();
 if(['begin','ko','vi','ear','weak'].includes(a))return begin(a);
 if(a==='history')return toggleHistory($('history95').hidden);
 if(['mic','hear','hint'].includes(a))toggleHistory(false);
 if(a==='mic'){if(mic){stop();status('Đã tắt micro')}else listen()}
 if(a==='hear')speak();
 if(a==='koSub'){showKo=!showKo;line()}
 if(a==='viSub'){showVi=!showVi;line()}
 if(a==='hint'){
   const sample=$('sample95');
   if(!sample.textContent){helped=true;hints++;sample.textContent=queue[pos].answers.split('/')[0]}
   else sample.textContent='';
   sample.scrollIntoView({block:'nearest'});
 }
 if(a==='skip'){stop();record(false);if(++pos===queue.length)finish();else promptTurn()}
};
box.oncancel=e=>{if(queue){e.preventDefault();finish()}};
box.onclose=()=>{stop();log=[];box.replaceChildren()};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&box.open&&queue){stop();pending=false;$('text95').disabled=false;status('Đã tạm dừng. Bấm Micro để tiếp tục.')}
});
function fitViewport(){
 if(!box.open)return;
 const v=window.visualViewport;
 box.style.setProperty('--room951',(v?.height||innerHeight)+'px');
 box.style.setProperty('--top951',(v?.offsetTop||0)+'px');
}
window.visualViewport?.addEventListener('resize',fitViewport);
window.visualViewport?.addEventListener('scroll',fitViewport);
$('open95').onclick=()=>{setup();box.showModal();fitViewport()};
})();
