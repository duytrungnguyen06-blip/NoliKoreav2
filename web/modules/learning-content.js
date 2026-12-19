/* Pedagogical helpers shared across Study Input, Recall, Production and Infinite Stream. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KLALearning = api;
})(globalThis, () => {
  const CHOSUNG = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
  const JUNGSUNG = ["ㅏ","ㅐ","ㅑ","ㅒ","ㅓ","ㅔ","ㅕ","ㅖ","ㅗ","ㅘ","ㅙ","ㅚ","ㅛ","ㅜ","ㅝ","ㅞ","ㅟ","ㅠ","ㅡ","ㅢ","ㅣ"];
  const JONGSUNG = ["","ㄱ","ㄲ","ㄳ","ㄴ","ㄵ","ㄶ","ㄷ","ㄹ","ㄺ","ㄻ","ㄼ","ㄽ","ㄾ","ㄿ","ㅀ","ㅁ","ㅂ","ㅄ","ㅅ","ㅆ","ㅇ","ㅈ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];

  const normalize = (s) =>
    String(s || "")
      .normalize("NFC")
      .replace(/[\s.,?!~·:;'"()\[\]{}]+/g, "")
      .trim();

  const decomposeChar = (ch) => {
    if (!ch) return null;
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return null;
    const jong = code % 28;
    const jung = Math.floor(code / 28) % 21;
    const cho = Math.floor(code / (28 * 21));
    return { cho: CHOSUNG[cho], jung: JUNGSUNG[jung], jong: JONGSUNG[jong] };
  };

  function choseong(text) {
    return Array.from(String(text || "").trim())
      .map((ch) => {
        const d = decomposeChar(ch);
        return d ? d.cho : ch;
      })
      .join("");
  }

  function jamoDiff(actual, expected) {
    const aChars = Array.from(String(actual || "").normalize("NFC").replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ""));
    const eChars = Array.from(String(expected || "").normalize("NFC").replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ""));
    const len = Math.max(aChars.length, eChars.length);
    const items = [];
    const notes = [];

    for (let i = 0; i < len; i++) {
      const a = aChars[i] || "";
      const e = eChars[i] || "";
      if (a === e) {
        items.push({ index: i, actual: a, expected: e, match: true, detail: "" });
        continue;
      }
      const da = decomposeChar(a);
      const de = decomposeChar(e);
      let detail = "";
      if (da && de) {
        const parts = [];
        if (da.cho !== de.cho) parts.push(`${da.cho}→${de.cho}`);
        if (da.jung !== de.jung) parts.push(`${da.jung}→${de.jung}`);
        if (da.jong !== de.jong) parts.push(`${da.jong || "∅"}→${de.jong || "∅"}`);
        detail = parts.join(", ");
      } else if (!a && e) {
        detail = `thiếu "${e}"`;
      } else if (a && !e) {
        detail = `dư "${a}"`;
      } else {
        detail = `${a}→${e}`;
      }
      if (detail) notes.push(`chữ ${i + 1} (${a || "…"}→${e || "∅"}: ${detail})`);
      items.push({ index: i, actual: a, expected: e, match: false, detail });
    }
    return { items, notes, summary: notes.slice(0, 3).join(" · ") };
  }

  const category = (item) => {
    const k = item.korean || "",
      v = item.vi || "";
    if (/Số Hán-Hàn/i.test(v)) return "number-sino";
    if (/Số thuần Hàn/i.test(v)) return "number-native";
    if (/요일$/.test(k)) return "weekday";
    if (/^(봄|여름|가을|겨울|사계절)$/.test(k)) return "season";
    if (/^(앞|뒤|옆|안|밖|위|아래|사이|오른쪽|왼쪽)$/.test(k)) return "position";
    if (/^(개|병|잔|그릇|원)$/.test(k)) return "counter";
    if (/사람/.test(k)) return "nationality";
    if (/선생님|학생|의사|기자|직업/.test(k)) return "occupation";
    if (/안녕|반가|반갑/.test(k)) return "greeting";
    if (/^(어제|오늘|내일|지금|지난주|이번 주|다음 주|주말|평일|언제|며칠|약속)$/.test(k)) return "time";
    if (/^(책상|의자|책|공책|볼펜|연필|지우개|필통|가방|사전|전자사전)$/.test(k)) return "stationery";
    if (/^(시계|모자|우산|신문|카메라|안경|휴대폰|창문|지도|지갑|침대|냉장고)$/.test(k)) return "object";
    if (/^(공항|우체국|대사관|은행|가게|약국|병원|미용실|서점|빵집|화장실|극장|백화점|기숙사|찻집|식당|도서관|집|시장|공원|커피숍|학교|회사|노래방|PC방|한강)$/.test(k)) return "place";
    if (/^(비빔밥|불고기|갈비탕|김치찌개|냉면|라면|김밥|돈가스|식혜)$/.test(k)) return "food";
    if (/^(사과|오렌지|딸기|수박)$/.test(k)) return "fruit";
    if (/^(골프|테니스|당구|피아노|기타|자전거|스키|스케이트|농구|축구|게임|낮잠|산책|등산)$/.test(k)) return "hobby";
    if (/^(날씨|따뜻하다|덥다|시원하다|춥다|맑다|흐리다|비가 오다|눈이 오다|바람이 불다|단풍이 들다)$/.test(k)) return "weather";
    if (/^(아주 \/ 정말|조금|하지만|자주|다음에|또|정말)$/.test(k)) return "adverb";
    if (/^(공부하다|일하다|운동하다|자다|먹다|마시다|읽다|보다|만나다|사다|배우다|가르치다|치다|타다|걷다|듣다|수영하다)$/.test(k)) return "verb-action";
    if (/다$/.test(k)) return "predicate";
    if (/[?？]$/.test(k)) return "question";
    if (/[.!]$/.test(k)) return "sentence";
    if (/^(이거|그거|저거|여기|어디|무엇|뭐)/.test(k)) return "demonstrative";
    return "noun";
  };

  function answers(item) {
    return [
      ...new Set(
        [item.korean, ...(item.acceptedAnswers || [])].filter(Boolean),
      ),
    ];
  }

  function isAnswer(text, item) {
    return answers(item).some((x) => normalize(x) === normalize(text));
  }

  function variants(sample) {
    const base = String(sample || "").trim();
    if (!base) return [];
    const set = new Set([base]);

    const addSubVariants = (s) => {
      set.add(s);
      if (s.startsWith("저는 ")) {
        set.add("전 " + s.slice(3));
        set.add(s.slice(3).trim());
      } else if (s.startsWith("전 ")) {
        set.add("저는 " + s.slice(2));
        set.add(s.slice(2).trim());
      }
      if (s.includes("이거")) set.add(s.replace(/이거/g, "이것"));
      if (s.includes("이것")) set.add(s.replace(/이것/g, "이거"));
      if (s.includes("그거")) set.add(s.replace(/그거/g, "그것"));
      if (s.includes("저거")) set.add(s.replace(/저거/g, "저것"));
      if (s.includes("무엇")) set.add(s.replace(/무엇/g, "뭐"));
      if (/뭐(예요|입니까)/.test(s)) set.add(s.replace(/뭐(?=예요|입니까)/g, "무엇"));
      if (s.startsWith("네, ")) set.add("예, " + s.slice(3));
    };

    addSubVariants(base);

    // Register pairs taught in Seoul 1A (Polite -아/어요 <-> Formal -ㅂ/습니다)
    const snapshot = [...set];
    for (const s of snapshot) {
      if (/(?:이에요|예요)([.!?]?)$/.test(s)) {
        addSubVariants(s.replace(/(?:이에요|예요)([.!?]?)$/, (_, p) => (p === "?" ? "입니까?" : "입니다.")));
      } else if (/입니까\??$/.test(s)) {
        addSubVariants(s.replace(/([가-힣])입니까\??$/, (_, prev) => {
          const d = decomposeChar(prev);
          return prev + (d && d.jong ? "이에요?" : "예요?");
        }));
      } else if (/입니다\.?$/.test(s)) {
        addSubVariants(s.replace(/([가-힣])입니다\.?$/, (_, prev) => {
          const d = decomposeChar(prev);
          return prev + (d && d.jong ? "이에요." : "예요.");
        }));
      }
      if (/해요([.!?]?)$/.test(s)) addSubVariants(s.replace(/해요([.!?]?)$/, (_, p) => (p === "?" ? "합니까?" : "합니다.")));
      if (/합니다\.?$/.test(s)) addSubVariants(s.replace(/합니다\.?$/, "해요."));
      if (/합니까\??$/.test(s)) addSubVariants(s.replace(/합니까\??$/, "해요?"));
      if (/안녕하세요\??/.test(s)) addSubVariants(s.replace(/안녕하세요\??/, "안녕하십니까?"));
      if (/안녕하십니까\??/.test(s)) addSubVariants(s.replace(/안녕하십니까\??/, "안녕하세요?"));
      if (/반가워요([.!]*)$/.test(s)) addSubVariants(s.replace(/반가워요([.!]*)$/, "반갑습니다."));
      if (/반갑습니다([.!]*)$/.test(s)) addSubVariants(s.replace(/반갑습니다([.!]*)$/, "반가워요."));
    }

    return [...set];
  }

  function distractors(item, pool, field = "vi", count = 3) {
    const unique = new Map();
    for (const it of pool) {
      if (it.korean === item.korean || normalize(it[field]) === normalize(item[field])) continue;
      const key = normalize(it[field]);
      if (!key || unique.has(key)) continue;
      unique.set(key, it);
    }
    return [...unique.values()]
      .sort((a, b) => Number(category(b) === category(item)) - Number(category(a) === category(item)))
      .slice(0, count)
      .map((it) => it[field]);
  }

  function explain(item, selected, pool, field = "vi") {
    const other = pool.find((x) => x[field] === selected);
    return other
      ? `“${other.korean}” (${other.vi}) ≠ “${item.korean}” (${item.vi}).`
      : `“${item.korean}” nghĩa là “${item.vi}”.`;
  }

  function flatten(db) {
    return db.stages.flatMap((s) =>
      s.books.flatMap((b) =>
        b.lessons.flatMap((l) =>
          (l.items || [])
            .filter((i) => i.korean && i.vi)
            .map((item) => ({
              ...item,
              sid: s.id,
              bid: b.id,
              lid: l.id,
              lessonTitle: l.title,
            })),
        ),
      ),
    );
  }

  const key = (i) =>
    JSON.stringify(i.id || i.itemId ? [i.sid, i.bid, i.lid, i.id || i.itemId] : [i.sid, i.bid, i.lid, i.korean, i.vi]);

  function queue(db, now = Date.now(), limit = 8) {
    const all = flatten(db),
      records = db.itemReviews || {},
      seen = new Set(db.dailyPractice?.seen || []),
      picked = [],
      used = new Set();
    const add = (item, reason) => {
      const word = normalize(item.korean);
      if (!used.has(word) && picked.length < limit) {
        picked.push({ ...item, reason });
        used.add(word);
      }
    };
    const due = all
      .filter((i) => records[key(i)]?.dueAt <= now)
      .sort((a, b) => records[key(b)].lapses - records[key(a)].lapses || records[key(a)].dueAt - records[key(b)].dueAt);
    due.slice(0, 4).forEach((i) => add(i, "Đến hạn"));
    all
      .filter((i) => (records[key(i)]?.lapses || 0) > 0)
      .sort((a, b) => records[key(b)].lapses - records[key(a)].lapses)
      .slice(0, 4)
      .forEach((i) => {
        if (picked.length < 6) add(i, "Cần củng cố");
      });
    const fresh = all.filter((i) => !seen.has(key(i)) && !records[key(i)]);
    fresh.forEach((i) => {
      if (picked.length < limit) add(i, "Nội dung mới");
    });
    due.forEach((i) => add(i, "Đến hạn"));
    all.forEach((i) => add(i, "Ôn thêm"));
    return picked;
  }

  const LESSON_GUIDES = {
    l_snu1a_01: {
      grammarTag: "N이에요/예요 · 은/는 · -입니다",
      grammar: [
        {
          pattern: "N + 이에요 / 예요 & N + 입니다 / 입니까?",
          rule: "Danh từ có patchim + 이에요; không có patchim + 예요. Thể trang trọng dùng chung -입니다 (trần thuật) / -입니까? (hỏi).",
          examples: [
            { ko: "저는 유진이에요.", vi: "Tôi là Yujin (진 có patchim → 이에요)." },
            { ko: "저는 나나예요.", vi: "Tôi là Nana (나 không patchim → 예요)." },
            { ko: "스티븐 씨는 학생입니까?", vi: "Anh Steven có phải là học sinh không ạ?" }
          ],
          contrast: "Phủ định 'không phải là': N + 이/가 아니에요 (hoặc 아닙니다). Ví dụ: 저는 의사가 아니에요."
        },
        {
          pattern: "N + 은 / 는 (Trợ từ chủ đề)",
          rule: "Đứng sau chủ thể câu để giới thiệu: có patchim + 은; không có patchim + 는.",
          examples: [
            { ko: "스티븐은 미국 사람이에요.", vi: "Steven là người Mỹ (븐 có patchim → 은)." },
            { ko: "저는 베트남 사람이에요.", vi: "Tôi là người Việt Nam (저 không patchim → 는)." }
          ],
          contrast: "은/는 đánh dấu chủ đề giới thiệu; 이/가 đi cố định trước 아닙니다/아닙니다 (의사가 아닙니다)."
        }
      ],
      minimalPairs: [
        { a: "저는 유진이에요.", b: "저는 나나예요.", tag: "patchim + 이에요 vs nguyên âm + 예요" },
        { a: "스티븐은 미국 사람이에요.", b: "저는 베트남 사람이에요.", tag: "은 (sau patchim) vs 는 (không patchim)" }
      ]
    },
    b1a_l2: {
      grammarTag: "이/그/저거 · 있어요/없어요 · 하고",
      grammar: [
        {
          pattern: "이거 / 그거 / 저거 & 뭐예요?",
          rule: "이거: cái này (gần người nói) · 그거: cái đó (gần người nghe) · 저거: cái kia (xa cả hai). Dạng trang trọng hơn là 이것/그것/저것.",
          examples: [
            { ko: "이거는 한국어로 뭐예요?", vi: "Cái này trong tiếng Hàn là gì?" },
            { ko: "저거는 한국 지도예요.", vi: "Cái kia là bản đồ Hàn Quốc." }
          ],
          contrast: "Đổi sang câu phủ định vật thể: 이거는 연필이 아니에요, 볼펜이에요."
        },
        {
          pattern: "N + 있어요/없어요 & N1 + 하고 / 와 / 과 + N2",
          rule: "있어요 (có) đối lập với 없어요 (không có). Nối 2 danh từ bằng 하고 (khẩu ngữ) hoặc 와 (không patchim) / 과 (có patchim).",
          examples: [
            { ko: "전자사전 있어요? - 아니요, 없어요.", vi: "Có từ điển điện tử không? - Không, không có." },
            { ko: "방에 책상과 의자가 있어요.", vi: "Trong phòng có bàn học và ghế." }
          ],
          contrast: "Thêm 좀 trước 주세요 (지우개 좀 주세요) giúp câu nhờ vả tự nhiên, mềm mại hơn."
        }
      ],
      minimalPairs: [
        { a: "전자사전 있어요?", b: "전자사전 없어요.", tag: "있어요 (có) vs 없어요 (không có)" },
        { a: "책과 공책이 있어요.", b: "침대와 책상이 있어요.", tag: "과 (sau patchim) vs 와 (sau nguyên âm)" }
      ]
    },
    b1a_l3: {
      grammarTag: "-아/어요 · 을/를 · 에서 · 안 V",
      grammar: [
        {
          pattern: "Chia đuôi V/A + 아요 / 어요 / 해요",
          rule: "Nguyên âm cuối gốc là ㅏ, ㅗ → +아요 (가요, 봐요); nguyên âm khác → +어요 (먹어요, 읽어요); đuôi 하다 → 해요.",
          examples: [
            { ko: "저는 도서관에서 한국어를 공부해요.", vi: "Tôi học tiếng Hàn ở thư viện." },
            { ko: "오늘 친구를 만나요.", vi: "Hôm nay tôi gặp bạn (만나 + 아요 → 만나요)." }
          ],
          contrast: "Phủ định đặt 안 trước động từ (안 가요). Với cụm danh từ+하다 tách giữa: 공부 안 해요."
        },
        {
          pattern: "N + 을/를 (Tân ngữ) & N(địa điểm) + 에서",
          rule: "Tân ngữ có patchim + 을 (책을), không patchim + 를 (커피를). Trợ từ 에서 đánh dấu địa điểm diễn ra hành động.",
          examples: [
            { ko: "커피숍에서 커피를 마셔요.", vi: "Tôi uống cà phê ở quán cà phê." },
            { ko: "식당에서 밥을 먹어요.", vi: "Tôi ăn cơm ở nhà hàng." }
          ],
          contrast: "Phân biệt: hành động xảy ra tại nơi đó dùng 에서 (도서관에서 공부해요); chỉ đứng ở đâu dùng 에 (도서관에 있어요)."
        }
      ],
      minimalPairs: [
        { a: "한국어 책을 읽어요.", b: "커피를 마셔요.", tag: "을 (tân ngữ có patchim) vs 를 (không patchim)" },
        { a: "도서관에서 공부해요.", b: "도서관에서 공부 안 해요.", tag: "khẳng định vs phủ định (안)" }
      ]
    },
    b1a_l4: {
      grammarTag: "에 있다/가다 · Danh từ vị trí",
      grammar: [
        {
          pattern: "N + 에 있어요/없어요 & 에 가요/와요",
          rule: "Dùng 에 cho vị trí tồn tại tĩnh (있어요/없어요) và đích đến của hành động di chuyển (가요, 와요).",
          examples: [
            { ko: "우체국은 은행 옆에 있어요.", vi: "Bưu điện ở bên cạnh ngân hàng." },
            { ko: "친구가 인천 공항에 와요.", vi: "Bạn tôi đến sân bay Incheon." }
          ],
          contrast: "집에 있어요 (tồn tại tĩnh ở nhà) ≠ 집에서 쉬어요 (thực hiện hành động nghỉ ngơi tại nhà)."
        },
        {
          pattern: "N + 앞/뒤/옆/안/밖/위/아래/사이 + 에",
          rule: "Đặt danh từ chỉ phương hướng ngay sau danh từ mốc rồi gắn trợ từ 에.",
          examples: [
            { ko: "약국은 병원 뒤에 있어요.", vi: "Hiệu thuốc ở phía sau bệnh viện." },
            { ko: "빵집은 은행하고 약국 사이에 있어요.", vi: "Tiệm bánh mì nằm giữa ngân hàng và hiệu thuốc." }
          ],
          contrast: "Cấu trúc 'giữa A và B' cần 2 mốc nối bằng 하고 hoặc 와/과: A하고 B 사이에."
        }
      ],
      minimalPairs: [
        { a: "도서관에 있어요.", b: "도서관에서 공부해요.", tag: "tồn tại tĩnh (에) vs diễn ra hành động (에서)" },
        { a: "약국은 병원 뒤에 있어요.", b: "우체국은 은행 앞에 있어요.", tag: "뒤에 (phía sau) vs 앞에 (phía trước)" }
      ]
    },
    b1a_l5: {
      grammarTag: "-았/었어요 · Số Hán-Hàn · Thứ/Ngày",
      grammar: [
        {
          pattern: "Thì quá khứ V/A + 았어요 / 었어요 / 했어요",
          rule: "Gốc có ㅏ, ㅗ → +았어요 (봤어요, 샀어요); nguyên âm khác → +었어요 (먹었어요, 읽었어요); 하다 → 했어요.",
          examples: [
            { ko: "주말에 친구를 만났어요.", vi: "Cuối tuần tôi đã gặp bạn." },
            { ko: "어제 식당에서 한국 음식을 먹었어요.", vi: "Hôm qua tôi đã ăn món Hàn ở nhà hàng." }
          ],
          contrast: "Tháng và ngày dùng Số Hán-Hàn (일, 이, 삼... + 월/일). Ngoại lệ: tháng 6 là 유월 (không phải 육월), tháng 10 là 시월."
        },
        {
          pattern: "N(thời gian) + 에 & Nối động từ V1 + 고 + V2",
          rule: "Thời gian cụ thể (금요일, 주말...) gắn 에; riêng 어제, 오늘, 내일, 언제 KHÔNG gắn 에. Đuôi -고 nối hai hành động tuần tự.",
          examples: [
            { ko: "금요일에 약속이 있어요.", vi: "Vào thứ Sáu tôi có hẹn." },
            { ko: "밥을 먹고 커피를 마셨어요.", vi: "Tôi đã ăn cơm rồi uống cà phê." }
          ],
          contrast: "Khi nối hành động bằng -고, chỉ cần chia thì quá khứ ở động từ cuối câu (먹고 마셨어요)."
        }
      ],
      minimalPairs: [
        { a: "주말에 친구를 만나요.", b: "주말에 친구를 만났어요.", tag: "hiện tại (-아요) vs quá khứ (-았어요)" },
        { a: "금요일에 약속이 있어요.", b: "어제 약속이 있었어요.", tag: "thứ/ngày gắn 에 vs 어제 không gắn 에" }
      ]
    },
    b1a_l6: {
      grammarTag: "Số thuần Hàn · Lượng từ · -(으)세요",
      grammar: [
        {
          pattern: "Số thuần Hàn rút gọn + Lượng từ (개, 병, 잔, 그릇)",
          rule: "Khi đi trước danh từ đơn vị đếm, 4 số đầu rút gọn thành: 하나 → 한, 둘 → 두, 셋 → 세, 넷 → 네. Từ 5 trở đi giữ nguyên.",
          examples: [
            { ko: "비빔밥 한 그릇하고 커피 두 잔 주세요.", vi: "Cho tôi 1 bát bibimbap và 2 ly cà phê." },
            { ko: "사과 세 개하고 오렌지 네 개 주세요.", vi: "Cho tôi 3 quả táo và 4 quả cam." }
          ],
          contrast: "Số thuần Hàn dùng đếm số lượng (세 개); giá tiền (원) và ngày tháng dùng Số Hán-Hàn (삼천 원)."
        },
        {
          pattern: "V + (으)세요 & Trợ từ N + 도 ('cũng / thêm')",
          rule: "Đề nghị lịch sự: có patchim + 으세요 (앉으세요); không patchim hoặc patchim ㄹ + 세요 (주세요, 기다리세요). Trợ từ 도 thay thế cho 은/는, 이/가, 을/를.",
          examples: [
            { ko: "어서 오세요. 여기 앉으세요.", vi: "Chào mừng quý khách. Mời ngồi ở đây ạ." },
            { ko: "사과도 여섯 개 주세요.", vi: "Cho tôi thêm 6 quả táo nữa." }
          ],
          contrast: "Không ghép chồng '을도' hay '은도', chỉ viết trực tiếp '사과도' (táo cũng...)."
        }
      ],
      minimalPairs: [
        { a: "사과 세 개 주세요.", b: "삼천 원이에요.", tag: "Thuần Hàn + lượng từ (세 개) vs Hán-Hàn + tiền (삼천 원)" },
        { a: "여기 앉으세요.", b: "여기에 주세요.", tag: "gốc có patchim + 으세요 vs không patchim + 세요" }
      ]
    },
    b1a_l7: {
      grammarTag: "Bất quy tắc ㅂ · -습니다 · -지만/-고",
      grammar: [
        {
          pattern: "Bất quy tắc ㅂ (덥다, 춥다, 어렵다, 쉽다, 맵다, 무겁다)",
          rule: "Gốc kết thúc bằng ㅂ khi gặp nguyên âm (-아요/어요) sẽ bỏ ㅂ, thêm 우 rồi chia thành 워요 (더워요, 추워요, 어려워요).",
          examples: [
            { ko: "서울 여름은 아주 더워요.", vi: "Mùa hè Seoul rất nóng (덥 → 더워요)." },
            { ko: "한국어 발음이 조금 어려워요.", vi: "Phát âm tiếng Hàn hơi khó (어렵 → 어려워요)." }
          ],
          contrast: "Khi gắn đuôi bắt đầu bằng phụ âm (-습니다, -고, -지만), chữ ㅂ giữ nguyên: 덥습니다, 춥지만."
        },
        {
          pattern: "Đuôi -습니다/-ㅂ니까? & Liên từ -고 / -지만",
          rule: "Thể trang trọng: có patchim + 습니다/습니까?; không patchim + ㅂ니다/ㅂ니까?. -고 liệt kê đồng đẳng ('và'); -지만 nối vế tương phản ('nhưng').",
          examples: [
            { ko: "가을은 시원하고 하늘이 맑습니다.", vi: "Mùa thu mát mẻ và bầu trời trong xanh." },
            { ko: "어제는 추웠지만 오늘은 따뜻해요.", vi: "Hôm qua trời lạnh nhưng hôm nay ấm áp." }
          ],
          contrast: "Ở mệnh đề quá khứ nối -지만, chia quá khứ trực tiếp trước -지만 (더웠지만, 흐렸지만)."
        }
      ],
      minimalPairs: [
        { a: "서울 여름은 더워요.", b: "서울 여름은 덥습니다.", tag: "bất quy tắc ㅂ trước nguyên âm vs giữ ㅂ trước phụ âm" },
        { a: "가을은 시원하고 맑아요.", b: "어제는 흐렸지만 오늘은 맑아요.", tag: "nối song song (-고) vs tương phản (-지만)" }
      ]
    },
    b1a_l8: {
      grammarTag: "-(으)ㄹ까요? · -(으)니까 · -네요 · ㄷ",
      grammar: [
        {
          pattern: "V + (으)ㄹ까요? (Rủ rê) & V/A + (으)니까 (Vì... nên...)",
          rule: "Không patchim hoặc patchim ㄹ + ㄹ까요? / 니까 (볼까요, 쉴까요); có patchim khác + 을까요? / 으니까 (먹을까요, 좋으니까).",
          examples: [
            { ko: "주말에 같이 영화 볼까요?", vi: "Cuối tuần mình cùng xem phim nhé?" },
            { ko: "날씨가 좋으니까 공원에서 산책할까요?", vi: "Vì thời tiết đẹp nên mình đi dạo công viên nhé?" }
          ],
          contrast: "Vì... nên -(으)니까 thường kéo theo câu rủ rê -(으)ㄹ까요? hoặc đề nghị -(으)세요 ở vế sau."
        },
        {
          pattern: "Bất quy tắc ㄷ (듣다, 걷다) & Đuôi cảm thán -네요",
          rule: "Một số động từ patchim ㄷ khi gặp nguyên âm đổi ㄷ → ㄹ (듣다 → 들어요, 걷다 → 걸어요/걸어서). Đuôi -네요 diễn tả cảm xúc ngạc nhiên, khen trực tiếp.",
          examples: [
            { ko: "매일 아침 한국 노래를 들어요.", vi: "Mỗi sáng tôi nghe nhạc Hàn Quốc." },
            { ko: "피아노를 정말 잘 치네요!", vi: "Bạn chơi đàn piano giỏi thật đấy!" }
          ],
          contrast: "Chỉ một số động từ như 듣다, 걷다 biến đổi ㄷ → ㄹ; 닫다 (đóng) vẫn chia đều là 닫아요."
        }
      ],
      minimalPairs: [
        { a: "같이 영화를 볼까요?", b: "같이 밥을 먹을까요?", tag: "không patchim + ㄹ까요? vs có patchim + 을까요?" },
        { a: "한국 노래를 들어요.", b: "한강까지 걸어서 가요.", tag: "bất quy tắc ㄷ đổi thành ㄹ trước nguyên âm" }
      ]
    }
  };

  const PHONETIC_RULES = {
    "시게": {
      rule: "Đơn giản hóa nguyên âm đôi (모음 단순화)",
      detail: "Nguyên âm đôi ㅖ khi đứng sau phụ âm đầu (như 계, 폐) trong phát âm tự nhiên thường đọc gọn thành [ㅔ] → [시게]."
    },
    "먹따": {
      rule: "Căng âm hóa (경음화)",
      detail: "Âm cuối ㄱ gặp phụ âm ㄷ ở âm tiết sau làm ㄷ phát âm căng thành [ㄸ] → [먹따]."
    },
    "익따": {
      rule: "Đơn giản hóa phụ âm cuối kép + Căng âm hóa",
      detail: "Cụm phụ âm cuối kép ㄺ trước phụ âm ㄷ chỉ giữ âm [ㄱ], đồng thời làm ㄷ căng thành [ㄸ] → [익따]."
    },
    "일거요": {
      rule: "Nối âm phụ âm cuối kép (연음)",
      detail: "Khi theo sau ㄺ là nguyên âm (어요), [ㄹ] giữ lại làm patchim còn [ㄱ] nối sang âm tiết sau → [일거요]."
    },
    "막따": {
      rule: "Cụm cuối kép ㄺ + Căng âm hóa",
      detail: "Trong 맑다, cụm ㄺ trước ㄷ phát âm là [ㄱ] và đẩy âm ㄷ thành âm căng [ㄸ] → [막따]."
    },
    "배콰점": {
      rule: "Bật hơi hóa (거센소리되기)",
      detail: "Phụ âm cuối ㄱ (백) gặp phụ âm đầu ㅎ (화) hòa thành âm bật hơi [ㅋ] → [배콰점]."
    },
    "극짱": {
      rule: "Căng âm hóa (경음화)",
      detail: "Patchim ㄱ (극) đứng ngay trước ㅈ làm phụ âm ㅈ căng thành [ㅉ] → [극짱]."
    },
    "학꾜": {
      rule: "Căng âm hóa (경음화)",
      detail: "Patchim ㄱ (학) gặp phụ âm ㄱ (교) làm âm sau căng thành [ㄲ] → [학꾜]."
    },
    "식땅": {
      rule: "Căng âm hóa (경음화)",
      detail: "Patchim ㄱ (식) đứng ngay trước ㄷ làm âm ㄷ căng thành [ㄸ] → [식땅]."
    },
    "약꾹": {
      rule: "Căng âm hóa (경음화)",
      detail: "Patchim ㄱ (약) gặp phụ âm ㄱ (국) làm âm sau căng thành [ㄲ] → [약꾹]."
    },
    "빵찝": {
      rule: "Căng âm hóa từ ghép (사이시옷 / 경음화)",
      detail: "Trong danh từ ghép có danh từ phụ chỉ chất liệu/đặc trưng, chữ 집 đọc căng thành [찝] → [빵찝]."
    },
    "기숙싸": {
      rule: "Căng âm hóa (경음화)",
      detail: "Patchim ㄱ (숙) gặp phụ âm ㅅ (사) làm ㅅ đọc căng thành [ㅆ] → [기숙싸]."
    },
    "찯찝": {
      rule: "Quy tắc âm cuối đại diện + Căng âm hóa",
      detail: "ㅅ đứng cuối âm tiết 찻 phát âm thành [ㄷ] ([찯]), rồi khiến ㅈ của 집 căng lên thành [ㅉ] → [찯찝]."
    },
    "여덜": {
      rule: "Đơn giản hóa phụ âm cuối kép (자음군 단순화)",
      detail: "Trong cụm phụ âm cuối kép ㄼ của 여덟, chỉ phát âm [ㄹ] và lược bỏ [ㅂ] → [여덜]."
    },
    "집": {
      rule: "Âm cuối khép môi (받침 대표음)",
      detail: "Phụ âm cuối ㅂ phát âm khép môi dứt khoát (không bật hơi ra ngoài như /p/ cuối câu)."
    }
  };

  function lessonMeta(lid) {
    return LESSON_GUIDES[lid] || null;
  }

  function explainPhonetic(korean, tag) {
    const cleanTag = String(tag || "").replace(/^\[|\]$/g, "").trim();
    if (!cleanTag) return null;
    if (PHONETIC_RULES[cleanTag]) return PHONETIC_RULES[cleanTag];
    if (/임니|함니|감니/.test(cleanTag)) {
      return {
        rule: "Mũi âm hóa (비음화)",
        detail: "Phụ âm cuối ㅂ khi gặp ㄴ/ㅁ ở âm tiết sau sẽ biến thành âm mũi [ㅁ] để dễ phát âm."
      };
    }
    return {
      rule: "Quy tắc biến âm chuẩn Seoul",
      detail: `Từ "${korean}" đọc thực tế là [${cleanTag}] theo quy tắc nối âm / đồng hóa âm tiếng Hàn.`
    };
  }

  const NATURAL_CHUNKS = {
    "책상": "책상 위에 책이 있어요.",
    "의자": "여기 의자에 앉으세요.",
    "책": "도서관에서 책을 읽어요.",
    "공책": "가방 안에 공책이 있어요.",
    "볼펜": "이거는 볼펜이에요.",
    "연필": "연필이 있어요?",
    "지우개": "지우개 좀 주세요.",
    "필통": "책상에 필통이 있어요.",
    "가방": "가방에 사전이 있어요.",
    "시계": "저거는 시계예요.",
    "모자": "백화점에서 모자를 사요.",
    "우산": "우산이 없어요.",
    "신문": "오늘 신문을 읽어요.",
    "카메라": "가방에 카메라가 있어요.",
    "사전": "한국어 사전이 있어요?",
    "전자사전": "전자사전 있어요?",
    "안경": "책상 위에 안경이 있어요.",
    "휴대폰": "휴대폰은 가방 안에 있어요.",
    "창문": "창문 아래에 책상이 있어요.",
    "지도": "저거는 한국 지도예요.",
    "지갑": "가방에 지갑이 있어요.",
    "침대": "방에 침대가 있어요.",
    "냉장고": "방에 냉장고가 있어요.",
    "이거": "이거는 한국어로 뭐예요?",
    "그거": "그거는 지갑이에요.",
    "저거": "저거는 뭐예요?",
    "무엇 (뭐)": "이거는 뭐예요?",
    "주세요": "볼펜 좀 주세요.",
    "공부하다": "도서관에서 한국어를 공부해요.",
    "일하다": "회사에서 일해요.",
    "운동하다": "공원에서 운동해요.",
    "자다": "집에서 일찍 자요.",
    "먹다": "식당에서 밥을 먹어요.",
    "마시다": "커피숍에서 커피를 마셔요.",
    "읽다": "한국어 책을 읽어요.",
    "보다": "극장에서 영화를 봐요.",
    "만나다": "주말에 친구를 만나요.",
    "사다": "시장에서 사과를 사요.",
    "배우다": "학교에서 한국어를 배워요.",
    "가르치다": "선생님이 한국어를 가르쳐요.",
    "숙제": "집에서 숙제를 해요.",
    "아르바이트": "커피숍에서 아르바이트를 해요.",
    "도서관": "도서관에서 공부해요.",
    "집": "집에서 쉬어요.",
    "백화점": "백화점에서 쇼핑해요.",
    "시장": "시장에서 과일을 사요.",
    "공원": "공원에서 산책해요.",
    "커피숍": "커피숍에서 커피를 마셔요.",
    "극장": "극장에서 영화를 봐요.",
    "학교": "학교에서 한국어를 배워요.",
    "식당": "식당에서 점심을 먹어요.",
    "회사": "회사에 가요.",
    "노래방": "친구와 노래방에 가요.",
    "PC방": "PC방에서 친구를 만나요.",
    "지금": "지금 뭐 해요?",
    "오늘": "오늘 날씨가 아주 좋아요.",
    "공항": "인천 공항에 가요.",
    "우체국": "우체국이 어디에 있어요?",
    "대사관": "대사관은 은행 옆에 있어요.",
    "은행": "은행은 우체국 앞에 있어요.",
    "가게": "가게는 기숙사 옆에 있어요.",
    "약국": "약국은 병원 뒤에 있어요.",
    "병원": "병원은 은행하고 약국 사이에 있어요.",
    "미용실": "오후에 미용실에 가요.",
    "서점": "서점에서 책을 사요.",
    "빵집": "빵집은 가게 옆에 있어요.",
    "화장실": "화장실이 어디에 있어요?",
    "기숙사": "기숙사는 학교 밖에 있어요.",
    "찻집": "인사동에 전통 찻집이 있어요.",
    "월요일": "월요일에 한국어 수업이 있어요.",
    "화요일": "화요일에 친구를 만나요.",
    "수요일": "수요일에 도서관에 가요.",
    "목요일": "목요일에 약속이 있어요.",
    "금요일": "금요일에 영화를 봐요.",
    "토요일": "토요일에 같이 운동할까요?",
    "일요일": "일요일에 집에서 쉬었어요.",
    "주말": "주말에 친구를 만났어요.",
    "평일": "평일에는 회사에서 일해요.",
    "어제": "어제 친구를 만났어요.",
    "내일": "내일 몇 시에 만날까요?",
    "지난주": "지난주 주말에 쇼핑했어요.",
    "이번 주": "이번 주 금요일에 시간이 있어요?",
    "다음 주": "다음 주에 한국 친구가 와요.",
    "며칠": "오늘이 몇 월 며칠이에요?",
    "언제": "생일이 언제예요?",
    "약속": "금요일에 약속이 있어요.",
    "비빔밥": "비빔밥 한 그릇 주세요.",
    "불고기": "불고기가 정말 맛있어요.",
    "갈비탕": "갈비탕 한 그릇 주세요.",
    "김치찌개": "김치찌개가 조금 매워요.",
    "냉면": "점심에 냉면을 먹어요.",
    "라면": "가게에서 라면을 샀어요.",
    "김밥": "김밥 한 줄 주세요.",
    "돈가스": "돈가스가 맛있어요.",
    "사과": "사과 세 개 주세요.",
    "오렌지": "오렌지 두 개 주세요.",
    "딸기": "딸기가 아주 달고 맛있어요.",
    "수박": "여름에 수박을 먹어요.",
    "날씨": "오늘 날씨가 어때요?",
    "사계절": "한국은 사계절이 뚜렷해요.",
    "봄": "봄에는 따뜻하고 꽃이 피어요.",
    "여름": "여름에는 날씨가 아주 더워요.",
    "가을": "가을은 시원하고 하늘이 맑아요.",
    "겨울": "겨울에는 눈이 오고 추워요.",
    "따뜻하다": "봄에는 날씨가 따뜻해요.",
    "덥다": "서울 여름은 아주 더워요.",
    "시원하다": "가을 바람이 시원해요.",
    "춥다": "겨울에는 아주 추워요.",
    "맑다": "오늘은 하늘이 맑아요.",
    "흐리다": "어제는 날씨가 흐렸어요.",
    "골프": "주말에 골프를 쳐요.",
    "테니스": "오후에 테니스를 칠까요?",
    "당구": "친구랑 당구를 쳐요.",
    "피아노": "동생이 피아노를 잘 쳐요.",
    "기타": "주말에 기타를 쳐요.",
    "자전거": "한강에서 자전거 탈까요?",
    "스키": "겨울에 스키를 타요.",
    "스케이트": "겨울에 스케이트를 타요.",
    "농구": "수요일에 농구를 해요.",
    "축구": "운동장에서 축구를 해요.",
    "게임": "집에서 게임을 해요.",
    "낮잠": "주말 오후에 낮잠을 자요.",
    "산책": "공원에서 같이 산책할까요?",
    "등산": "일요일에 산에 등산해요.",
    "치다": "주말에 테니스를 쳐요.",
    "타다": "한강에서 자전거를 타요.",
    "걷다": "가까우니까 걸어서 가요.",
    "듣다": "매일 아침 한국 노래를 들어요.",
    "심심하다": "혼자 있으면 조금 심심해요.",
    "가깝다": "우체국이 여기에서 가까워요.",
    "피곤하다": "오늘 너무 피곤해요.",
    "한강": "한강 공원이 아주 시원해요.",
    "식혜": "시원한 식혜 한 잔 마실까요?"
  };

  function chunkFor(item, lessonObj = null) {
    if (!item || !item.korean) return "";
    const raw = String(item.korean).trim();
    if (/\s/.test(raw) && !/[()\/]/.test(raw)) return raw;
    const cleanWord = raw.replace(/\s*\([^)]*\)/g, "").trim();
    if (NATURAL_CHUNKS[raw]) return NATURAL_CHUNKS[raw];
    if (NATURAL_CHUNKS[cleanWord]) return NATURAL_CHUNKS[cleanWord];

    if (lessonObj) {
      const sitMatch = (lessonObj.situations || "")
        .split("\n")
        .map((x) => (x.split("|")[1] || "").trim())
        .find((ko) => ko && ko.includes(cleanWord) && ko.length <= 34);
      if (sitMatch) return sitMatch;

      const exMatch = (lessonObj.examples || "")
        .split("\n")
        .map((line) => {
          const p = line.split("|");
          if (p.length < 2 || !p[0].includes("___")) return "";
          return p[0].replace(/\[?\s*___\s*\]?/g, p[1].trim()).trim();
        })
        .find((ko) => ko && ko.includes(cleanWord) && ko.length <= 36);
      if (exMatch) return exMatch;
    }

    return "";
  }

  const CONCEPT_CUES = {
    "안녕하세요?": { visual: "👋😊", koHint: "만날 때 인사" },
    "안녕하십니까?": { visual: "🙇‍♂️👋", koHint: "정중한 인사" },
    "안녕히 계세요.": { visual: "👋🏠", koHint: "가세요 ↔ 계세요 (남는 사람에게)" },
    "안녕히 가세요.": { visual: "👋🚶", koHint: "계세요 ↔ 가세요 (가는 사람에게)" },
    "만나서 반가워요.": { visual: "🤝✨", koHint: "처음 만나서 기분 좋아요" },
    "만나서 반갑습니다.": { visual: "🤝🙇", koHint: "정중한 첫 만남 인사" },
    "책상": { visual: "🪑📚", koHint: "공부할 때 쓰는 곳" },
    "의자": { visual: "🪑", koHint: "여기 앉으세요" },
    "책": { visual: "📖", koHint: "도서관에서 읽는 것" },
    "공책": { visual: "📓", koHint: "글씨를 쓰는 것" },
    "볼펜": { visual: "🖊️", koHint: "글을 쓰는 도구" },
    "연필": { visual: "✏️", koHint: "지우개하고 같이 써요" },
    "지우개": { visual: "🧽✏️", koHint: "연필 글씨를 지워요" },
    "필통": { visual: "🗃️✏️", koHint: "연필하고 볼펜을 넣어요" },
    "가방": { visual: "🎒", koHint: "책을 넣는 것" },
    "시계": { visual: "⌚", koHint: "시간을 보는 것" },
    "모자": { visual: "🧢", koHint: "머리에 쓰는 것" },
    "우산": { visual: "☔", koHint: "비가 올 때 써요" },
    "신문": { visual: "📰", koHint: "아침에 뉴스를 읽어요" },
    "카메라": { visual: "📷", koHint: "사진을 찍어요" },
    "사전": { visual: "📕🔤", koHint: "단어를 찾는 책" },
    "전자사전": { visual: "📱🔤", koHint: "단어를 찾는 전자 기기" },
    "안경": { visual: "👓", koHint: "잘 보려고 써요" },
    "휴대폰": { visual: "📱", koHint: "친구에게 전화해요" },
    "창문": { visual: "🪟", koHint: "방에서 밖을 봐요" },
    "지도": { visual: "🗺️", koHint: "어디에 있는지 봐요" },
    "지갑": { visual: "👛💵", koHint: "돈을 넣는 것" },
    "침대": { visual: "🛏️", koHint: "밤에 자는 곳" },
    "냉장고": { visual: "🧊🥛", koHint: "음식을 시원하게 두는 곳" },
    "이거": { visual: "👆", koHint: "이거(나) ↔ 그거(너) ↔ 저거" },
    "그거": { visual: "👉", koHint: "듣는 사람 가까이" },
    "저거": { visual: "🔭👉", koHint: "둘 다에서 멀리" },
    "무엇 (뭐)": { visual: "❓", koHint: "모르는 것을 물어봐요" },
    "주세요": { visual: "🤲", koHint: "물건을 부탁해요" },
    "공부하다": { visual: "📖✍️", koHint: "도서관에서 해요" },
    "일하다": { visual: "💼", koHint: "회사에서 해요" },
    "운동하다": { visual: "🏃💪", koHint: "공원에서 몸을 움직여요" },
    "자다": { visual: "😴🛏️", koHint: "밤에 침대에서 해요" },
    "먹다": { visual: "🍽️", koHint: "식당에서 밥을..." },
    "마시다": { visual: "🥤☕", koHint: "커피숍에서 커피를..." },
    "읽다": { visual: "📖👀", koHint: "책을 보고 소리를 내요" },
    "보다": { visual: "👀🎬", koHint: "극장에서 영화를..." },
    "만나다": { visual: "🤝", koHint: "친구하고 같이 있어요" },
    "사다": { visual: "🛍️💵", koHint: "가게에서 돈을 주고 가져와요" },
    "배우다": { visual: "🎓📖", koHint: "배워요 ↔ 가르쳐요" },
    "가르치다": { visual: "👩‍🏫", koHint: "선생님이 학생에게..." },
    "도서관": { visual: "📚🤫", koHint: "책을 읽고 공부하는 곳" },
    "집": { visual: "🏠", koHint: "가족하고 사는 곳" },
    "백화점": { visual: "🏬🛍️", koHint: "여러 물건을 사는 큰 건물" },
    "시장": { visual: "🧺🍎", koHint: "과일이나 음식을 사는 곳" },
    "공원": { visual: "🌳🚶", koHint: "산책하고 운동하는 곳" },
    "커피숍": { visual: "☕🪑", koHint: "커피를 마시는 곳" },
    "극장": { visual: "🎬🍿", koHint: "영화를 보는 곳" },
    "학교": { visual: "🏫🎒", koHint: "학생이 공부하는 곳" },
    "식당": { visual: "🍽️🍚", koHint: "음식을 먹는 곳" },
    "회사": { visual: "🏢💼", koHint: "회사원이 일하는 곳" },
    "노래방": { visual: "🎤🎶", koHint: "친구하고 노래하는 곳" },
    "공항": { visual: "✈️🧳", koHint: "비행기를 타는 곳" },
    "우체국": { visual: "✉️📮", koHint: "편지를 보내는 곳" },
    "대사관": { visual: "🏛️🌍", koHint: "나라 일을 보는 곳" },
    "은행": { visual: "🏦💵", koHint: "돈을 바꾸는 곳" },
    "가게": { visual: "🏪", koHint: "작은 물건을 파는 곳" },
    "약국": { visual: "💊", koHint: "약을 사는 곳" },
    "병원": { visual: "🏥🩺", koHint: "의사가 있는 곳" },
    "미용실": { visual: "💇‍♀️", koHint: "머리를 자르는 곳" },
    "서점": { visual: "📚🛍️", koHint: "책을 사는 곳" },
    "빵집": { visual: "🥐🍞", koHint: "빵을 파는 곳" },
    "화장실": { visual: "🚻", koHint: "어디에 있어요?" },
    "기숙사": { visual: "🏫🛏️", koHint: "학교에서 자는 건물" },
    "찻집": { visual: "🍵", koHint: "전통 차를 마시는 곳" },
    "앞": { visual: "▪️⬆️", koHint: "앞 ↔ 뒤" },
    "뒤": { visual: "▪️⬇️", koHint: "뒤 ↔ 앞" },
    "옆": { visual: "▪️➡️", koHint: "바로 가까이" },
    "안": { visual: "📥", koHint: "안 ↔ 밖" },
    "밖": { visual: "📤", koHint: "밖 ↔ 안" },
    "위": { visual: "🔼", koHint: "위 ↔ 아래" },
    "아래": { visual: "🔽", koHint: "아래 ↔ 위" },
    "사이": { visual: "[A] ⬌ [B]", koHint: "두 곳의 가운데" },
    "오른쪽": { visual: "➡️", koHint: "오른쪽 ↔ 왼쪽" },
    "왼쪽": { visual: "⬅️", koHint: "왼쪽 ↔ 오른쪽" },
    "어디": { visual: "📍❓", koHint: "장소를 물어봐요" },
    "월요일": { visual: "📅 1", koHint: "월 → 화 → 수" },
    "화요일": { visual: "📅 2", koHint: "월 → [화] → 수" },
    "수요일": { visual: "📅 3", koHint: "화 → [수] → 목" },
    "목요일": { visual: "📅 4", koHint: "수 → [목] → 금" },
    "금요일": { visual: "📅 5", koHint: "목 → [금] → 토" },
    "토요일": { visual: "📅 6", koHint: "주말 첫째 날" },
    "일요일": { visual: "📅 7", koHint: "토요일 다음 날" },
    "주말": { visual: "🎉📅", koHint: "주말(토·일) ↔ 평일" },
    "평일": { visual: "💼📅", koHint: "평일(월~금) ↔ 주말" },
    "어제": { visual: "⬅️📅", koHint: "[어제] → 오늘 → 내일" },
    "오늘": { visual: "📍📅", koHint: "어제 → [오늘] → 내일" },
    "내일": { visual: "📅➡️", koHint: "어제 → 오늘 → [내일]" },
    "지난주": { visual: "⏮️🗓️", koHint: "[지난주] → 이번 주 → 다음 주" },
    "이번 주": { visual: "📍🗓️", koHint: "지난주 → [이번 주] → 다음 주" },
    "다음 주": { visual: "🗓️⏭️", koHint: "지난주 → 이번 주 → [다음 주]" },
    "비빔밥": { visual: "🍲🍚", koHint: "야채하고 고기를 비벼 먹는 한국 음식" },
    "불고기": { visual: "🥩🔥", koHint: "달고 맛있는 고기 음식" },
    "갈비탕": { visual: "🥣🍖", koHint: "따뜻한 고기 국물 음식" },
    "김치찌개": { visual: "🍲🌶️", koHint: "김치로 만든 조금 매운 찌개" },
    "냉면": { visual: "🍜❄️", koHint: "여름에 차갑게 먹는 면" },
    "라면": { visual: "🍜", koHint: "빠르게 끓여 먹는 면" },
    "김밥": { visual: "🍙", koHint: "김으로 싼 밥" },
    "돈가스": { visual: "🍛", koHint: "바삭한 고기 튀김" },
    "사과": { visual: "🍎", koHint: "빨갛고 맛있는 과일" },
    "오렌지": { visual: "🍊", koHint: "주황색 과일" },
    "딸기": { visual: "🍓", koHint: "작고 빨간 과일" },
    "수박": { visual: "🍉", koHint: "여름에 먹는 큰 과일" },
    "날씨": { visual: "🌤️🌦️", koHint: "오늘 맑아요? 추워요?" },
    "봄": { visual: "🌸🌱", koHint: "꽃이 피고 따뜻해요" },
    "여름": { visual: "☀️🏖️", koHint: "아주 덥고 수영해요" },
    "가을": { visual: "🍁🍃", koHint: "시원하고 단풍이 들어요" },
    "겨울": { visual: "❄️⛄", koHint: "눈이 오고 추워요" },
    "따뜻하다": { visual: "🌤️🌷", koHint: "봄 날씨 · 차갑지 않아요" },
    "덥다": { visual: "🥵☀️", koHint: "덥다 ↔ 춥다" },
    "시원하다": { visual: "🌬️😌", koHint: "가을 바람이 불어요" },
    "춥다": { visual: "🥶❄️", koHint: "춥다 ↔ 덥다" },
    "맑다": { visual: "☀️🌤️", koHint: "맑다 ↔ 흐리다" },
    "흐리다": { visual: "☁️", koHint: "흐리다 ↔ 맑다" },
    "비가 오다": { visual: "🌧️☔", koHint: "우산이 필요해요" },
    "눈이 오다": { visual: "🌨️⛄", koHint: "겨울에 하얗게 내려요" },
    "바람이 불다": { visual: "💨🍃", koHint: "공기가 세게 움직여요" },
    "어렵다": { visual: "🧩💦", koHint: "어렵다 ↔ 쉽다" },
    "쉽다": { visual: "✨👌", koHint: "쉽다 ↔ 어렵다" },
    "맵다": { visual: "🌶️🔥", koHint: "김치찌개 맛" },
    "무겁다": { visual: "🏋️", koHint: "무겁다 ↔ 가볍다" },
    "가볍다": { visual: "🪶", koHint: "가볍다 ↔ 무겁다" },
    "자전거": { visual: "🚲", koHint: "한강에서 타요" },
    "테니스": { visual: "🎾", koHint: "공원에서 쳐요" },
    "골프": { visual: "⛳", koHint: "채로 공을 쳐요" },
    "피아노": { visual: "🎹", koHint: "손으로 쳐서 음악을 연주해요" },
    "기타": { visual: "🎸", koHint: "줄을 쳐서 연주해요" },
    "농구": { visual: "🏀", koHint: "공을 던져서 넣어요" },
    "축구": { visual: "⚽", koHint: "발로 공을 차요" },
    "산책": { visual: "🚶🌳", koHint: "공원에서 천천히 걸어요" },
    "등산": { visual: "🥾⛰️", koHint: "산에 올라가요" },
    "낮잠": { visual: "😴☀️", koHint: "낮에 잠깐 자요" },
    "심심하다": { visual: "😐🥱", koHint: "할 일이 없어서 재미없어요" },
    "피곤하다": { visual: "😪", koHint: "일해서 쉬고 싶어요" },
    "가깝다": { visual: "📍🚶", koHint: "걸어서 바로 갈 수 있어요" },
    "한강": { visual: "🌊🌉", koHint: "서울의 큰 강" },
    "식혜": { visual: "🥤🍚", koHint: "시원한 한국 전통 음료" }
  };

  function conceptCue(itemOrKorean) {
    const raw = typeof itemOrKorean === "string" ? itemOrKorean : itemOrKorean?.korean || "";
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (CONCEPT_CUES[trimmed]) return CONCEPT_CUES[trimmed];
    const cleanWord = trimmed.replace(/\s*\([^)]*\)/g, "").trim();
    if (CONCEPT_CUES[cleanWord]) return CONCEPT_CUES[cleanWord];
    for (const [k, v] of Object.entries(CONCEPT_CUES)) {
      if (k.length >= 2 && cleanWord.includes(k)) return v;
    }
    return null;
  }

  const KOREAN_QA_BANK = [
    { lid: "l_snu1a_01", q: "어느 나라 사람이에요?", a: "저는 베트남 사람이에요.", pool: ["학생입니다.", "이천 원이에요.", "도서관에 있어요."] },
    { lid: "l_snu1a_01", q: "스티븐 씨는 학생입니까?", a: "네, 저는 학생입니다.", pool: ["아니요, 공항에 있어요.", "사과 세 개 주세요.", "아주 더워요."] },
    { lid: "l_snu1a_01", q: "안녕하세요? 처음 뵙겠습니다.", a: "안녕하세요? 만나서 반갑습니다.", pool: ["지금 책을 읽어요.", "은행 옆에 있어요.", "비빔밥 한 그릇 주세요."] },
    { lid: "b1a_l2", q: "이거는 한국어로 뭐예요?", a: "책상이에요.", pool: ["식당에서 먹어요.", "금요일이에요.", "네, 아주 추워요."] },
    { lid: "b1a_l2", q: "전자사전 있어요?", a: "아니요, 없어요.", pool: ["친구를 만났어요.", "우체국 앞에 있어요.", "김치찌개 주세요."] },
    { lid: "b1a_l2", q: "무엇을 드릴까요?", a: "볼펜하고 공책 좀 주세요.", pool: ["내일 영화 볼까요?", "겨울에는 눈이 와요.", "제가 한국 사람이에요."] },
    { lid: "b1a_l3", q: "지금 뭐 해요?", a: "도서관에서 한국어를 공부해요.", pool: ["오천 원입니다.", "제 가방 안에 있어요.", "오늘 날씨가 맑아요."] },
    { lid: "b1a_l3", q: "커피숍에서 뭐 마셔요?", a: "커피를 마셔요.", pool: ["공책을 샀어요.", "병원은 학교 앞에 있어요.", "월요일에 가요."] },
    { lid: "b1a_l3", q: "오늘 극장에서 영화 봐요?", a: "아니요, 집에서 쉬어요.", pool: ["사과 두 개 있어요.", "의사입니다.", "조금 무거워요."] },
    { lid: "b1a_l4", q: "우체국이 어디에 있어요?", a: "은행 옆에 있어요.", pool: ["월요일이에요.", "사과 세 개 주세요.", "커피를 마셔요."] },
    { lid: "b1a_l4", q: "스티븐 씨, 어디에 가요?", a: "친구가 와서 공항에 가요.", pool: ["비빔밥이 맛있어요.", "이 문제는 쉬워요.", "저는 기자입니다."] },
    { lid: "b1a_l4", q: "휴대폰이 가방 안에 있어요?", a: "아니요, 책상 위에 있어요.", pool: ["어제 영화를 봤어요.", "가을은 시원해요.", "삼천 원이에요."] },
    { lid: "b1a_l5", q: "주말에 뭐 했어요?", a: "친구를 만나고 영화를 봤어요.", pool: ["병원 뒤에 있어요.", "이거는 사전이에요.", "사과 네 개 주세요."] },
    { lid: "b1a_l5", q: "오늘이 무슨 요일이에요?", a: "금요일이에요.", pool: ["유진 씨예요.", "식당에서 먹어요.", "아주 가벼워요."] },
    { lid: "b1a_l5", q: "언제 친구를 만났어요?", a: "어제 저녁에 만났어요.", pool: ["우산 좀 주세요.", "은행 앞에 있어요.", "여름에는 더워요."] },
    { lid: "b1a_l6", q: "여기에서 뭐 드릴까요?", a: "비빔밥 한 그릇하고 콜라 두 병 주세요.", pool: ["목요일에 약속이 있어요.", "공원에서 운동해요.", "독일 사람입니다."] },
    { lid: "b1a_l6", q: "이 사과는 얼마예요?", a: "이천 원이에요.", pool: ["도서관에서 읽어요.", "봄에는 꽃이 피어요.", "저는 나나예요."] },
    { lid: "b1a_l6", q: "김치찌개가 많이 매워요?", a: "아니요, 안 매워요. 아주 맛있어요.", pool: ["지갑이 있어요.", "화요일이에요.", "산에 등산해요."] },
    { lid: "b1a_l7", q: "서울은 오늘 날씨가 어때요?", a: "아주 맑고 시원해요.", pool: ["지우개 좀 주세요.", "오렌지 다섯 개 주세요.", "공항에 가요."] },
    { lid: "b1a_l7", q: "겨울에 날씨가 추워요?", a: "네, 눈이 오고 아주 추워요.", pool: ["저거는 의자예요.", "한국어를 배워요.", "지난주 토요일이에요."] },
    { lid: "b1a_l7", q: "한국어 공부가 어때요?", a: "조금 어렵지만 정말 재미있어요.", pool: ["우체국 왼쪽에 있어요.", "만 원이에요.", "커피 두 잔 주세요."] },
    { lid: "b1a_l8", q: "주말에 같이 영화 볼까요?", a: "좋아요! 몇 시에 만날까요?", pool: ["책상 위에 있어요.", "갈비탕 한 그릇 주세요.", "여름에는 수영해요."] },
    { lid: "b1a_l8", q: "한강에 어떻게 가요?", a: "가까우니까 걸어서 가요.", pool: ["불고기가 맛있습니다.", "제 명함입니다.", "화요일에 일해요."] },
    { lid: "b1a_l8", q: "매일 아침에 뭐 해요?", a: "한국 노래를 자주 들어요.", pool: ["냉장고는 방에 있어요.", "사천 원이에요.", "일요일에 잤어요."] }
  ];

  function koreanQAs(lid = null) {
    return lid ? KOREAN_QA_BANK.filter((x) => x.lid === lid) : [...KOREAN_QA_BANK];
  }

  const EAR_SPELLING_BANK = [
    { lid: "l_snu1a_01", spelling: "입니다", phonetic: "[임니다]", wrongs: ["임니다", "인니다", "입니따"], rule: "Biến âm mũi: patchim ㅂ gặp ㄴ đọc thành [ㅁ]" },
    { lid: "l_snu1a_01", spelling: "입니까", phonetic: "[임니까]", wrongs: ["임니까", "인니까", "임니가"], rule: "Biến âm mũi: patchim ㅂ gặp ㄴ đọc thành [ㅁ]" },
    { lid: "b1a_l2", spelling: "시계", phonetic: "[시게]", wrongs: ["시게", "시개", "시기"], rule: "Âm 예 sau phụ âm ㄱ thường phát âm đơn giản hóa thành [게]" },
    { lid: "b1a_l2", spelling: "창문", phonetic: "[창문]", wrongs: ["찬문", "참문", "짱문"], rule: "Âm cuối ㅇ giữ nguyên âm mũi [ng]" },
    { lid: "b1a_l3", spelling: "한국어", phonetic: "[한구거]", wrongs: ["한구거", "항국어", "한극어"], rule: "Nối âm: patchim ㄱ gặp nguyên âm 어 nối lên thành [거]" },
    { lid: "b1a_l3", spelling: "읽어요", phonetic: "[일거요]", wrongs: ["일거요", "익어요", "이거요"], rule: "Nối âm patchim kép ㄺ: ㄹ ở lại, ㄱ nối lên sau thành [일거요]" },
    { lid: "b1a_l3", spelling: "백화점", phonetic: "[배콰점]", wrongs: ["배콰점", "백과점", "배카점"], rule: "Bật hơi hóa: ㄱ + ㅎ gộp thành âm bật hơi [ㅋ]" },
    { lid: "b1a_l4", spelling: "약국", phonetic: "[약꾹]", wrongs: ["약꾹", "야국", "악국"], rule: "Căng âm hóa: patchim ㄱ gặp ㄱ đọc căng thành [꾹]" },
    { lid: "b1a_l4", spelling: "식당", phonetic: "[식땅]", wrongs: ["식땅", "시당", "식당이"], rule: "Căng âm hóa: patchim ㄱ gặp ㄷ đọc căng thành [땅]" },
    { lid: "b1a_l4", spelling: "학교", phonetic: "[학꾜]", wrongs: ["학꾜", "하교", "학고"], rule: "Căng âm hóa: patchim ㄱ gặp ㄱ đọc căng thành [꾜]" },
    { lid: "b1a_l5", spelling: "십육", phonetic: "[심뉵]", wrongs: ["심뉵", "십뉵", "시뉵"], rule: "Chèn ㄴ + Biến âm mũi số 16 đọc [심뉵]" },
    { lid: "b1a_l5", spelling: "십삼", phonetic: "[십쌈]", wrongs: ["십쌈", "심삼", "시삼"], rule: "Căng âm hóa: patchim ㅂ gặp ㅅ đọc thành [쌈]" },
    { lid: "b1a_l6", spelling: "좋아요", phonetic: "[조아요]", wrongs: ["조아요", "조하요", "좋하요"], rule: "Giản lược ㅎ (ㅎ 탈락): ㅎ trước nguyên âm bị câm" },
    { lid: "b1a_l6", spelling: "많아요", phonetic: "[마나요]", wrongs: ["마나요", "만하요", "만아요"], rule: "Giản lược ㅎ trên patchim kép ㄶ → ㄴ nối lên thành [마나요]" },
    { lid: "b1a_l7", spelling: "춥습니다", phonetic: "[춤씀니다]", wrongs: ["춤씀니다", "춥씀니다", "춤습니다"], rule: "Đồng hóa mũi + Căng âm hóa trong đuôi -습니다" },
    { lid: "b1a_l8", spelling: "덥네요", phonetic: "[덤네요]", wrongs: ["덤네요", "덥래요", "덤래요"], rule: "Biến âm mũi: patchim ㅂ gặp ㄴ đọc thành [ㅁ]" },
    { lid: "b1a_l8", spelling: "같이", phonetic: "[가치]", wrongs: ["가치", "가티", "갓이"], rule: "Âm vòm hóa (구개음화): patchim ㅌ gặp 이 đọc thành [치]" }
  ];

  function earSpellingDrills(lid = null) {
    return lid ? EAR_SPELLING_BANK.filter((x) => x.lid === lid) : [...EAR_SPELLING_BANK];
  }

  function isThinkKorean() {
    try {
      return localStorage.getItem("kla_think_korean") === "true";
    } catch {
      return false;
    }
  }

  function setThinkKorean(enabled) {
    try {
      localStorage.setItem("kla_think_korean", enabled ? "true" : "false");
    } catch {}
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.toggle("think-korean-mode", !!enabled);
    }
    return !!enabled;
  }

  return {
    normalize,
    decomposeChar,
    choseong,
    jamoDiff,
    category,
    answers,
    isAnswer,
    variants,
    distractors,
    explain,
    flatten,
    key,
    queue,
    lessonMeta,
    explainPhonetic,
    chunkFor,
    conceptCue,
    koreanQAs,
    earSpellingDrills,
    isThinkKorean,
    setThinkKorean,
  };
});
