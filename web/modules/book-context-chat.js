/**
 * NoliKorea V6 — Context-Aware Textbook Conversation Engine (100% Offline, No API Key Required)
 * Powers "Noli · Luyện theo sách" using lesson scenarios, vocabulary lookup,
 * grammar/conjugation coaching, and dynamic suggestions — works for Seoul 1A & future books (1B, 2A+).
 */
window.NoliBookContext = (() => {
  'use strict';

  const clean = (s) =>
    (s || '').replace(/[\s.,?!~·:;'"()\[\]{}]+/g, '').trim().toLowerCase();

  const hasHangul = (s) => /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(s || '');

  // Common un-conjugated dictionary forms (원형) -> polite spoken forms (-아요/어요)
  const DICT_FORM_TIPS = [
    ['공부하다', '공부해요'],
    ['일하다', '일해요'],
    ['운동하다', '운동해요'],
    ['수영하다', '수영해요'],
    ['따뜻하다', '따뜻해요'],
    ['시원하다', '시원해요'],
    ['심심하다', '심심해요'],
    ['피곤하다', '피곤해요'],
    ['먹다', '먹어요'],
    ['읽다', '읽어요'],
    ['마시다', '마셔요'],
    ['보다', '봐요'],
    ['만나다', '만나요'],
    ['사다', '사요'],
    ['자다', '자요'],
    ['가다', '가요'],
    ['오다', '와요'],
    ['배우다', '배워요'],
    ['가르치다', '가르쳐요'],
    ['덥다', '더워요'],
    ['춥다', '추워요'],
    ['어렵다', '어려워요'],
    ['쉽다', '쉬워요'],
    ['맵다', '매워요'],
    ['무겁다', '무거워요'],
    ['가볍다', '가벼워요'],
    ['가깝다', '가까워요'],
    ['듣다', '들어요'],
    ['걷다', '걸어요'],
    ['치다', '쳐요'],
    ['타다', '타요'],
    ['있다', '있어요'],
    ['없다', '없어요'],
  ];

  // Rich multi-turn scenarios strictly aligned with Seoul National University Korean 1A (Lessons 1–8)
  const SCENARIOS = {
    l_snu1a_01: {
      welcome: '안녕하세요! 저는 노리예요. 처음 뵙겠습니다! 이름이 뭐예요?',
      turns: [
        {
          prompt: '안녕하세요! 저는 노리예요. 이름이 뭐예요?',
          vi: 'Xin chào! Mình là Noli. Tên bạn là gì?',
          sample: '안녕하세요? 저는 민수예요.',
          keywords: ['안녕', '저는', '이름', '이에요', '예요', '입니다', '반가'],
          suggestions: ['안녕하세요? 저는 민수예요.', '만나서 반가워요!', '저는 학생이에요.'],
          praise: '만나서 정말 반가워요! 이름이 멋지네요.',
        },
        {
          prompt: '어느 나라 사람이에요?',
          vi: 'Bạn là người nước nào?',
          sample: '저는 베트남 사람이에요.',
          keywords: ['베트남', '한국', '미국', '중국', '일본', '영국', '독일', '프랑스', '사람', '나라'],
          suggestions: ['저는 베트남 사람이에요.', '저는 한국 사람이에요.', '아니요, 미국 사람이 아닙니다.'],
          praise: '아, 그렇군요! 정말 반가워요.',
        },
        {
          prompt: '직업은 무엇입니까? 학생이에요?',
          vi: 'Nghề nghiệp của bạn là gì? Bạn là học sinh/sinh viên phải không?',
          sample: '네, 저는 학생이에요.',
          keywords: ['학생', '회사원', '선생님', '의사', '기자', '직업', '네', '아니요', '입니다', '이에요', '예요'],
          suggestions: ['네, 저는 학생이에요.', '아니요, 회사원이에요.', '저는 선생님입니다.'],
          praise: '멋져요! 한국어 공부를 열심히 하시네요.',
        },
        {
          prompt: '혹시 의사입니까? 아니면 선생님입니까?',
          vi: 'Bạn có phải là bác sĩ hay giáo viên không?',
          sample: '아니요, 저는 의사가 아닙니다. 학생입니다.',
          keywords: ['아니요', '아닙니다', '아니에요', '네', '의사', '선생님', '학생', '회사원', '기자'],
          suggestions: ['아니요, 저는 의사가 아닙니다.', '네, 영어 선생님입니다.', '아니요, 저는 학생이에요.'],
          praise: '정확하게 잘 대답했어요! (Rất chuẩn cấu trúc N이/가 아닙니다!)',
        },
        {
          prompt: '오늘 이야기해서 정말 반가웠어요! 헤어질 때 어떻게 인사해요?',
          vi: 'Hôm nay nói chuyện vui lắm! Khi tạm biệt mình chào thế nào nhỉ?',
          sample: '안녕히 계세요. 또 만나요!',
          keywords: ['안녕히', '계세요', '가세요', '반가', '감사', '고마', '또'],
          suggestions: ['안녕히 계세요!', '안녕히 가세요!', '만나서 반갑습니다!'],
          praise: '완벽해요! 1과 소개 표현을 아주 잘 익혔네요!',
        },
      ],
    },
    b1a_l2: {
      welcome: '안녕하세요! 2과 물건 연습해 볼까요? 지금 책상 위에 뭐가 있어요?',
      turns: [
        {
          prompt: '지금 책상 위에 뭐가 있어요?',
          vi: 'Bây giờ trên bàn của bạn có những đồ vật gì?',
          sample: '책하고 공책이 있어요.',
          keywords: ['책', '공책', '볼펜', '연필', '지우개', '필통', '가방', '시계', '휴대폰', '사전', '안경', '있어요', '없어요'],
          suggestions: ['책하고 공책이 있어요.', '볼펜하고 휴대폰이 있어요.', '가방하고 지갑이 있어요.'],
          praise: '우와, 공부 준비가 아주 잘 되어 있네요!',
        },
        {
          prompt: '이거는 한국어로 뭐예요? (✍️ Bút bi / Bút chì)',
          vi: 'Cái này trong tiếng Hàn gọi là gì? (Bút bi / Bút chì)',
          sample: '볼펜이에요.',
          keywords: ['볼펜', '연필', '지우개', '필통', '책상', '의자', '이에요', '예요'],
          suggestions: ['볼펜이에요.', '연필이에요.', '이거는 필통이에요.'],
          praise: '맞아요! 발음도 아주 좋아요.',
        },
        {
          prompt: '전자사전이나 한국어 사전이 있어요?',
          vi: 'Bạn có từ điển điện tử hay từ điển tiếng Hàn không?',
          sample: '아니요, 없어요. 휴대폰만 있어요.',
          keywords: ['네', '아니요', '있어요', '없어요', '사전', '휴대폰'],
          suggestions: ['네, 있어요.', '아니요, 없어요.', '전자사전은 없어요. 휴대폰이 있어요.'],
          praise: '잘 말했어요! 요즘은 휴대폰이 정말 편리하죠.',
        },
        {
          prompt: '가게에 왔다고 생각해 봐요. 지우개하고 볼펜을 사고 싶으면 어떻게 말해요?',
          vi: 'Giả sử bạn đang ở tiệm văn phòng phẩm, muốn xin cục tẩy và bút bi thì nói sao?',
          sample: '지우개하고 볼펜 좀 주세요.',
          keywords: ['주세요', '지우개', '볼펜', '공책', '연필', '하고', '와', '과'],
          suggestions: ['지우개하고 볼펜 좀 주세요.', '공책 좀 주세요.', '연필하고 필통 주세요.'],
          praise: '네, 여기 있어요! "주세요" 표현이 아주 자연스러워요.',
        },
        {
          prompt: '방에 침대와 냉장고가 있어요?',
          vi: 'Trong phòng bạn có giường và tủ lạnh không?',
          sample: '제 방에 침대는 있어요. 냉장고는 없어요.',
          keywords: ['침대', '냉장고', '책상', '의자', '창문', '있어요', '없어요', '네', '아니요'],
          suggestions: ['제 방에 침대와 책상이 있어요.', '냉장고는 없어요.', '네, 다 있어요.'],
          praise: '훌륭해요! 2과 "이거/그거/저거"와 "있어요/없어요"를 잘 쓰네요!',
        },
      ],
    },
    b1a_l3: {
      welcome: '안녕하세요! 3과 연습이에요. 지금 뭐 해요?',
      turns: [
        {
          prompt: '지금 뭐 해요?',
          vi: 'Bây giờ bạn đang làm gì?',
          sample: '한국어를 공부해요.',
          keywords: ['공부', '일해', '운동', '책', '읽어', '먹어', '마셔', '봐요', '배워', '자요', '숙제', '해요'],
          suggestions: ['한국어를 공부해요.', '책을 읽어요.', '커피를 마셔요.'],
          praise: '열심히 하시네요! 아주 멋져요.',
        },
        {
          prompt: '어디에서 한국어를 공부해요? 도서관에서 공부해요?',
          vi: 'Bạn học tiếng Hàn ở đâu? Có học ở thư viện không?',
          sample: '아니요, 집에서 공부해요.',
          keywords: ['집', '도서관', '학교', '커피숍', '회사', '에서', '안', '공부'],
          suggestions: ['집에서 공부해요.', '아니요, 도서관에서 공부 안 해요.', '커피숍에서 공부해요.'],
          praise: '좋아요! 장소 뒤에 "에서"를 아주 잘 붙였어요.',
        },
        {
          prompt: '오늘 커피숍이나 식당에 가요? 거기에서 뭐 해요?',
          vi: 'Hôm nay bạn có đi quán cà phê hay nhà hàng không? Ở đó bạn làm gì?',
          sample: '식당에서 밥을 먹어요.',
          keywords: ['식당', '밥', '먹어', '커피', '마셔', '친구', '만나', '백화점', '시장', '사요', '안'],
          suggestions: ['식당에서 밥을 먹어요.', '커피숍에서 커피를 마셔요.', '오늘 친구를 만나요.'],
          praise: '맛있겠어요! 저도 같이 가고 싶네요.',
        },
        {
          prompt: '오늘 공원에서 운동해요? 아니면 집에서 쉬어요?',
          vi: 'Hôm nay bạn có tập thể dục ở công viên không?',
          sample: '네, 공원에서 운동해요.',
          keywords: ['공원', '운동', '집', '텔레비전', '봐요', '자요', '안', '네', '아니요'],
          suggestions: ['네, 공원에서 운동해요.', '아니요, 운동 안 해요.', '집에서 텔레비전을 봐요.'],
          praise: '건강이 최고죠! 3과 "-아요/어요"와 "안" 부정을 아주 잘 쓰네요!',
        },
      ],
    },
    b1a_l4: {
      welcome: '안녕하세요! 4과 위치와 장소 연습해요. 오늘 어디에 가요?',
      turns: [
        {
          prompt: '오늘 어디에 가요?',
          vi: 'Hôm nay bạn đi đâu?',
          sample: '학교에 가요.',
          keywords: ['공항', '우체국', '은행', '약국', '병원', '서점', '빵집', '극장', '백화점', '기숙사', '학교', '식당', '찻집', '가요', '와요', '집'],
          suggestions: ['공항에 가요.', '백화점에 가요.', '서점에 가요.'],
          praise: '아, 거기에 가시는군요! 조심해서 다녀오세요.',
        },
        {
          prompt: '저기요, 약국이 어디에 있어요? (Gợi ý: 병원 뒤 / 옆 / 앞)',
          vi: 'Xin lỗi, hiệu thuốc ở đâu ạ? (phía sau / bên cạnh / phía trước bệnh viện)',
          sample: '약국은 병원 뒤에 있어요.',
          keywords: ['앞', '뒤', '옆', '안', '밖', '위', '아래', '사이', '오른쪽', '왼쪽', '병원', '은행', '있어요'],
          suggestions: ['약국은 병원 뒤에 있어요.', '병원 옆에 있어요.', '은행하고 병원 사이에 있어요.'],
          praise: '아, 감사합니다! 길 안내가 정말 명확해요.',
        },
        {
          prompt: '휴대폰하고 가방은 지금 어디에 있어요?',
          vi: 'Điện thoại và cặp sách bây giờ đang ở đâu?',
          sample: '휴대폰은 책상 위에 있어요.',
          keywords: ['위', '아래', '안', '옆', '앞', '뒤', '책상', '가방', '침대', '있어요', '없어요'],
          suggestions: ['휴대폰은 책상 위에 있어요.', '가방 안에 있어요.', '가방 안에 없어요. 책상 위에 있어요.'],
          praise: '잘 찾았어요! 위치 명사를 정확하게 썼네요.',
        },
        {
          prompt: '인사동에 가 봤어요? 인사동에서 뭐 해요?',
          vi: 'Ở Insadong mọi người thường làm gì?',
          sample: '인사동에서 차를 마셔요. 찻집이 있어요.',
          keywords: ['차', '마셔', '찻집', '식당', '구경', '사요', '에서', '있어요', '인사동'],
          suggestions: ['인사동에서 차를 마셔요.', '인사동에는 찻집이 있어요.', '식당에서 밥을 먹어요.'],
          praise: '맞아요! "에 있어요"와 "에서 해요" 차이를 완벽하게 구분했어요!',
        },
      ],
    },
    b1a_l5: {
      welcome: '안녕하세요! 5과 날짜와 주말 이야기해 볼까요? 오늘이 무슨 요일이에요?',
      turns: [
        {
          prompt: '오늘이 무슨 요일이에요? (월/화/수/목/금/토/일요일)',
          vi: 'Hôm nay là thứ mấy?',
          sample: '오늘은 금요일이에요.',
          keywords: ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일', '주말', '평일'],
          suggestions: ['오늘은 금요일이에요.', '오늘은 수요일이에요.', '오늘은 토요일이에요.'],
          praise: '맞아요! 요일 이름을 아주 잘 기억하고 있네요.',
        },
        {
          prompt: '지난주 주말에 뭐 했어요? (Nhớ chia quá khứ -았/었어요 nhé!)',
          vi: 'Cuối tuần trước bạn đã làm gì?',
          sample: '친구를 만나고 쇼핑했어요.',
          keywords: ['만났어요', '먹었어요', '샀어요', '마셨어요', '봤어요', '공부했어요', '운동했어요', '쇼핑했어요', '했어요', '갔어요', '쉬었어요'],
          suggestions: ['친구를 만나고 쇼핑했어요.', '식당에서 한국 음식을 먹었어요.', '집에서 영화를 봤어요.'],
          praise: '재미있었겠어요! 과거형 "-았/었어요"를 아주 자연스럽게 썼네요.',
        },
        {
          prompt: '이번 주 금요일에 약속이 있어요?',
          vi: 'Thứ Sáu tuần này bạn có cuộc hẹn nào không?',
          sample: '네, 금요일에 약속이 있어요. 친구하고 같이 영화를 봐요.',
          keywords: ['약속', '있어요', '없어요', '친구', '영화', '파티', '네', '아니요', '같이'],
          suggestions: ['네, 금요일에 약속이 있어요.', '친구하고 같이 영화를 봐요.', '아니요, 약속이 없어요.'],
          praise: '좋은 계획이네요! 즐거운 시간 보내세요.',
        },
        {
          prompt: '생일이 몇 월 며칠이에요? (Số Hán-Hàn: 일/이/삼/사/오...)',
          vi: 'Sinh nhật của bạn là ngày mấy tháng mấy?',
          sample: '오월 구 일이에요.',
          keywords: ['월', '일', '며칠', '언제', '일', '이', '삼', '사', '오', '유', '칠', '팔', '구', '시'],
          suggestions: ['오월 구 일이에요.', '유월 팔 일이에요.', '시월 십 일이에요.'],
          praise: '오, 기억해 둘게요! 5과 날짜와 과거 표현을 아주 잘 했어요!',
        },
      ],
    },
    b1a_l6: {
      welcome: '어서 오세요! 6과 식당/쇼핑 역할극 해 봐요. 여기 앉으세요! 뭐 좋아해요?',
      turns: [
        {
          prompt: '어서 오세요! 한국 음식 중에서 뭐 좋아해요?',
          vi: 'Chào mừng quý khách! Trong các món Hàn bạn thích ăn món gì?',
          sample: '저는 비빔밥을 좋아해요.',
          keywords: ['비빔밥', '불고기', '갈비탕', '김치찌개', '냉면', '라면', '김밥', '돈가스', '좋아', '음식'],
          suggestions: ['저는 비빔밥을 좋아해요.', '불고기하고 김치찌개를 좋아해요.', '메뉴 좀 주세요.'],
          praise: '정말 맛있는 메뉴를 고르셨네요!',
        },
        {
          prompt: '주문하시겠어요? 몇 그릇 드릴까요? (Nhớ dùng 한/두/세/네 + 그릇/병/잔!)',
          vi: 'Quý khách gọi món gì ạ? Mấy suất ạ?',
          sample: '비빔밥 한 그릇하고 갈비탕 한 그릇 주세요.',
          keywords: ['주세요', '그릇', '병', '잔', '개', '한', '두', '세', '네', '다섯', '비빔밥', '갈비탕', '불고기', '김밥', '라면', '냉면'],
          suggestions: ['비빔밥 한 그릇 주세요.', '갈비탕 두 그릇 주세요.', '비빔밥 한 그릇하고 콜라 두 잔 주세요.'],
          praise: '네, 알겠습니다! 잠깐만 기다리세요. (Số thuần Hàn + lượng từ chuẩn luôn!)',
        },
        {
          prompt: '이제 과일 가게예요! 사과하고 오렌지가 아주 싱싱해요. 뭐 살 거예요?',
          vi: 'Giờ sang tiệm hoa quả nhé! Táo và cam tươi lắm, bạn muốn hỏi giá hay mua mấy quả?',
          sample: '이 사과는 얼마예요? 사과 세 개 주세요.',
          keywords: ['얼마', '사과', '오렌지', '딸기', '수박', '개', '주세요', '원', '한', '두', '세', '네', '다섯', '여섯'],
          suggestions: ['이 사과는 얼마예요?', '사과 세 개 주세요.', '오렌지 네 개하고 수박 한 개 주세요.'],
          praise: '세 개에 이천 원이에요! 여기 있습니다. 6과 쇼핑 한국어가 수준급이네요!',
        },
      ],
    },
    b1a_l7: {
      welcome: '안녕하세요! 7과 날씨 연습이에요. 오늘 날씨가 어때요?',
      turns: [
        {
          prompt: '오늘 날씨가 어때요? (따뜻해요 / 더워요 / 시원해요 / 추워요 / 맑아요)',
          vi: 'Thời tiết hôm nay thế nào?',
          sample: '오늘은 맑고 따뜻해요.',
          keywords: ['맑', '흐리', '흐려', '따뜻', '더워', '덥', '시원', '추워', '춥', '비', '눈', '바람', '좋'],
          suggestions: ['오늘은 맑고 따뜻해요.', '조금 더워요.', '비가 오고 바람이 불어요.'],
          praise: '아, 그렇군요! 날씨 표현을 아주 자연스럽게 말했어요.',
        },
        {
          prompt: '어느 계절을 제일 좋아해요? 봄, 여름, 가을, 겨울 중에서요?',
          vi: 'Bạn thích mùa nào nhất trong 4 mùa xuân, hạ, thu, đông?',
          sample: '가을을 좋아해요. 가을은 시원하고 하늘이 맑아요.',
          keywords: ['봄', '여름', '가을', '겨울', '꽃', '수영', '단풍', '스키', '좋아', '시원', '따뜻'],
          suggestions: ['가을을 좋아해요. 시원하고 맑아요.', '봄에는 꽃이 피고 따뜻해요.', '겨울에는 눈이 오고 스키를 타요.'],
          praise: '저도 그 계절 정말 좋아해요!',
        },
        {
          prompt: '여름하고 겨울을 "-지만"을 써서 비교해 볼까요?',
          vi: 'Thử dùng "-지만" (nhưng) để so sánh mùa hè và mùa đông hoặc việc học tiếng Hàn nhé!',
          sample: '서울의 여름은 덥지만 겨울은 춥습니다.',
          keywords: ['지만', '하지만', '더워', '덥', '추워', '춥', '어려', '쉬워', '재미'],
          suggestions: ['서울의 여름은 덥지만 겨울은 춥습니다.', '한국어는 어렵지만 재미있어요.', '비가 오지만 따뜻합니다.'],
          praise: '대단해요! "-지만" 연결과 ㅂ 불규칙을 아주 멋지게 활용했어요!',
        },
      ],
    },
    b1a_l8: {
      welcome: '안녕하세요! 8과 주말 약속 정해 볼까요? 한국어 공부 어때요?',
      turns: [
        {
          prompt: '요즘 한국 생활이나 한국어 공부가 어때요? 주말에는 심심해요?',
          vi: 'Dạo này học tiếng Hàn thế nào? Cuối tuần có buồn chán không?',
          sample: '한국어 공부는 재미있지만 주말에는 조금 심심해요.',
          keywords: ['재미', '심심', '피곤', '좋', '어려', '바빠', '자주', '운동', '공부'],
          suggestions: ['공부는 재미있지만 주말에는 조금 심심해요.', '아주 좋아요!', '요즘 조금 피곤해요.'],
          praise: '그래요? 그럼 이번 주말에 같이 재미있는 거 해요!',
        },
        {
          prompt: '주말에 같이 뭐 할까요? ("-(으)ㄹ까요?"로 제안해 보세요!)',
          vi: 'Cuối tuần mình cùng làm gì nhé? (Thử rủ rê bằng -(으)ㄹ까요?)',
          sample: '우리 주말에 같이 영화 볼까요?',
          keywords: ['까요', '영화', '자전거', '등산', '산책', '농구', '축구', '테니스', '기타', '피아노', '게임', '식혜', '냉면', '같이'],
          suggestions: ['우리 주말에 같이 영화 볼까요?', '한강에서 자전거 탈까요?', '공원에서 산책할까요?'],
          praise: '좋아요! 아주 좋은 생각이에요!',
        },
        {
          prompt: '몇 시에 어디에서 만날까요? 거기에 어떻게 가요?',
          vi: 'Mấy giờ gặp ở đâu nhé? Đến đó bằng cách nào?',
          sample: '오후 두 시에 한강에서 만나요. 가까워요. 걸어서 가요.',
          keywords: ['시', '한강', '공원', '극장', '식당', '걸어서', '가까워', '타고', '만나', '가요', '네요'],
          suggestions: ['오후 두 시에 한강에서 만나요.', '가까워요. 걸어서 가요.', '날씨가 정말 좋네요!'],
          praise: '완벽해요! 그럼 주말에 만나요! 8과 제안 표현을 아주 자연스럽게 쓰네요!',
        },
      ],
    },
  };

  /**
   * Checks common beginner mistakes (un-conjugated dictionary forms, number+counter form, missing polite ending).
   */
  function detectGrammarTip(text, lessonId) {
    const t = (text || '').trim();
    if (!t || !hasHangul(t)) return '';

    // 1. Dictionary form (-다) used in spoken reply
    for (const [dictForm, polite] of DICT_FORM_TIPS) {
      if (t.includes(dictForm)) {
        return `(Mẹo ngữ pháp: khi giao tiếp lịch sự, hãy chia "${dictForm}" thành "${polite}" nhé!)`;
      }
    }

    // 2. Lesson 6 native Korean number contraction before counters (하나/둘/셋/넷 + 개/그릇/병/잔)
    if (/(하나|둘|셋|넷)\s*(개|그릇|병|잔|명|권)/.test(t)) {
      return `(Mẹo bài 6: trước lượng từ 개/그릇/병/잔, rút gọn 하나→한, 둘→두, 셋→세, 넷→네 nhé!)`;
    }

    // 3. Lesson 7/8 ㅂ irregular check (덥어요 / 춥어요 / 어렵어요 / 맵어요 / 가깝어요)
    if (/(덥어요|춥어요|어렵어요|쉽어요|맵어요|무겁어요|가볍어요|가깝어요)/.test(t)) {
      return `(Mẹo bất quy tắc ㅂ: bỏ ㅂ rồi thêm 우+어요 → 더워요, 추워요, 어려워요, 매워요, 가까워요!)`;
    }

    // 4. Lesson 8 ㄷ irregular check (듣어요 / 걷어요)
    if (/(듣어요|걷어요|걷어서)/.test(t)) {
      return `(Mẹo bất quy tắc ㄷ: đổi ㄷ thành ㄹ trước nguyên âm → 들어요, 걸어요, 걸어서!)`;
    }

    return '';
  }

  /**
   * Builds dynamic scenario turns for ANY book/lesson (future Seoul 1B, 2A–5B or user-created lessons).
   */
  function buildDynamicScenario(lesson) {
    const turns = [];
    const sits = (lesson?.situations || '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.includes('|'));

    sits.slice(0, 5).forEach((line) => {
      const [vi, ko] = line.split('|').map((x) => x.trim());
      if (!vi || !ko) return;
      const words = ko.split(/\s+/).filter((w) => w.length >= 2).slice(0, 4);
      turns.push({
        prompt: `이 상황을 한국어로 말해 볼까요? (${vi})`,
        vi,
        sample: ko,
        keywords: words.length ? words : [ko],
        suggestions: [ko, '네, 알겠어요.', '다시 말해 주세요.'],
        praise: '아주 자연스럽게 잘 표현했어요!',
      });
    });

    if (!turns.length && lesson?.items?.length) {
      lesson.items.slice(0, 4).forEach((it) => {
        if (!it.korean || !it.vi) return;
        turns.push({
          prompt: `"${it.vi}" — 한국어로 어떻게 말해요?`,
          vi: it.vi,
          sample: it.korean,
          keywords: [clean(it.korean)],
          suggestions: [it.korean, '잠깐만요, 힌트 주세요.'],
          praise: `맞아요! "${it.korean}" 발음도 연습해 봐요!`,
        });
      });
    }

    const first = turns[0];
    return {
      welcome: first
        ? `안녕하세요! "${lesson?.title || '이 과'}" 같이 연습해요! ${first.prompt}`
        : '안녕하세요! 노리예요. 오늘 배운 표현으로 같이 대화해 봐요!',
      turns: turns.length
        ? turns
        : [
            {
              prompt: '오늘 기분이 어때요? 배운 표현으로 한 문장 말해 보세요!',
              vi: 'Hôm nay bạn cảm thấy thế nào? Hãy thử nói 1 câu bằng kiến thức trong bài!',
              sample: '오늘 기분이 아주 좋아요!',
              keywords: ['안녕', '좋아', '공부', '해요', '이에요', '예요'],
              suggestions: ['안녕하세요! 반가워요.', '오늘 기분이 아주 좋아요!', '한국어 공부가 재미있어요.'],
              praise: '아주 잘하고 있어요!',
            },
          ],
    };
  }

  /**
   * Finds matching vocabulary item or example sentence from the active lesson (or whole book).
   */
  function lookupBookItem(userText, lesson, book) {
    const q = clean(userText);
    if (!q || q.length < 2) return null;

    const searchLessons = [];
    if (lesson) searchLessons.push(lesson);
    if (book?.lessons) {
      book.lessons.forEach((l) => {
        if (l !== lesson && l.items?.length) searchLessons.push(l);
      });
    }

    for (const l of searchLessons) {
      for (const it of l.items || []) {
        const ko = clean(it.korean);
        const vi = (it.vi || '').toLowerCase();
        if ((ko && ko.length >= 2 && (q.includes(ko) || ko.includes(q))) || (q.length >= 3 && !hasHangul(userText) && vi.includes(q))) {
          // Find an example sentence using this word if any
          let exLine = '';
          for (const raw of (l.examples || '').split('\n')) {
            const parts = raw.split('|');
            const filled = parts.length >= 2 ? parts[0].replace(/___/g, parts[1].trim()) : raw;
            if (filled.includes(it.korean.split(/\s|\(/)[0])) {
              exLine = parts[3] ? `${filled} (${parts[3].trim()})` : filled;
              break;
            }
          }
          return { item: it, lesson: l, example: exLine };
        }
      }
    }
    return null;
  }

  class ContextConversation {
    constructor() {
      this.book = null;
      this.lesson = null;
      this.scenario = null;
      this.turnIndex = 0;
    }

    start(book, lesson) {
      this.book = book || null;
      this.lesson = lesson || null;
      this.scenario =
        (lesson && SCENARIOS[lesson.id]) || buildDynamicScenario(lesson);
      this.turnIndex = 0;
      return this.scenario.welcome;
    }

    getCurrentTurn() {
      if (!this.scenario || !this.scenario.turns.length) return null;
      return this.scenario.turns[this.turnIndex % this.scenario.turns.length];
    }

    getSuggestions() {
      const turn = this.getCurrentTurn();
      if (!turn) {
        return ['안녕하세요! 반가워요.', '저는 베트남 사람이에요.', '한국어 공부가 재미있어요.'];
      }
      return (turn.suggestions || [turn.sample]).slice(0, 3);
    }

    reply(userText) {
      const raw = (userText || '').trim();
      const q = clean(raw);
      const turn = this.getCurrentTurn();
      if (!turn) {
        return '네, 잘 들었어요! 오늘 배운 표현으로 한 문장 더 말해 볼까요?';
      }

      // 1. User asks for a hint / translation / example
      if (/^(gợi ý|goi y|ví dụ|vi du|mẫu|mau|dịch|dich|help|\?|힌트|뜻)/i.test(raw)) {
        return `${turn.sample} (Gợi ý cho câu "${turn.vi}" — bạn thử gõ hoặc nói lại câu này xem!)`;
      }

      // 2. Grammar & conjugation check
      const grammarTip = detectGrammarTip(raw, this.lesson?.id);

      // 3. Check if user replied in Vietnamese (no Hangul)
      if (!hasHangul(raw)) {
        const hit = lookupBookItem(raw, this.lesson, this.book);
        if (hit) {
          const exText = hit.example ? ` Ví dụ: ${hit.example}` : '';
          return `"${hit.item.korean}"이에요! (${hit.item.vi}.${exText}) 이제 한국어로 대답해 볼까요? ${turn.prompt}`;
        }
        return `한국어로 말해 볼까요? (${turn.vi} — Thử mẫu: "${turn.sample}")`;
      }

      // 4. Evaluate relevance to current turn keywords or similarity to sample
      const kwMatched = (turn.keywords || []).some((kw) => q.includes(clean(kw)));
      const sim = window.NoliUtils
        ? window.NoliUtils.similarityRatio(raw, turn.sample)
        : 0;

      if (kwMatched || sim >= 55) {
        this.turnIndex = (this.turnIndex + 1) % this.scenario.turns.length;
        const nextTurn = this.getCurrentTurn();
        const tipPart = grammarTip ? ` ${grammarTip}` : '';
        if (this.turnIndex === 0) {
          return `${turn.praise}${tipPart} 이번 과 대화를 한 바퀴 다 끝냈어요! 다시 연습하거나 위에서 다른 과를 골라 보세요. ${nextTurn.prompt}`;
        }
        return `${turn.praise}${tipPart} ${nextTurn.prompt}`;
      }

      // 5. User brought up another vocabulary word from the book/lesson!
      const hit = lookupBookItem(raw, this.lesson, this.book);
      if (hit) {
        const tipPart = grammarTip ? ` ${grammarTip}` : '';
        const exText = hit.example ? ` 예문: ${hit.example}` : '';
        return `아, "${hit.item.korean}" (${hit.item.vi}) 표현을 쓰셨네요! 아주 좋아요.${tipPart}${exText} 그럼 다음 질문: ${turn.prompt}`;
      }

      // 6. Gentle coaching & retry on current turn (or advance if polite sentence)
      if (grammarTip) {
        return `잘 시도했어요! ${grammarTip} 참고: "${turn.sample}" — 다시 한 번 말해 볼까요?`;
      }

      // Advance smoothly if user wrote a natural polite Korean sentence
      if (/(요|니다|니까|까요|세요)[.?!]?$/.test(raw) && raw.length >= 4) {
        this.turnIndex = (this.turnIndex + 1) % this.scenario.turns.length;
        const nextTurn = this.getCurrentTurn();
        return `자연스럽게 잘 말했어요! (Mẫu bài học: "${turn.sample}") ${nextTurn.prompt}`;
      }

      return `좋은 시도예요! (${turn.vi} — Gợi ý mẫu câu trong sách: "${turn.sample}") 한 번 따라 말해 볼까요?`;
    }
  }

  return {
    create: () => new ContextConversation(),
    detectGrammarTip,
    lookupBookItem,
  };
})();
