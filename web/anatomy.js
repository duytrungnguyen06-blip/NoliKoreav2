/**
 * Korean Learning App (V7.1) — Sentence Anatomy Engine (SNU 1A Full Coverage)
 * Decomposes Korean words and sentences into grammatical capsules:
 * - Stems / Nouns / Verb Roots (covering Lessons 1–8)
 * - Particles (조사)
 * - Copulas / Tense / Conjugated Endings (어미) & Irregulars
 * - Idiomatic expressions
 */

(function () {
    'use strict';

    const PARTICLES = [
        { hangul: '에서', meaning: 'Ở / Tại (hành động)', role: 'particle' },
        { hangul: '으로', meaning: 'Bằng / Hướng về', role: 'particle' },
        { hangul: '한테', meaning: 'Đối với / Cho', role: 'particle' },
        { hangul: '에게', meaning: 'Đối với / Cho', role: 'particle' },
        { hangul: '부터', meaning: 'Từ (thời gian)', role: 'particle' },
        { hangul: '까지', meaning: 'Đến (thời gian/nơi)', role: 'particle' },
        { hangul: '하고', meaning: 'Và / Cùng với', role: 'particle' },
        { hangul: '이랑', meaning: 'Cùng với (có patchim)', role: 'particle' },
        { hangul: '은', meaning: 'Trợ từ chủ đề', role: 'particle' },
        { hangul: '는', meaning: 'Trợ từ chủ đề', role: 'particle' },
        { hangul: '이', meaning: 'Trợ từ chủ ngữ', role: 'particle' },
        { hangul: '가', meaning: 'Trợ từ chủ ngữ', role: 'particle' },
        { hangul: '을', meaning: 'Trợ từ tân ngữ', role: 'particle' },
        { hangul: '를', meaning: 'Trợ từ tân ngữ', role: 'particle' },
        { hangul: '에', meaning: 'Ở / Lúc / Đến', role: 'particle' },
        { hangul: '도', meaning: 'Cũng', role: 'particle' },
        { hangul: '의', meaning: 'Của', role: 'particle' },
        { hangul: '로', meaning: 'Bằng / Hướng về', role: 'particle' },
        { hangul: '와', meaning: 'Và / Với', role: 'particle' },
        { hangul: '과', meaning: 'Và / Với', role: 'particle' },
        { hangul: '랑', meaning: 'Cùng với', role: 'particle' }
    ];

    const ENDINGS = [
        { hangul: '을까요', meaning: '...nhé? / ...nhỉ? (rủ rê)', role: 'ending' },
        { hangul: 'ㄹ까요', meaning: '...nhé? / ...nhỉ? (rủ rê)', role: 'ending' },
        { hangul: '고 싶어요', meaning: 'Muốn...', role: 'ending' },
        { hangul: '습니다', meaning: 'Đuôi trần thuật trang trọng', role: 'ending' },
        { hangul: '습니까', meaning: 'Đuôi nghi vấn trang trọng', role: 'ending' },
        { hangul: '으세요', meaning: 'Hãy / Kính ngữ', role: 'ending' },
        { hangul: '네요', meaning: '...quá nhỉ! (cảm thán)', role: 'ending' },
        { hangul: '지만', meaning: 'Nhưng (tương phản)', role: 'ending' },
        { hangul: '으러', meaning: 'Để (mục đích đi/đến)', role: 'ending' },
        { hangul: '러', meaning: 'Để (mục đích đi/đến)', role: 'ending' },
        { hangul: '주세요', meaning: 'Làm ơn cho tôi...', role: 'expr' },
        { hangul: '얼마예요', meaning: 'Bao nhiêu tiền?', role: 'expr' },
        { hangul: '어때요', meaning: 'Như thế nào?', role: 'expr' },
        { hangul: '어떻습니까', meaning: 'Như thế nào ạ?', role: 'expr' },
        { hangul: '아니에요', meaning: 'Không phải là', role: 'ending' },
        { hangul: '아닙니다', meaning: 'Không phải là (trang trọng)', role: 'ending' },
        { hangul: '이에요', meaning: 'Là (sau patchim)', role: 'ending' },
        { hangul: '예요', meaning: 'Là (sau nguyên âm)', role: 'ending' },
        { hangul: '입니다', meaning: 'Là (trang trọng)', role: 'ending' },
        { hangul: '입니까', meaning: 'Có phải là...? (trang trọng)', role: 'ending' },
        { hangul: '있어요', meaning: 'Có / Ở', role: 'ending' },
        { hangul: '없어요', meaning: 'Không có / Không ở', role: 'ending' },
        { hangul: '안녕하세요', meaning: 'Xin chào', role: 'expr' },
        { hangul: '안녕하십니까', meaning: 'Xin chào (trang trọng)', role: 'expr' },
        { hangul: '감사합니다', meaning: 'Cảm ơn', role: 'expr' },
        { hangul: '고맙습니다', meaning: 'Cảm ơn', role: 'expr' },
        { hangul: '죄송합니다', meaning: 'Xin lỗi', role: 'expr' },
        { hangul: '미안해요', meaning: 'Xin lỗi', role: 'expr' },
        { hangul: '했어요', meaning: 'Đã làm (quá khứ)', role: 'ending' },
        { hangul: '했어요?', meaning: 'Đã làm chưa?', role: 'ending' },
        { hangul: '하세요', meaning: 'Hãy làm / Kính ngữ', role: 'ending' },
        { hangul: '합니다', meaning: 'Làm (trang trọng)', role: 'ending' },
        { hangul: '해요', meaning: 'Làm (lịch sự)', role: 'ending' },
        { hangul: '반가워요', meaning: 'Rất vui (gặp)', role: 'ending' },
        { hangul: '반갑습니다', meaning: 'Rất hân hạnh (gặp)', role: 'ending' },
        { hangul: '만나서', meaning: 'Gặp gỡ nên', role: 'stem' },
        { hangul: '겠어요', meaning: 'Sẽ / Chắc là', role: 'ending' },
        { hangul: '었어요', meaning: 'Đã (quá khứ)', role: 'ending' },
        { hangul: '았어요', meaning: 'Đã (quá khứ)', role: 'ending' },
        { hangul: '어요', meaning: 'Đuôi câu lịch sự (-어요)', role: 'ending' },
        { hangul: '아요', meaning: 'Đuôi câu lịch sự (-아요)', role: 'ending' },
        { hangul: '세요', meaning: 'Hãy / Kính ngữ', role: 'ending' }
    ];

    const STEMS = {
        // Lesson 1
        '저': { meaning: 'Tôi / Em', role: 'stem' },
        '제': { meaning: 'Tôi / Của tôi', role: 'stem' },
        '나': { meaning: 'Tôi / Mình', role: 'stem' },
        '내': { meaning: 'Của mình', role: 'stem' },
        '한국': { meaning: 'Hàn Quốc', role: 'stem' },
        '베트남': { meaning: 'Việt Nam', role: 'stem' },
        '미국': { meaning: 'Mỹ', role: 'stem' },
        '중국': { meaning: 'Trung Quốc', role: 'stem' },
        '일본': { meaning: 'Nhật Bản', role: 'stem' },
        '영국': { meaning: 'Anh Quốc', role: 'stem' },
        '독일': { meaning: 'Đức', role: 'stem' },
        '프랑스': { meaning: 'Pháp', role: 'stem' },
        '사람': { meaning: 'Người', role: 'stem' },
        '학생': { meaning: 'Học sinh / SV', role: 'stem' },
        '선생님': { meaning: 'Giáo viên', role: 'stem' },
        '회사원': { meaning: 'Nhân viên CT', role: 'stem' },
        '의사': { meaning: 'Bác sĩ', role: 'stem' },
        '기자': { meaning: 'Phóng viên', role: 'stem' },
        '이름': { meaning: 'Tên', role: 'stem' },
        '명함': { meaning: 'Danh thiếp', role: 'stem' },
        '직업': { meaning: 'Nghề nghiệp', role: 'stem' },
        '나라': { meaning: 'Đất nước', role: 'stem' },
        '어느': { meaning: 'Nào', role: 'stem' },
        '영어': { meaning: 'Tiếng Anh', role: 'stem' },
        '한국어': { meaning: 'Tiếng Hàn', role: 'stem' },
        '여러분': { meaning: 'Mọi người', role: 'stem' },
        '네': { meaning: 'Vâng / Dạ', role: 'expr' },
        '아니요': { meaning: 'Không', role: 'expr' },

        // Lesson 2
        '책상': { meaning: 'Bàn học', role: 'stem' },
        '의자': { meaning: 'Ghế ngồi', role: 'stem' },
        '책': { meaning: 'Sách', role: 'stem' },
        '공책': { meaning: 'Vở ghi', role: 'stem' },
        '볼펜': { meaning: 'Bút bi', role: 'stem' },
        '연필': { meaning: 'Bút chì', role: 'stem' },
        '지우개': { meaning: 'Cục tẩy', role: 'stem' },
        '필통': { meaning: 'Hộp bút', role: 'stem' },
        '가방': { meaning: 'Cặp / Ba lô', role: 'stem' },
        '시계': { meaning: 'Đồng hồ [시게]', role: 'stem' },
        '모자': { meaning: 'Mũ / Nón', role: 'stem' },
        '우산': { meaning: 'Ô / Dù', role: 'stem' },
        '신문': { meaning: 'Báo chí', role: 'stem' },
        '카메라': { meaning: 'Máy ảnh', role: 'stem' },
        '사전': { meaning: 'Từ điển', role: 'stem' },
        '전자사전': { meaning: 'Từ điển điện tử', role: 'stem' },
        '안경': { meaning: 'Kính mắt', role: 'stem' },
        '휴대폰': { meaning: 'Điện thoại', role: 'stem' },
        '창문': { meaning: 'Cửa sổ', role: 'stem' },
        '지도': { meaning: 'Bản đồ', role: 'stem' },
        '지갑': { meaning: 'Ví tiền', role: 'stem' },
        '침대': { meaning: 'Giường', role: 'stem' },
        '냉장고': { meaning: 'Tủ lạnh', role: 'stem' },
        '이거': { meaning: 'Cái này', role: 'stem' },
        '그거': { meaning: 'Cái đó', role: 'stem' },
        '저거': { meaning: 'Cái kia', role: 'stem' },
        '무엇': { meaning: 'Cái gì', role: 'stem' },
        '뭐': { meaning: 'Cái gì', role: 'stem' },

        // Lesson 3 & 4 (Daily verbs & Places)
        '공부': { meaning: 'Học tập', role: 'stem' },
        '일': { meaning: 'Công việc / Ngày', role: 'stem' },
        '운동': { meaning: 'Thể thao', role: 'stem' },
        '숙제': { meaning: 'Bài tập', role: 'stem' },
        '아르바이트': { meaning: 'Làm thêm', role: 'stem' },
        '먹': { meaning: 'Ăn (먹다)', role: 'stem' },
        '마시': { meaning: 'Uống (마시다)', role: 'stem' },
        '마셔': { meaning: 'Uống (마시다)', role: 'stem' },
        '읽': { meaning: 'Đọc (읽다)', role: 'stem' },
        '보': { meaning: 'Xem (보다)', role: 'stem' },
        '봐': { meaning: 'Xem (보+아)', role: 'stem' },
        '봤': { meaning: 'Đã xem', role: 'stem' },
        '만나': { meaning: 'Gặp (만나다)', role: 'stem' },
        '만났': { meaning: 'Đã gặp', role: 'stem' },
        '가': { meaning: 'Đi (가다)', role: 'stem' },
        '갔': { meaning: 'Đã đi', role: 'stem' },
        '오': { meaning: 'Đến (오다)', role: 'stem' },
        '와': { meaning: 'Đến (오+아)', role: 'stem' },
        '사': { meaning: 'Mua (사다)', role: 'stem' },
        '샀': { meaning: 'Đã mua', role: 'stem' },
        '자': { meaning: 'Ngủ (자다)', role: 'stem' },
        '배우': { meaning: 'Học hỏi', role: 'stem' },
        '배워': { meaning: 'Học (배우+어)', role: 'stem' },
        '가르치': { meaning: 'Dạy', role: 'stem' },
        '도서관': { meaning: 'Thư viện', role: 'stem' },
        '집': { meaning: 'Nhà', role: 'stem' },
        '백화점': { meaning: 'TT thương mại', role: 'stem' },
        '시장': { meaning: 'Chợ', role: 'stem' },
        '공원': { meaning: 'Công viên', role: 'stem' },
        '커피숍': { meaning: 'Quán cà phê', role: 'stem' },
        '극장': { meaning: 'Rạp phim', role: 'stem' },
        '학교': { meaning: 'Trường học', role: 'stem' },
        '식당': { meaning: 'Nhà hàng', role: 'stem' },
        '회사': { meaning: 'Công ty', role: 'stem' },
        '노래방': { meaning: 'Karaoke', role: 'stem' },
        'PC방': { meaning: 'Quán Net', role: 'stem' },
        '공항': { meaning: 'Sân bay', role: 'stem' },
        '우체국': { meaning: 'Bưu điện', role: 'stem' },
        '대사관': { meaning: 'Đại sứ quán', role: 'stem' },
        '은행': { meaning: 'Ngân hàng', role: 'stem' },
        '가게': { meaning: 'Cửa hàng', role: 'stem' },
        '약국': { meaning: 'Hiệu thuốc', role: 'stem' },
        '병원': { meaning: 'Bệnh viện', role: 'stem' },
        '미용실': { meaning: 'Tiệm tóc', role: 'stem' },
        '서점': { meaning: 'Hiệu sách', role: 'stem' },
        '빵집': { meaning: 'Tiệm bánh', role: 'stem' },
        '화장실': { meaning: 'Nhà vệ sinh', role: 'stem' },
        '기숙사': { meaning: 'Ký túc xá', role: 'stem' },
        '찻집': { meaning: 'Quán trà', role: 'stem' },
        '앞': { meaning: 'Trước', role: 'stem' },
        '뒤': { meaning: 'Sau', role: 'stem' },
        '옆': { meaning: 'Bên cạnh', role: 'stem' },
        '안': { meaning: 'Bên trong', role: 'stem' },
        '밖': { meaning: 'Bên ngoài', role: 'stem' },
        '위': { meaning: 'Trên', role: 'stem' },
        '아래': { meaning: 'Dưới', role: 'stem' },
        '사이': { meaning: 'Giữa', role: 'stem' },
        '오른쪽': { meaning: 'Bên phải', role: 'stem' },
        '왼쪽': { meaning: 'Bên trái', role: 'stem' },
        '여기': { meaning: 'Ở đây', role: 'stem' },
        '어디': { meaning: 'Ở đâu', role: 'stem' },

        // Lesson 5 & 6
        '지금': { meaning: 'Bây giờ', role: 'stem' },
        '오늘': { meaning: 'Hôm nay', role: 'stem' },
        '내일': { meaning: 'Ngày mai', role: 'stem' },
        '어제': { meaning: 'Hôm qua', role: 'stem' },
        '주말': { meaning: 'Cuối tuần', role: 'stem' },
        '평일': { meaning: 'Ngày thường', role: 'stem' },
        '지난주': { meaning: 'Tuần trước', role: 'stem' },
        '이번주': { meaning: 'Tuần này', role: 'stem' },
        '다음주': { meaning: 'Tuần sau', role: 'stem' },
        '언제': { meaning: 'Khi nào', role: 'stem' },
        '며칠': { meaning: 'Ngày mấy', role: 'stem' },
        '약속': { meaning: 'Cuộc hẹn', role: 'stem' },
        '친구': { meaning: 'Bạn bè', role: 'stem' },
        '비빔밥': { meaning: 'Cơm trộn', role: 'stem' },
        '불고기': { meaning: 'Thịt nướng', role: 'stem' },
        '갈비탕': { meaning: 'Canh sườn', role: 'stem' },
        '김치찌개': { meaning: 'Canh kim chi', role: 'stem' },
        '냉면': { meaning: 'Mì lạnh', role: 'stem' },
        '라면': { meaning: 'Mì gói', role: 'stem' },
        '김밥': { meaning: 'Cơm cuộn', role: 'stem' },
        '돈가스': { meaning: 'Thịt chiên xù', role: 'stem' },
        '식혜': { meaning: 'Nước gạo ngọt', role: 'stem' },
        '사과': { meaning: 'Quả táo', role: 'stem' },
        '오렌지': { meaning: 'Quả cam', role: 'stem' },
        '딸기': { meaning: 'Dâu tây', role: 'stem' },
        '수박': { meaning: 'Dưa hấu', role: 'stem' },
        '물': { meaning: 'Nước', role: 'stem' },
        '밥': { meaning: 'Cơm', role: 'stem' },
        '원': { meaning: 'Won', role: 'stem' },

        // Lesson 7 & 8 + Irregulars
        '날씨': { meaning: 'Thời tiết', role: 'stem' },
        '사계절': { meaning: 'Bốn mùa', role: 'stem' },
        '봄': { meaning: 'Mùa xuân', role: 'stem' },
        '여름': { meaning: 'Mùa hè', role: 'stem' },
        '가을': { meaning: 'Mùa thu', role: 'stem' },
        '겨울': { meaning: 'Mùa đông', role: 'stem' },
        '비': { meaning: 'Mưa', role: 'stem' },
        '눈': { meaning: 'Tuyết', role: 'stem' },
        '바람': { meaning: 'Gió', role: 'stem' },
        '추워': { meaning: 'Lạnh (ㅂ irr.: 춥다)', role: 'stem' },
        '더워': { meaning: 'Nóng (ㅂ irr.: 덥다)', role: 'stem' },
        '어려워': { meaning: 'Khó (ㅂ irr.: 어렵다)', role: 'stem' },
        '쉬워': { meaning: 'Dễ (ㅂ irr.: 쉽다)', role: 'stem' },
        '매워': { meaning: 'Cay (ㅂ irr.: 맵다)', role: 'stem' },
        '가까워': { meaning: 'Gần (ㅂ irr.: 가깝다)', role: 'stem' },
        '가벼워': { meaning: 'Nhẹ (ㅂ irr.: 가볍다)', role: 'stem' },
        '무거워': { meaning: 'Nặng (ㅂ irr.: 무겁다)', role: 'stem' },
        '영화': { meaning: 'Phim ảnh', role: 'stem' },
        '음악': { meaning: 'Âm nhạc', role: 'stem' },
        '자전거': { meaning: 'Xe đạp', role: 'stem' },
        '테니스': { meaning: 'Quần vợt', role: 'stem' },
        '골프': { meaning: 'Chơi gôn', role: 'stem' },
        '당구': { meaning: 'Bi-da', role: 'stem' },
        '피아노': { meaning: 'Đàn piano', role: 'stem' },
        '기타': { meaning: 'Đàn ghi-ta', role: 'stem' },
        '축구': { meaning: 'Bóng đá', role: 'stem' },
        '농구': { meaning: 'Bóng rổ', role: 'stem' },
        '산책': { meaning: 'Đi dạo', role: 'stem' },
        '등산': { meaning: 'Leo núi', role: 'stem' },
        '한강': { meaning: 'Sông Hán', role: 'stem' },
        '걸': { meaning: 'Đi bộ (ㄷ irr.: 걷다)', role: 'stem' },
        '들': { meaning: 'Nghe (ㄷ irr.: 듣다)', role: 'stem' },
        '치': { meaning: 'Đánh/chơi (치다)', role: 'stem' },
        '타': { meaning: 'Đi/trượt (타다)', role: 'stem' },
        '아주': { meaning: 'Rất', role: 'stem' },
        '정말': { meaning: 'Thực sự', role: 'stem' },
        '조금': { meaning: 'Một chút', role: 'stem' },
        '자주': { meaning: 'Thường xuyên', role: 'stem' },
        '다음에': { meaning: 'Lần sau', role: 'stem' },
        '또': { meaning: 'Lại / Nữa', role: 'stem' },
        '잘': { meaning: 'Tốt / Giỏi', role: 'stem' }
    };

    function esc(s) {
        return (s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    class AnatomyEngine {
        analyzeToken(rawToken, extraDict = {}) {
            const token = rawToken.replace(/[\s.,?!~·:;'"()\[\]{}]+/g, '').trim();
            if (!token) return [];

            if (extraDict[token]) {
                return [{ hangul: token, meaning: extraDict[token], role: 'stem' }];
            }

            if (STEMS[token]) {
                return [{ hangul: token, meaning: STEMS[token].meaning, role: STEMS[token].role }];
            }

            // Contracted irregular stems: 추워요 -> 추워 + 요, 봐요 -> 봐 + 요, 가요 -> 가 + 요, 걸어요 -> 걸 + 어요
            const contracted = [
                ['가요', '가', '아요/가요', 'Đi (가 + 아요 rút gọn)'],
                ['와요', '오', '아요', 'Đến (오 + 아요)'],
                ['봐요', '보', '아요', 'Xem (보 + 아요)'],
                ['사요', '사', '아요', 'Mua (사 + 아요 rút gọn)'],
                ['자요', '자', '아요', 'Ngủ (자 + 아요 rút gọn)'],
                ['타요', '타', '아요', 'Đi xe/trượt (타 + 아요)'],
                ['쳐요', '치', '어요', 'Chơi/đánh (치 + 어요)'],
                ['마셔요', '마시', '어요', 'Uống (마시 + 어요)'],
                ['배워요', '배우', '어요', 'Học (배우 + 어요)'],
                ['가르쳐요', '가르치', '어요', 'Dạy (가르치 + 어요)'],
                ['추워요', '추워', '요', 'Lạnh (춥다 bất quy tắc ㅂ)'],
                ['더워요', '더워', '요', 'Nóng (덥다 bất quy tắc ㅂ)'],
                ['어려워요', '어려워', '요', 'Khó (어렵다 bất quy tắc ㅂ)'],
                ['쉬워요', '쉬워', '요', 'Dễ (쉽다 bất quy tắc ㅂ)'],
                ['걸어요', '걸', '어요', 'Đi bộ (걷다 bất quy tắc ㄷ)'],
                ['들어요', '들', '어요', 'Nghe (듣다 bất quy tắc ㄷ)'],
                ['만났어요', '만나', '았어요', 'Đã gặp (quá khứ)'],
                ['갔어요', '가', '았어요', 'Đã đi (quá khứ)'],
                ['봤어요', '보', '았어요', 'Đã xem (quá khứ)'],
                ['샀어요', '사', '았어요', 'Đã mua (quá khứ)']
            ];
            for (const [surface, stem, end, gloss] of contracted) {
                if (token === surface) {
                    return [
                        { hangul: stem, meaning: gloss, role: 'stem' },
                        { hangul: end, meaning: 'Đuôi câu chia thể', role: 'ending' }
                    ];
                }
            }

            for (const ending of ENDINGS) {
                if (token === ending.hangul) {
                    return [{ hangul: token, meaning: ending.meaning, role: ending.role }];
                }
                if (token.endsWith(ending.hangul) && token.length > ending.hangul.length) {
                    const stem = token.slice(0, token.length - ending.hangul.length);
                    const stemInfo = extraDict[stem]
                        ? { meaning: extraDict[stem], role: 'stem' }
                        : (STEMS[stem] || { meaning: stem, role: 'stem' });
                    return [
                        { hangul: stem, meaning: stemInfo.meaning, role: stemInfo.role },
                        { hangul: ending.hangul, meaning: ending.meaning, role: ending.role }
                    ];
                }
            }

            for (const p of PARTICLES) {
                if (token.endsWith(p.hangul) && token.length > p.hangul.length) {
                    const stem = token.slice(0, token.length - p.hangul.length);
                    const stemInfo = extraDict[stem]
                        ? { meaning: extraDict[stem], role: 'stem' }
                        : (STEMS[stem] || { meaning: stem, role: 'stem' });
                    return [
                        { hangul: stem, meaning: stemInfo.meaning, role: stemInfo.role },
                        { hangul: p.hangul, meaning: p.meaning, role: p.role }
                    ];
                }
            }

            return [{ hangul: token, meaning: '', role: 'stem' }];
        }

        breakdown(sentence, extraDict = {}) {
            if (!sentence) return [];
            const tokens = sentence.split(/\s+/).filter(Boolean);
            const results = [];
            tokens.forEach(t => {
                const parts = this.analyzeToken(t, extraDict);
                results.push(...parts);
            });
            return results;
        }

        renderHtml(sentence, extraDict = {}, isMini = false) {
            const parts = this.breakdown(sentence, extraDict);
            if (!parts || parts.length === 0) return '';

            let html = `<div class="sentence-anatomy ${isMini ? 'mini' : ''}">`;
            parts.forEach(p => {
                const roleLabel = p.role === 'particle'
                    ? 'Trợ từ'
                    : (p.role === 'ending' ? 'Đuôi câu' : (p.role === 'expr' ? 'Khẩu ngữ' : ''));
                html += `
                    <span class="anatomy-pill ${p.role}" title="${esc(p.meaning || roleLabel)}">
                        <span class="ana-hangul">${esc(p.hangul)}</span>
                        ${p.meaning ? `<span class="ana-gloss">${esc(p.meaning)}</span>` : (roleLabel ? `<span class="ana-role-badge">${esc(roleLabel)}</span>` : '')}
                    </span>
                `;
            });
            html += `</div>`;
            return html;
        }
    }

    window.KoreanAnatomy = new AnatomyEngine();
})();
