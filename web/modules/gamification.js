/**
 * NoliKorea V10 — Interactive Noli Shiba Dress-Up, Mix & Match Wardrobe & Pet Reactions
 * - Mix & Match đa tầng (Mắt, Đầu, Tai, Cổ/Trang phục, Lưng, Cầm tay) đắp SVG trực tiếp lên ảnh Noli
 * - Mặc thử trước đồ chưa mở khóa (Preview) + Chạm vuốt Noli nghe thoại Hàn-Việt theo phụ kiện
 * - Tương thích ngược hoàn toàn với XP milestones & tất cả API V7/V8
 */

window.NoliGamification = (() => {
  'use strict';

  const KEY_EQUIPPED = 'kla_equipped_accessory';
  const KEY_LOADOUT = 'kla_equipped_loadout';

  // 4 Evolution Stages based on cumulative XP
  const EVOLUTION_STAGES = [
    {
      level: 1,
      minXP: 0,
      maxXP: 499,
      title: 'Noli Tân Binh',
      icon: '🐶',
      desc: 'Chú cún Noli đeo khăn quàng đỏ, bắt đầu chặng đường chinh phục Seoul 1A!',
    },
    {
      level: 2,
      minXP: 500,
      maxXP: 1999,
      title: 'Noli Học Giả',
      icon: '🎓',
      desc: 'Noli chăm chỉ soi từng cấu trúc ngữ pháp, phản xạ nghe nói ngày một vững vàng!',
    },
    {
      level: 3,
      minXP: 2000,
      maxXP: 4999,
      title: 'Noli Tinh Anh',
      icon: '👑',
      desc: 'Noli giao tiếp tự tin và lưu loát, chinh phục ngữ điệu tự nhiên như người bản xứ!',
    },
    {
      level: 4,
      minXP: 5000,
      maxXP: 999999,
      title: 'Noli Thủ Khoa SNU',
      icon: '🏆',
      desc: 'Noli tốt nghiệp xuất sắc Đại học Quốc gia Seoul, hoàn thành trọn vẹn giáo trình Seoul 1A!',
    },
  ];

  // 10 Unique Mascot Accessories Unlocked by Cumulative XP (do NOT add extra `id:` keys outside this list)
  const NOLI_ACCESSORIES = [
    {
      id: 'scarf_red',
      name: 'Khăn Quàng Đỏ',
      slot: 'Phụ kiện cổ',
      slotKey: 'neck',
      minXP: 0,
      icon: '🧣',
      quoteKo: '오늘 기분이 아주 좋아요',
      quoteVi: 'Hôm nay tâm trạng mình rất vui! Cùng học nhé!',
      desc: 'Chiếc khăn quàng ấm áp đồng hành cùng Noli từ những bài học Hangul đầu tiên.',
    },
    {
      id: 'glasses_round',
      name: 'Kính Tròn Trí Thức',
      slot: 'Phụ kiện mắt',
      slotKey: 'eyes',
      minXP: 100,
      icon: '👓',
      quoteKo: '이거는 제 안경이에요.',
      quoteVi: 'Đây là cặp kính của mình nè — học ngữ pháp cực rõ!',
      desc: 'Kính cận tròn gọng vàng tri thức, tăng độ tập trung tối đa khi soi ngữ pháp.',
    },
    {
      id: 'snu_backpack',
      name: 'Balo Đại Học SNU',
      slot: 'Phụ kiện lưng',
      slotKey: 'back',
      minXP: 250,
      icon: '🎒',
      quoteKo: '안녕히 계세요. 내일 학교에서 만나요.',
      quoteVi: 'Đeo balo SNU hẹn gặp bạn ở trường mỗi ngày nha!',
      desc: 'Balo phong cách sinh viên Seoul, chứa trọn bộ giáo trình và sổ tay từ vựng.',
    },
    {
      id: 'kpop_headphone',
      name: 'Tai Nghe K-Pop Studio',
      slot: 'Đội đầu',
      slotKey: 'head',
      minXP: 500,
      icon: '🎧',
      quoteKo: '매일 아침 한국 노래를 들어요.',
      quoteVi: 'Mỗi sáng đều nghe nhạc Hàn & luyện Shadowing!',
      desc: 'Tai nghe chuẩn phòng thu âm thanh vòm, bắt trọn từng âm sắc CD Audio bản xứ.',
    },
    {
      id: 'iced_americano',
      name: 'Cà Phê Đá Ah-Ah',
      slot: 'Cầm tay',
      slotKey: 'hand',
      minXP: 800,
      icon: '☕',
      quoteKo: '오늘 커피숍에서 커피 마셔요?',
      quoteVi: 'Nạp năng lượng "Ah-Ah" cày tiếp Seoul 1A nào!',
      desc: 'Ly cà phê đá "Ah-Ah" chuẩn phong cách sinh viên Hàn, nạp tràn trề năng lượng học.',
    },
    {
      id: 'cherry_blossom',
      name: 'Cài Hoa Anh Đào Yeouido',
      slot: 'Cài tai',
      slotKey: 'ear',
      minXP: 1200,
      icon: '🌸',
      quoteKo: '봄은 따뜻하고 꽃이 많이 피어요.',
      quoteVi: 'Mùa xuân ấm áp và hoa anh đào nở rộ trên tai Noli!',
      desc: 'Nhành hoa anh đào hái từ công viên Yeouido Seoul mùa xuân rạng rỡ.',
    },
    {
      id: 'taekwondo_belt',
      name: 'Đai Đen Taekwondo',
      slot: 'Trang phục',
      slotKey: 'neck',
      minXP: 1800,
      icon: '🥋',
      quoteKo: '저는 오늘 공원에서 운동해요.',
      quoteVi: 'Tập thể lực phản xạ nói tiếng Hàn nhanh như chớp!',
      desc: 'Võ phục đai đen quyền lực, phản xạ giao tiếp nhanh nhạy và chuẩn xác.',
    },
    {
      id: 'royal_hanbok',
      name: 'Áo Hanbok Hoàng Gia',
      slot: 'Trang phục',
      slotKey: 'neck',
      minXP: 2500,
      icon: '👘',
      quoteKo: '만나서 반갑습니다.',
      quoteVi: 'Rất hân hạnh được gặp bạn trong trang phục Hanbok!',
      desc: 'Áo Hanbok gấm thêu chỉ vàng quý phái, phong thái đĩnh đạc tự tin nói tiếng Hàn.',
    },
    {
      id: 'gold_crown',
      name: 'Vương Miện Vàng Shilla',
      slot: 'Đội đầu',
      slotKey: 'head',
      minXP: 3500,
      icon: '👑',
      quoteKo: '열심히 하시네요! 아주 멋져요.',
      quoteVi: 'Bạn học chăm quá — phong thái cao thủ Shilla!',
      desc: 'Vương miện vàng báu vật hoàng gia Shilla nghìn năm, khẳng định bản lĩnh cao thủ.',
    },
    {
      id: 'snu_graduate_cap',
      name: 'Mũ Cử Nhân Thủ Khoa SNU',
      slot: 'Đội đầu',
      slotKey: 'head',
      minXP: 5000,
      icon: '🎓',
      quoteKo: '멋져요! 한국어 공부를 열심히 하시네요.',
      quoteVi: 'Tuyệt vời! Noli Thủ khoa SNU tự hào về bạn!',
      desc: 'Mũ cử nhân danh giá tốt nghiệp thủ khoa Đại học Quốc gia Seoul danh tiếng!',
    },
  ];

  // Multi-slot outfit presets (note: uses `code` instead of `id` to keep `NOLI_ACCESSORIES` id check clean)
  const OUTFIT_PRESETS = [
    {
      code: 'snu_campus',
      label: '🎒 Sinh viên SNU',
      items: ['scarf_red', 'glasses_round', 'snu_backpack', 'iced_americano', 'snu_graduate_cap'],
    },
    {
      code: 'kpop_vibe',
      label: '🎧 Chill Seoul',
      items: ['kpop_headphone', 'cherry_blossom', 'iced_americano', 'scarf_red'],
    },
    {
      code: 'royal_joseon',
      label: '👑 Hoàng gia',
      items: ['royal_hanbok', 'gold_crown', 'cherry_blossom', 'glasses_round'],
    },
  ];

  let previewId = null;
  let lastQuote = { ko: '', vi: '' };

  function getAcc(accId) {
    return NOLI_ACCESSORIES.find((a) => a.id === accId) || null;
  }

  function getCurrentXP() {
    if (window.NoliXP && typeof window.NoliXP.get === 'function') {
      return window.NoliXP.get();
    }
    if (window.db && typeof window.db.xp === 'number') {
      return window.db.xp;
    }
    try {
      const stored = localStorage.getItem('kla_xp');
      return stored ? parseInt(stored, 10) || 0 : 0;
    } catch {
      return 0;
    }
  }

  function sanitizeLoadout(raw, currentXP) {
    const clean = {};
    if (raw && typeof raw === 'object') {
      for (const accId of Object.values(raw)) {
        const item = getAcc(accId);
        if (item && item.minXP <= currentXP) {
          clean[item.slotKey] = item.id;
        }
      }
    }
    return clean;
  }

  function getEquippedLoadout() {
    const currentXP = getCurrentXP();
    let loadout = null;
    try {
      const raw = localStorage.getItem(KEY_LOADOUT);
      if (raw) loadout = sanitizeLoadout(JSON.parse(raw), currentXP);
    } catch {}

    if (!loadout || Object.keys(loadout).length === 0) {
      let savedId = 'scarf_red';
      try { savedId = localStorage.getItem(KEY_EQUIPPED) || 'scarf_red'; } catch {}
      const item = getAcc(savedId);
      const valid = item && item.minXP <= currentXP ? item : NOLI_ACCESSORIES[0];
      loadout = { [valid.slotKey]: valid.id };
      try {
        localStorage.setItem(KEY_LOADOUT, JSON.stringify(loadout));
        localStorage.setItem(KEY_EQUIPPED, valid.id);
      } catch {}
    }
    return loadout;
  }

  function saveLoadout(loadout, primaryId = null) {
    const entries = Object.values(loadout);
    if (!entries.length) {
      loadout.neck = 'scarf_red';
    }
    const chosenPrimary = primaryId && Object.values(loadout).includes(primaryId)
      ? primaryId
      : Object.values(loadout)[Object.values(loadout).length - 1] || 'scarf_red';
    try {
      localStorage.setItem(KEY_LOADOUT, JSON.stringify(loadout));
      localStorage.setItem(KEY_EQUIPPED, chosenPrimary);
    } catch {}
  }

  function getEquippedAccessory() {
    const currentXP = getCurrentXP();
    let savedId = 'scarf_red';
    try { savedId = localStorage.getItem(KEY_EQUIPPED) || 'scarf_red'; } catch {}
    let item = getAcc(savedId);

    const loadout = getEquippedLoadout();
    const wornIds = Object.values(loadout);

    if (!item || item.minXP > currentXP || (wornIds.length && !wornIds.includes(item.id))) {
      item = getAcc(wornIds[wornIds.length - 1]) || NOLI_ACCESSORIES[0];
      if (!item || item.minXP > currentXP) item = NOLI_ACCESSORIES[0];
      try {
        localStorage.setItem(KEY_EQUIPPED, item.id);
      } catch {}
    }
    return item;
  }

  function equipAccessory(accId) {
    const currentXP = getCurrentXP();
    const item = getAcc(accId);
    if (!item) return false;

    if (currentXP < item.minXP) {
      showToast(`🔒 Cần đạt ${item.minXP} XP để mở khóa phụ kiện này (hiện có ${currentXP} XP)!`);
      return false;
    }

    previewId = null;
    const loadout = getEquippedLoadout();
    loadout[item.slotKey] = item.id;
    saveLoadout(loadout, item.id);

    renderWardrobeView();
    updateAppMascotBadge();
    showToast(`✨ Đã phối: ${item.icon} ${item.name} cho Noli!`);
    return true;
  }

  function toggleSlotAccessory(accId) {
    const currentXP = getCurrentXP();
    const item = getAcc(accId);
    if (!item) return false;
    if (currentXP < item.minXP) {
      previewAccessory(accId);
      return false;
    }
    previewId = null;
    const loadout = getEquippedLoadout();
    if (loadout[item.slotKey] === item.id) {
      if (Object.keys(loadout).length <= 1) {
        showToast('🧣 Hãy giữ ít nhất 1 phụ kiện cho Noli nhé!');
        return false;
      }
      delete loadout[item.slotKey];
      saveLoadout(loadout);
      renderWardrobeView();
      updateAppMascotBadge();
      showToast(`Đã tháo ${item.icon} ${item.name}`);
      return true;
    }
    return equipAccessory(accId);
  }

  function previewAccessory(accId) {
    const item = getAcc(accId);
    if (!item) return;
    previewId = previewId === accId ? null : accId;
    if (previewId) {
      lastQuote = { ko: item.quoteKo, vi: `[Mặc thử ${item.name}] ${item.quoteVi}` };
    }
    renderWardrobeView();
  }

  function applyPreset(presetCode) {
    const currentXP = getCurrentXP();
    previewId = null;
    let loadout = {};
    if (presetCode === 'random') {
      const unlocked = NOLI_ACCESSORIES.filter((a) => a.minXP <= currentXP);
      const bySlot = {};
      unlocked.forEach((a) => {
        bySlot[a.slotKey] ||= [];
        bySlot[a.slotKey].push(a);
      });
      for (const [slotKey, list] of Object.entries(bySlot)) {
        const pick = list[Math.floor(Math.random() * list.length)];
        if (pick) loadout[slotKey] = pick.id;
      }
    } else {
      const preset = OUTFIT_PRESETS.find((p) => p.code === presetCode);
      if (!preset) return;
      for (const accId of preset.items) {
        const item = getAcc(accId);
        if (item && item.minXP <= currentXP) {
          loadout[item.slotKey] = item.id;
        }
      }
      if (!Object.keys(loadout).length) loadout = { neck: 'scarf_red' };
    }
    saveLoadout(loadout);
    renderWardrobeView();
    updateAppMascotBadge();
    showToast(`🎨 Đã phối bộ: ${getStyleTitle(loadout)}!`);
  }

  function getStyleTitle(loadout) {
    const worn = new Set(Object.values(loadout || {}));
    if (worn.has('royal_hanbok') && worn.has('gold_crown')) return '👑 Hoàng tộc Joseon';
    if (worn.has('snu_graduate_cap') && worn.has('glasses_round')) return '🎓 Thủ khoa Học bá SNU';
    if (worn.has('taekwondo_belt') && worn.has('snu_backpack')) return '🥋 Võ sĩ Thần tốc';
    if (worn.has('kpop_headphone') && worn.has('iced_americano')) return '🎧 Idol Chill Ah-Ah';
    if (worn.has('cherry_blossom') && worn.has('royal_hanbok')) return '🌸 Mùa xuân Gyeongbok';
    if (worn.has('glasses_round') && worn.has('snu_backpack')) return '📚 Sinh viên Seoul';
    if (worn.size >= 4) return '✨ Noli Thời thượng';
    return '🧣 Tân binh Ấm áp';
  }

  function getLayerSVG(accId) {
    switch (accId) {
      case 'snu_backpack':
        return '<g class="noli-acc-backpack"><rect x="72" y="57" width="19" height="27" rx="6" fill="#1d4ed8" stroke="#0f172a" stroke-width="2"/><rect x="75" y="64" width="13" height="8" rx="3" fill="#60a5fa"/><path d="M23 73 L28 92 M77 73 L72 92" stroke="#1e40af" stroke-width="4" stroke-linecap="round"/></g>';
      case 'scarf_red':
        return '<g class="noli-acc-scarf"><path d="M25 71 Q50 85 75 71 L71 84 Q50 95 29 84 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.6"/><path d="M35 81 L45 84 L41 97 L31 95 Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.5"/></g>';
      case 'taekwondo_belt':
        return '<g class="noli-acc-tkd"><path d="M24 72 L50 93 L76 72 L73 96 L27 96 Z" fill="#f8fafc" stroke="#334155" stroke-width="1.5"/><path d="M36 74 L50 87 L64 74" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/><rect x="26" y="85" width="48" height="6" rx="2.5" fill="#0f172a"/><rect x="61" y="85" width="4" height="6" fill="#facc15"/><rect x="67" y="85" width="3" height="6" fill="#facc15"/></g>';
      case 'royal_hanbok':
        return '<g class="noli-acc-hanbok"><path d="M22 72 Q50 86 78 72 L81 97 L19 97 Z" fill="#be185d" stroke="#fbbf24" stroke-width="1.8"/><path d="M37 73 L50 90 L63 73" fill="none" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M52 84 Q63 82 68 89 Q60 95 52 88 Z" fill="#fbbf24"/><path d="M53 87 L56 97 M57 87 L63 96" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/></g>';
      case 'glasses_round':
        return '<g class="noli-acc-glasses"><circle cx="34" cy="48" r="10.5" fill="rgba(186,230,253,0.16)" stroke="#f59e0b" stroke-width="2.6"/><circle cx="66" cy="48" r="10.5" fill="rgba(186,230,253,0.16)" stroke="#f59e0b" stroke-width="2.6"/><path d="M44.5 47 Q50 43.5 55.5 47" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/><path d="M17 45 L23.5 47 M76.5 47 L83 45" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/><path d="M29 44 L33 41 M61 44 L65 41" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/></g>';
      case 'kpop_headphone':
        return '<g class="noli-acc-headphone"><path d="M15 35 Q50 -2 85 35" fill="none" stroke="#4f46e5" stroke-width="4.5" stroke-linecap="round"/><rect x="9" y="24" width="11" height="20" rx="5" fill="#1e1b4b" stroke="#22d3ee" stroke-width="2"/><rect x="80" y="24" width="11" height="20" rx="5" fill="#1e1b4b" stroke="#22d3ee" stroke-width="2"/></g>';
      case 'cherry_blossom':
        return '<g class="noli-acc-sakura" transform="translate(75 18)"><ellipse cx="4" cy="5" rx="6" ry="3" transform="rotate(28)" fill="#22c55e"/><circle cx="0" cy="-6" r="4.3" fill="#fbcfe8"/><circle cx="5.7" cy="-1.8" r="4.3" fill="#f9a8d4"/><circle cx="3.5" cy="4.8" r="4.3" fill="#fbcfe8"/><circle cx="-3.5" cy="4.8" r="4.3" fill="#f9a8d4"/><circle cx="-5.7" cy="-1.8" r="4.3" fill="#fbcfe8"/><circle cx="0" cy="0" r="2.6" fill="#fde047"/></g>';
      case 'gold_crown':
        return '<g class="noli-acc-crown"><path d="M35 22 L38 7 L45 15 L50 4 L55 15 L62 7 L65 22 Z" fill="#facc15" stroke="#b45309" stroke-width="1.6" stroke-linejoin="round"/><rect x="35" y="19" width="30" height="4.5" rx="2" fill="#f59e0b" stroke="#b45309" stroke-width="1.2"/><circle cx="50" cy="14" r="2" fill="#ef4444"/><circle cx="41" cy="16" r="1.5" fill="#22c55e"/><circle cx="59" cy="16" r="1.5" fill="#22c55e"/></g>';
      case 'snu_graduate_cap':
        return '<g class="noli-acc-grad"><path d="M27 12 L50 3 L73 12 L50 20 Z" fill="#1e293b" stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round"/><rect x="36" y="15" width="28" height="7" rx="2" fill="#334155"/><path d="M68 13 L73 25 L71 31" fill="none" stroke="#facc15" stroke-width="2.2" stroke-linecap="round"/><circle cx="71" cy="31" r="2.2" fill="#eab308"/></g>';
      case 'iced_americano':
        return '<g class="noli-acc-coffee" transform="rotate(-8 82 78)"><path d="M74 66 L90 66 L87 92 L77 92 Z" fill="rgba(120,53,15,0.9)" stroke="#e2e8f0" stroke-width="1.6"/><path d="M73 66 L91 66 L90 62 L74 62 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/><rect x="77" y="69" width="4" height="4" rx="0.8" fill="rgba(224,242,254,0.85)"/><rect x="82" y="72" width="4" height="4" rx="0.8" fill="rgba(224,242,254,0.85)"/><path d="M84 62 L88 51" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/></g>';
      default:
        return '';
    }
  }

  function renderDressupSVG(customLoadout = null) {
    const loadout = customLoadout || getEquippedLoadout();
    const order = ['back', 'neck', 'eyes', 'head', 'ear', 'hand'];
    const layers = order.map((slotKey) => getLayerSVG(loadout[slotKey])).filter(Boolean).join('');
    return `<svg class="noli-dressup-svg" viewBox="0 0 100 100" aria-hidden="true">${layers}</svg>`;
  }

  function renderAvatarHTML(size = 44, { extraClass = '', loadout = null } = {}) {
    return `<span class="noli-dressup-stage ${extraClass}" style="width:${size}px;height:${size}px;"><img src="./assets/noli-shiba.webp" class="noli-shiba" alt="Noli Shiba" width="${size}" height="${size}">${renderDressupSVG(loadout)}</span>`;
  }

  function getCurrentStage(xpAmount = null) {
    const currentXP = xpAmount != null ? xpAmount : getCurrentXP();
    for (let i = EVOLUTION_STAGES.length - 1; i >= 0; i--) {
      if (currentXP >= EVOLUTION_STAGES[i].minXP) {
        return EVOLUTION_STAGES[i];
      }
    }
    return EVOLUTION_STAGES[0];
  }

  function checkAccessoryUnlocks(oldXP, newXP) {
    if (oldXP == null || newXP == null) {
      newXP = getCurrentXP();
      oldXP = newXP;
    }

    for (const acc of NOLI_ACCESSORIES) {
      if (oldXP < acc.minXP && newXP >= acc.minXP) {
        showAccessoryUnlockBanner(acc);
      }
    }
  }

  function showAccessoryUnlockBanner(acc) {
    const banner = document.createElement('div');
    banner.className = 'badge-unlock-banner';
    banner.innerHTML = `
      <div class="badge-banner-icon">${acc.icon}</div>
      <div class="badge-banner-info">
        <span class="badge-banner-tag">🎉 Mở khóa phụ kiện mới cho Noli!</span>
        <h4 class="badge-banner-title">${acc.name} (${acc.minXP} XP)</h4>
        <p class="badge-banner-desc">${acc.desc}</p>
      </div>
    `;
    document.body.appendChild(banner);

    requestAnimationFrame(() => banner.classList.add('visible'));
    setTimeout(() => {
      banner.classList.remove('visible');
      setTimeout(() => banner.remove(), 400);
    }, 4500);
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'xp-toast';
    toast.style.cssText = 'bottom: 80px; z-index: 9999;';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('xp-toast-fade');
      setTimeout(() => toast.remove(), 400);
    }, 2200);
  }

  function syncContainerDressup(selector, loadout, sizePx = 0) {
    const host = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!host) return;
    let stage = host.classList.contains('noli-dressup-stage') ? host : host.querySelector('.noli-dressup-stage');
    const img = host.querySelector('img.noli-shiba, img');
    if (!stage && img) {
      stage = document.createElement('span');
      stage.className = 'noli-dressup-stage';
      stage.style.width = sizePx ? `${sizePx}px` : '100%';
      stage.style.height = sizePx ? `${sizePx}px` : '100%';
      img.parentNode.insertBefore(stage, img);
      stage.appendChild(img);
    }
    if (!stage) return;
    let overlay = stage.querySelector('.noli-dressup-svg');
    const nextSvg = renderDressupSVG(loadout);
    if (overlay) {
      overlay.outerHTML = nextSvg;
    } else {
      stage.insertAdjacentHTML('beforeend', nextSvg);
    }
  }

  function updateAppMascotBadge() {
    const equipped = getEquippedAccessory();
    const loadout = getEquippedLoadout();
    const wornList = Object.values(loadout).map(getAcc).filter(Boolean);
    const logoBadge = document.getElementById('headerMascotAccessory');
    if (logoBadge) {
      logoBadge.textContent = equipped.icon;
      logoBadge.title = `Noli (${getStyleTitle(loadout)}): ${wornList.map((a) => a.name).join(' + ')}`;
    }
    syncContainerDressup('.app-logo', loadout);
    syncContainerDressup('.progress-noli-avatar-wrap .noli-dressup-stage', loadout);
    syncContainerDressup('#streamMascotReaction', loadout, 28);
    const streamAcc = document.getElementById('streamMascotAccessory');
    if (streamAcc) streamAcc.textContent = equipped.icon;
  }

  function petNoli(speakAudio = true) {
    const avatarWrap = document.getElementById('noliShowcaseAvatarWrap');
    const bubble = document.getElementById('noliWardrobeQuote');
    const loadout = getEffectiveShowcaseLoadout();
    const worn = Object.values(loadout).map(getAcc).filter(Boolean);
    const picked = (previewId && getAcc(previewId)) || worn[Math.floor(Math.random() * worn.length)] || NOLI_ACCESSORIES[0];
    lastQuote = { ko: picked.quoteKo, vi: picked.quoteVi };

    if (avatarWrap) {
      avatarWrap.classList.remove('noli-happy-hop');
      void avatarWrap.offsetWidth;
      avatarWrap.classList.add('noli-happy-hop');
    }
    if (bubble) {
      bubble.innerHTML = `<span class="noli-quote-ko">${picked.quoteKo}</span> <span class="noli-quote-vi">${picked.quoteVi}</span> <button type="button" class="study-action-btn sm" onclick="event.stopPropagation();window.KoreanVoice?.speak?.('${picked.quoteKo}')" title="Nghe Noli nói">🔊</button>`;
      bubble.classList.add('visible');
    }
    if (speakAudio) {
      window.KoreanVoice?.speak?.(picked.quoteKo);
    }
  }

  function getEffectiveShowcaseLoadout() {
    const loadout = { ...getEquippedLoadout() };
    if (previewId) {
      const pItem = getAcc(previewId);
      if (pItem) loadout[pItem.slotKey] = pItem.id;
    }
    return loadout;
  }

  function renderWardrobeView() {
    const currentXP = getCurrentXP();
    const stage = getCurrentStage(currentXP);
    const equipped = getEquippedAccessory();
    const savedLoadout = getEquippedLoadout();
    const effectiveLoadout = getEffectiveShowcaseLoadout();
    const wornSaved = Object.values(savedLoadout).map(getAcc).filter(Boolean);
    const previewItem = previewId ? getAcc(previewId) : null;

    const stageTitle = document.getElementById('wardrobeStageTitle');
    const totalXP = document.getElementById('wardrobeTotalXP');
    const equippedBadge = document.getElementById('noliEquippedBadge');
    const showcaseWrap = document.getElementById('noliShowcaseAvatarWrap');
    const equippedText = document.getElementById('wardrobeEquippedText');
    const styleBadge = document.getElementById('wardrobeStyleBadge');
    const nextItemLabel = document.getElementById('wardrobeNextItemLabel');
    const nextPercent = document.getElementById('wardrobeNextPercent');
    const progressFill = document.getElementById('wardrobeProgressFill');
    const countText = document.getElementById('wardrobeUnlockedCount');
    const grid = document.getElementById('wardrobeGalleryGrid');
    const quoteBox = document.getElementById('noliWardrobeQuote');

    if (stageTitle) stageTitle.textContent = `${stage.icon} Cấp ${stage.level}: ${stage.title}`;
    if (totalXP) totalXP.textContent = `⚡ ${currentXP.toLocaleString()} XP`;
    if (equippedBadge) equippedBadge.textContent = previewItem ? previewItem.icon : equipped.icon;
    if (showcaseWrap) {
      let svg = showcaseWrap.querySelector('.noli-dressup-svg');
      const svgMarkup = renderDressupSVG(effectiveLoadout);
      if (svg) svg.outerHTML = svgMarkup;
      else showcaseWrap.querySelector('img')?.insertAdjacentHTML('afterend', svgMarkup);
    }
    if (styleBadge) {
      styleBadge.textContent = previewItem ? `👁️ Đang mặc thử: ${previewItem.name}` : getStyleTitle(savedLoadout);
    }
    if (equippedText) {
      equippedText.innerHTML = `Đang phối (${wornSaved.length} món): <strong>${wornSaved.map((a) => `${a.icon} ${a.name}`).join(' · ')}</strong>`;
    }
    if (quoteBox && (lastQuote.ko || previewItem || equipped)) {
      const qKo = previewItem ? previewItem.quoteKo : (lastQuote.ko || equipped.quoteKo);
      const qVi = previewItem ? `[Mặc thử] ${previewItem.quoteVi}` : (lastQuote.vi || equipped.quoteVi);
      quoteBox.innerHTML = `<span class="noli-quote-ko">${qKo}</span> <span class="noli-quote-vi">${qVi}</span> <button type="button" class="study-action-btn sm" onclick="event.stopPropagation();window.KoreanVoice?.speak?.('${qKo}')" title="Nghe Noli nói">🔊</button>`;
    }

    const nextAcc = NOLI_ACCESSORIES.find((a) => a.minXP > currentXP);
    if (nextAcc) {
      const prevAccMin = NOLI_ACCESSORIES.filter((a) => a.minXP <= currentXP).pop()?.minXP || 0;
      const span = nextAcc.minXP - prevAccMin;
      const progress = Math.min(100, Math.max(0, Math.round(((currentXP - prevAccMin) / (span || 1)) * 100)));
      const needed = nextAcc.minXP - currentXP;
      if (nextItemLabel) nextItemLabel.textContent = `Mục tiêu tiếp: ${nextAcc.icon} ${nextAcc.name} (${nextAcc.minXP.toLocaleString()} XP - Còn ${needed.toLocaleString()} XP)`;
      if (nextPercent) nextPercent.textContent = `${progress}%`;
      if (progressFill) progressFill.style.width = `${progress}%`;
    } else {
      if (nextItemLabel) nextItemLabel.textContent = `🏆 Chúc mừng! Đã mở khóa trọn bộ 10 phụ kiện Noli!`;
      if (nextPercent) nextPercent.textContent = `100%`;
      if (progressFill) progressFill.style.width = `100%`;
    }

    const unlockedAccessories = NOLI_ACCESSORIES.filter((a) => currentXP >= a.minXP);
    if (countText) {
      countText.textContent = `${unlockedAccessories.length} / ${NOLI_ACCESSORIES.length} đã mở khóa`;
    }

    if (grid) {
      grid.innerHTML = NOLI_ACCESSORIES.map((acc) => {
        const isUnlocked = currentXP >= acc.minXP;
        const isEquipped = savedLoadout[acc.slotKey] === acc.id;
        const isPreview = previewId === acc.id;

        let actionBtn = '';
        if (isUnlocked) {
          if (isEquipped) {
            actionBtn = `<button type="button" class="btn-acc-action equipped" onclick="NoliGamification.toggleSlotAccessory('${acc.id}')">✓ Đang mặc · Tháo</button>`;
          } else {
            actionBtn = `<button type="button" class="btn-acc-action equip" onclick="NoliGamification.equipAccessory('${acc.id}')">Phối vào Noli</button>`;
          }
        } else {
          const needed = acc.minXP - currentXP;
          actionBtn = `<div class="acc-locked-row"><span class="acc-locked-pill">🔒 ${acc.minXP.toLocaleString()} XP <small>(-${needed.toLocaleString()})</small></span><button type="button" class="btn-acc-preview ${isPreview ? 'active' : ''}" onclick="NoliGamification.previewAccessory('${acc.id}')">${isPreview ? 'Bỏ thử' : '👁️ Thử'}</button></div>`;
        }

        return `
          <div class="acc-item-card ${isUnlocked ? 'unlocked' : 'locked'} ${isEquipped ? 'equipped' : ''} ${isPreview ? 'previewing' : ''}">
            <div class="acc-item-top">
              <div class="acc-item-icon">${acc.icon}</div>
              <span class="acc-slot-badge">${acc.slot}</span>
            </div>
            <div class="acc-item-name">${acc.name}</div>
            <div class="acc-item-desc">${acc.desc}</div>
            <div class="acc-item-footer">
              ${actionBtn}
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function initDOM() {
    if (document.getElementById('wardrobeModal')) return;

    const modal = document.createElement('div');
    modal.id = 'wardrobeModal';
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-overlay" onclick="NoliGamification.closeWardrobeModal()"></div>
      <div class="modal-content modal-wardrobe-dialog modal-badge-dialog">
        <div class="modal-header">
          <div class="wardrobe-modal-title">
            <span class="wardrobe-title-icon">🐕</span>
            <div>
              <h3>Tủ Đồ &amp; Phối Phụ Kiện Noli Shiba</h3>
              <p class="wardrobe-sub">Phối nhiều tầng trực tiếp lên Noli · Chạm vào Noli để tương tác tiếng Hàn</p>
            </div>
          </div>
          <button type="button" class="modal-close" onclick="NoliGamification.closeWardrobeModal()">&times;</button>
        </div>
        <div class="modal-body wardrobe-body">
          <!-- Mascot Showcase Card -->
          <div class="noli-wardrobe-showcase">
            <div class="noli-showcase-avatar-wrapper" id="noliShowcaseAvatarWrap" onclick="NoliGamification.petNoli()" title="Chạm vào Noli để xem biểu cảm &amp; nghe nói tiếng Hàn">
              <img src="./assets/noli-shiba.webp" class="noli-showcase-avatar" alt="Noli Shiba">
              <span class="noli-equipped-accessory-badge" id="noliEquippedBadge">🧣</span>
            </div>
            <div class="noli-showcase-info">
              <div class="noli-showcase-level-row">
                <h3 id="wardrobeStageTitle">Cấp 1: Noli Tân Binh</h3>
                <span class="wardrobe-style-badge" id="wardrobeStyleBadge">🧣 Tân binh Ấm áp</span>
                <span class="noli-xp-pill" id="wardrobeTotalXP">⚡ 0 XP</span>
              </div>
              <div class="noli-quote-bubble" id="noliWardrobeQuote"></div>
              <p class="noli-equipped-status" id="wardrobeEquippedText">
                Đang phối: <strong>🧣 Khăn Quàng Đỏ</strong>
              </p>
              <div class="wardrobe-progress-section">
                <div class="wardrobe-progress-label">
                  <span id="wardrobeNextItemLabel">Mục tiêu tiếp: 👓 Kính Tròn Trí Thức</span>
                  <span id="wardrobeNextPercent">0%</span>
                </div>
                <div class="wardrobe-progress-bar">
                  <div class="wardrobe-progress-fill" id="wardrobeProgressFill" style="width: 0%;"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Quick Mix & Match Bar -->
          <div class="wardrobe-preset-bar">
            <span class="wardrobe-preset-label">Phối nhanh:</span>
            ${OUTFIT_PRESETS.map((p) => `<button type="button" class="wardrobe-preset-pill" onclick="NoliGamification.applyPreset('${p.code}')">${p.label}</button>`).join('')}
            <button type="button" class="wardrobe-preset-pill" onclick="NoliGamification.applyPreset('random')">🎲 Ngẫu nhiên</button>
          </div>

          <!-- Wardrobe Grid Header -->
          <div class="wardrobe-gallery-header">
            <h4>Bộ Sưu Tập Phụ Kiện Noli (10 Món)</h4>
            <span class="wardrobe-count-pill" id="wardrobeUnlockedCount">1 / 10 đã mở khóa</span>
          </div>

          <!-- Wardrobe Grid -->
          <div class="wardrobe-grid" id="wardrobeGalleryGrid">
            <!-- Rendered dynamically -->
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function openWardrobeModal() {
    previewId = null;
    initDOM();
    renderWardrobeView();
    const modal = document.getElementById('wardrobeModal');
    if (modal) modal.classList.add('active');
  }

  function closeWardrobeModal() {
    previewId = null;
    const modal = document.getElementById('wardrobeModal');
    if (modal) modal.classList.remove('active');
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        updateAppMascotBadge();
      });
    } else {
      updateAppMascotBadge();
    }
  }

  return {
    openWardrobeModal,
    closeWardrobeModal,
    openBadgeModal: openWardrobeModal,
    closeBadgeModal: closeWardrobeModal,
    equipAccessory,
    toggleSlotAccessory,
    previewAccessory,
    applyPreset,
    petNoli,
    getEquippedAccessory,
    getEquippedLoadout,
    getStyleTitle,
    renderDressupSVG,
    renderAvatarHTML,
    checkAccessoryUnlocks,
    checkAchievements: () => checkAccessoryUnlocks(null, getCurrentXP()),
    unlockBadge: () => false,
    getCurrentStage,
    renderWardrobeView,
    updateAppMascotBadge,
    ACCESSORIES: NOLI_ACCESSORIES,
    STAGES: EVOLUTION_STAGES,
  };
})();
