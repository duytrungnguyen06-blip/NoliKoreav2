"""Smoke-test the Pages subpath with a fresh Chrome profile and no Gemini key."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, width):
    page = browser.new_page(viewport={'width': width, 'height': 850})
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.url.startswith(url) and r.status >= 400 else None)
    page.route('https://**', lambda route: route.abort())
    page.add_init_script("""if (!localStorage.getItem("kla_v4_data")) localStorage.setItem("kla_wb_state_v1",JSON.stringify({lisAns:{r4_20:1}}))""")
    page.goto(url)
    def nav(view):
        page.locator(f'.nav-btn[data-view="{view}"]:visible').click()
        expect(page.locator(f'#{view}View')).to_be_visible()

    def check_width():
        layout = page.evaluate("""() => {
          const items = [...document.querySelectorAll('.view.active *,header *,nav *')];
          return [document.querySelector('.view.active').id, innerWidth, document.documentElement.scrollWidth,
            items.filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,7).map(e=>[e.tagName,e.className.toString(),e.getBoundingClientRect().right])];
        }""")
        print('Layout',layout,flush=True)
        assert layout[2] <= width+1, layout

    check_width()
    expect(page.locator('#today9 .cover')).to_be_visible()
    expect(page.locator('.nav-btn:visible')).to_have_count(5)
    page.locator('#today9 .go9').click()
    expect(page.locator('#focus9')).to_be_visible()
    meaning = page.locator('#focus9 [data-act=meaning]')
    meaning.click()
    expect(page.locator('#focus9 p.translation91')).to_be_hidden()
    def swipe(dx, dy):
        page.locator('#focus9 h2').evaluate('''(el,[dx,dy])=>{
          const fire=(type,x,y)=>{
            const t=new Touch({identifier:1,target:el,clientX:x,clientY:y});
            el.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:type==='touchstart'?[t]:[],changedTouches:[t]}));
          };
          fire('touchstart',160,200);
          fire('touchend',160+dx,200+dy);
        }''',[dx,dy])
    first = page.locator('#focus9 h2').inner_text()
    swipe(-80,160)
    expect(page.locator('#focus9 h2')).to_have_text(first)
    swipe(-100,3)
    expect(page.locator('#focus9 h2')).not_to_have_text(first)
    expect(page.locator('#focus9 p.translation91')).to_be_hidden()
    swipe(100,0)
    expect(page.locator('#focus9 h2')).to_have_text(first)
    meaning.click()
    expect(page.locator('#focus9 p.translation91')).to_be_visible()
    page.locator('#focus9 .go9').click()
    word = page.locator('#focus9 h2').inner_text()
    page.locator('#focus9 [data-act=fav]').click()
    expect(page.locator('#focus9 [data-act=fav]')).to_have_attribute('aria-pressed','true')
    page.reload()
    page.locator('#today9 .go9').click()
    expect(page.locator('#focus9 h2')).to_have_text(word)
    page.locator('#focus9 [data-act=grammar]').click()
    expect(page.locator('#inputGrammarCards .examples91').first).to_be_visible()
    page.locator('#inputGrammarCards .examples91 summary').first.click()
    expect(page.locator('#inputGrammarCards .grammar-examples-list').first).to_be_hidden()
    page.locator('#subPillDialogue').click()
    expect(page.locator('#inputDialoguePanel .dialogue-msg-content').first).to_be_visible()
    page.evaluate('closeStudyModal()')
    for view in ['practice','review','progress','curriculum']:
        nav(view)
        check_width()
        if view == 'progress':
            expect(page.locator('#milestones progress')).to_be_visible()
            expect(page.locator('#calendar99 span')).to_have_count(28)
            page.evaluate("SeoulUI.navigate('settings')")
            page.locator('#archive99 summary').click()
            expect(page.locator('#days99 button').first).to_be_visible()
            page.locator('#audio99').evaluate("el=>el.closest('details').open=true")
            page.locator('#audio99').click()
            expect(page.locator('#audioSize99')).to_contain_text('MB')
    expect(page.locator('.rail99 button')).to_have_count(8)
    expect(page.locator('.lesson-links9 [data-pack]')).to_have_count(8)
    page.locator('.lesson-links9').first.locator('button').nth(1).click()
    expect(page.locator('.qmap9')).to_be_visible()
    page.locator('.qmap9 summary').click()
    expect(page.locator('.qmap9 details button')).to_have_count(20)
    page.locator('.qmap9 details button').last.click()
    expect(page.locator('.wb-q-card:focus')).to_be_visible()
    page.evaluate('NoliWorkbook.closeReview()')
    expect(page.locator('.lesson-card[data-study]')).to_have_count(8)
    page.locator('.wb-hub-btn').first.click()
    expect(page.locator('#wbHubTabs .wb-hub-tab').first).to_be_visible()
    page.reload()
    nav('curriculum')
    if width > 900:
        page.locator('#globalSearchInput').fill('안녕하세요')
        page.locator('.search-result-item').first.click()
    else:
        page.locator('.lesson-card-title').first.click()
    expect(page.locator('#studyModal.active')).to_be_visible()
    page.evaluate("closeStudyModal()")
    page.wait_for_function('!!navigator.serviceWorker.controller')
    nav('curriculum')
    page.locator('#packs9 summary').click()
    pack = page.locator('#packs9 button').first
    expect(pack).to_be_enabled()
    pack.click()
    page.wait_for_function("document.querySelector('#packs9 button').textContent.startsWith('Đã tải')")
    page.context.set_offline(True)
    page.reload()
    nav('practice')
    page.locator('#open95').click()
    coach=page.locator('#coach95')
    expect(coach.locator('#scene95 option')).to_have_count(24)
    coach.locator('#scene95').select_option(index=0)
    expect(coach.locator('#title951')).to_have_text('Gặp bạn mới')
    coach.locator('#scene95').select_option(index=15)
    expect(coach.locator('#title951')).to_have_text('Cửa hàng trái cây')
    coach.locator('[data-do=begin]').click()
    def check_call(w,h):
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_function('''() => {
          const d=document.querySelector('#coach95');
          const inside=e=>{const r=e.getBoundingClientRect();
            return r.bottom<=innerHeight+1 && r.top>=-1 && r.left>=-1 && r.right<=innerWidth+1 && r.height>=44};
          return d.scrollWidth<=d.clientWidth+1 && ['[data-do=mic]','[data-do=finish]','#text95'].every(s=>inside(d.querySelector(s)))
            && d.querySelector('#scroll951').clientHeight>60;
        }''')
    if width==390:
        check_call(844,390)
        check_call(320,568)
    check_call(width,850)
    coach.locator('[data-do=history]').click()
    expect(coach.locator('#history95')).to_be_visible()
    coach.locator('[data-do=history]').click()
    expect(coach.locator('#line95')).to_be_visible()
    coach.locator('[data-do=viSub]').click()
    expect(coach.locator('#line95')).not_to_contain_text('Xin chào')
    coach.locator('[data-do=viSub]').click()
    for answer in ['안녕하세요','사과 얼마예요?', '사과 세 개 주세요','모두 얼마예요','여기요 감사합니다']:
        coach.locator('#text95').fill(answer)
        coach.locator('#text95').press('Enter')
    expect(coach).to_contain_text('3/4')
    expect(coach).to_contain_text('0 lượt tự nhớ')
    coach.locator('[data-do=again]').click()
    coach.locator('[data-do=weak]').click()
    expect(coach).to_contain_text('Hỏi giá táo')
    coach.locator('[data-do=hint]').click()
    expect(coach.locator('#sample95')).to_be_visible()
    coach.locator('[data-do=hint]').click()
    expect(coach.locator('#sample95')).to_be_hidden()
    coach.locator('[data-do=finish]').click()
    coach.locator('[data-do=again]').click()
    coach.locator('#limit99').select_option(index=0)
    coach.locator('[data-do=vi]').click()
    expect(coach.locator('#step95')).to_contain_text('1 / 3')
    expect(coach).to_contain_text('Nhập từ tiếng Hàn')
    coach.locator('[data-do=skip]').click()
    coach.locator('[data-do=finish]').click()
    coach.locator('[data-do=again]').click()
    # Simulate Gemini and speech callbacks without a key or access to a real mic.
    page.evaluate('''() => {
      const original=[KoreanAI.client,window.SpeechRecognition,KoreanVoice.speak];
      window.restore95=()=>{[KoreanAI.client,window.SpeechRecognition,KoreanVoice.speak]=original};
      KoreanAI.client={hasApiKey:()=>true,generate:async ({userMessage})=>{
        if(userMessage==='사과 얼마예요')return '천 원이에요.';
        throw Error('unexpected prompt');
      }};
      window.SpeechRecognition=class {start(){window.rec95=this}abort(){this.aborted=true}};
      KoreanVoice.speak=(text,opts)=>{window.speech95=opts};
    }''')
    coach.locator('#view99').select_option(index=1)
    coach.locator('#rate99').select_option(index=1)
    coach.locator('#mode95').select_option(index=2)
    coach.locator('[data-do=begin]').click()
    coach.locator('[data-do=mic]').click()
    expect(coach.locator('#line95')).to_contain_text('•••')
    coach.locator('[data-do=koSub]').click()
    assert page.evaluate('speech95.rate===0.75')
    page.evaluate("rec95.onresult({results:[[{transcript:'사과 얼마예요'}]]})")
    expect(coach.locator('#line95')).to_contain_text('천 원이에요.')
    page.evaluate('speech95.onEnd()')
    expect(coach.locator('#status95')).to_contain_text('Đang nghe')
    coach.locator('[data-do=finish]').click()
    assert page.evaluate('!!rec95.aborted')
    page.evaluate('restore95()')
    coach.locator('[data-do=close]').click()
    nav('curriculum')
    expect(page.locator('.lesson-card[data-study]')).to_have_count(8)
    nav('curriculum')
    page.evaluate("""async () => {
        const lessons=db.stages[0].books[0].lessons;
        const file=AUDIO_MAP[lessons[0].id].tracks[0].file;
        const r=await fetch(file,{headers:{Range:'bytes=0-31'}});
        if(r.status!==206 || (await r.arrayBuffer()).byteLength!==32) throw Error('audio range');
        for(const [i,l] of lessons.entries()){
          const card=document.querySelectorAll('.lesson-card[data-study]')[i];
          card.click();
          if(!document.querySelector('#studyModal.active'))throw Error('open '+l.id);
          closeStudyModal();
          const review=WORKBOOK_REVIEWS.find(r=>r.lessons.includes(l.id));
          const q=review.listening.questions[i];
          NoliWorkbook.openReview(review.id,'listening');
          NoliWorkbook.answerListening(review.id,q.num,q.answer===0?1:0);
          NoliWorkbook.closeReview();
        }
    }""")
    page.reload()
    nav('review')
    assert page.evaluate("db.workbook.lisAns.r4_20") == 1
    expect(page.locator('#errors9 button')).to_have_count(8)
    page.evaluate("""() => {
        for(const key of Object.keys(db.workbook.errors)){
          NoliWorkbook.retry(key);
          const card=document.getElementById('wb9-'+key);
          if(!card || card.querySelector('.correct,.wrong'))throw Error('retry '+key);
          const [rid,,num]=key.split(':');
          const q=WORKBOOK_REVIEWS.find(r=>r.id===rid).listening.questions.find(q=>q.num===+num);
          card.querySelectorAll('.wb-choice-chip')[q.answer].click();
          if(db.workbook.errors[key].streak!==1)throw Error('grade '+key);
          NoliWorkbook.closeReview();
        }
    }""")
    # Real textbook item and session handoff on an offline profile.
    nav('curriculum')
    page.evaluate("SeoulUI.setTheme('dark')")
    page.locator('.lesson-card-title').nth(5).click()
    page.locator('.focus-entry').click()
    for i in range(8):
        page.locator('#focus9 .go9').click()
    expect(page.locator('#focus9 h2')).to_have_text('사과')
    expect(page.locator('#focus9 .scene')).to_be_visible()
    assert page.evaluate("document.querySelector('#focus9 .reader').scrollWidth<=innerWidth")
    page.evaluate("""() => {
        for(let i=9;i<28;i++)document.querySelector('#focus9 .go9').click();
    }""")
    page.locator('#focus9 .go9').click()
    expect(page.locator('#recallTab.active')).to_be_visible()
    page.evaluate('closeStudyModal()')
    page.reload()
    expect(page.locator('#today9 .cover h2')).to_have_text('Mua sắm')
    page.locator('#today9 .go9').click()
    expect(page.locator('#recallTab.active')).to_be_visible()
    # Restore the first daily checkpoint, then undo the restore in a disposable offline profile.
    if width==390:
        page.evaluate('closeStudyModal(); SeoulUI.navigate("settings")')
        page.locator('#archive99 summary').click()
        expect(page.locator('#days99 > div')).to_have_count(1)
        assert page.evaluate('!!db.coach95')
        page.once('dialog',lambda dialog: dialog.accept())
        with page.expect_navigation():
            page.locator('#days99 button').last.click()
        page.wait_for_function('!!window.db')
        assert page.evaluate('!db.coach95 && db.workbook.lisAns.r4_20===1')
        nav('progress')
        page.locator('#progressView .studio-tools button').first.click()
        expect(page.locator('#settingsView')).to_be_visible()
        page.locator('#archive99').evaluate('el=>el.open=true')
        page.on('dialog',lambda dialog: dialog.accept())
        page.locator('#undo99').click()
        assert page.evaluate('!!db.coach95 && db.workbook.lisAns.r4_20===1')
    page.close()
    if errors:
        raise RuntimeError(errors)
    print(f'Chrome {width}px: OK')


with TemporaryDirectory() as root, sync_playwright() as p:
    Path(root, 'NoliKoreav2').symlink_to(Path('site').resolve(), target_is_directory=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=root)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = p.chromium.launch(channel='chrome')
            for width in (1280, 390, 320):
                exercise(browser, f'http://127.0.0.1:{server.server_port}/NoliKoreav2/', width)
            browser.close()
        finally:
            server.shutdown()
