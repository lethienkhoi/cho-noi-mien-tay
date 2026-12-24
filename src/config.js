// Hằng số chỉnh game (B3). Đơn vị toạ độ: "u" = 1px của khung thiết kế rộng 390 (như keyframe pv1).
export const CONFIG = {
  // ---- thời gian mỗi câu (B5: nhanh hơn, có sàn cho máy nhận giọng kịp trả kết quả)
  // T = (TIME_BASE + TIME_PER_WORD x số chữ) x hệ số giảm theo số ghe đã qua; từ HARD_FROM điểm hai hằng số này rút dần.
  // T là thời gian thanh đỏ chạy hết = lúc ghe hàng tới SÁT MŨI ghe mình. Sau đó còn TIME_GRACE ân hạn
  // (ghe hàng nhích nốt khoảng cách cuối) rồi mới đụng: đọc khớp trong ân hạn vẫn nhảy.
  // 2026-11-17 (lần 2): Khôi thấy vẫn nhanh -> 2,6s + 0,8s/chữ, giảm 1%/ghe tới 70%, sàn 2,2s + 0,35s/chữ; ân hạn 0,4s.
  TIME_BASE: 2.6,           // giây, lúc mới vào
  TIME_PER_WORD: 0.8,      // giây cho mỗi chữ (âm tiết) của câu phiên âm, lúc mới vào
  TIME_DECAY_PER_PASS: 0.01, // mỗi ghe qua được, thời gian còn (1 - n*decay)
  TIME_MIN_FACTOR: 0.9,     // giảm theo ghe tối đa 10%; từ 1000 điểm xem HARD_*
  // Chờ người đang đọc (máy nghe iPhone trả chữ trễ): ghe hàng dừng sát mũi tối đa HOLD_MAX giây
  // nếu đã đọc đúng >= HOLD_MIN_FRAC số chữ và vừa có chữ đúng mới trong HOLD_FRESH giây.
  HOLD_MAX: 2.4,
  HOLD_MIN_FRAC: 0.5,
  HOLD_FRESH: 1.6,
  TIME_GRACE: 0.4,         // giây ân hạn sau khi thanh thời gian hết, trước khi hai ghe chạm

  // ---- level câu theo số ghe đã qua: qua >= mốc thì mở level kế (level 5 chưa có câu -> lấy level cao nhất có sẵn)
  // 2026-12-23 (Khôi): tính theo ĐIỂM. Dưới 500 điểm toàn câu ngắn 2–3 chữ, từ 500 câu bắt đầu dài ra.
  LEVEL_SCORE: [0, 500, 1000, 1600, 2300],   // chỉ để ghi nhãn mức; độ dài câu theo WORDS_AT
  // 2026-12-24 (Khôi): số chữ của câu theo điểm, tăng đều chứ không nhảy bậc. Từ 1000 điểm mỗi ghe dài thêm ~1 chữ.
  // [điểm, số chữ]: giữa hai mốc thì nội suy. Dưới 500: câu 2–4 chữ.
  WORDS_AT: [[500, 5], [1000, 7.5], [2000, 14], [3000, 20], [4000, 25]],
  // giây mỗi câu từ 1000 điểm: rút dần mãi, mỗi chữ từ 0,8s xuống sát 0,34s (người đọc lẹ ~0,2s/chữ, chừa cho máy nghe)
  HARD_FROM: 1000, HARD_SPAN: 1500, HARD_BASE: 1.5, HARD_PER_WORD: 0.34,
  AVOID_RECENT: 6,          // không ra câu na ná (chung từ 2 chữ) với N câu gần nhất
  SEEN_KEY: 'choNoiMienTay.seen.v1', // các câu đã gặp, nhớ giữa các ván

  // ---- điểm
  // 2026-11-18 Khôi: điểm theo đơn vị trăm. Lên đời và mức câu vẫn tính theo SỐ GHE qua, không theo điểm.
  SCORE_PASS: 100,          // qua ghe +100
  SCORE_DIALECT_BONUS: 50,  // đọc đúng giọng miền Tây +50 (2026-12-24, Khôi; trước là +200)
  PASSES_PER_TIER: 5,       // cứ 5 câu lên đời phương tiện
  MAX_TIER: 5,

  // ---- bố cục chạy ngang kiểu game khủng long (B5). y của làn tính từ ĐÁY khung để luôn nằm trên khung chữ.
  DESIGN_W: 390,
  HORIZON: 250,             // y từ trên xuống, như pv1
  // Giữ KHUNG DỌC 9:16 (Khôi xác nhận 2026-11-17): chỉ ghe chạy ngang trong khung dọc.
  LANE_Y_FRAC: 0.56,        // mặt nước của làn chạy = 56% chiều cao khung (giữa màn: trên là chợ nổi, dưới là khung chữ)
  LANE_MIN_Y: 380,          // màn thấp: làn không lên sát hậu cảnh hơn mốc này
  LANE_PANEL_GAP: 30,       // làn luôn cao hơn mép trên khung chữ (ước lượng khung cao nhất) ít nhất bấy nhiêu u
  PANEL_MAX_H: 268,         // khung chữ cao nhất (câu level 4, 3 dòng) + lề dưới 22u
  HERO_X: 84,               // tâm ghe mình (~20% bề rộng)
  HERO_W: 94,               // bề rộng ghe mình (u); phương tiện có mũi dài lấy HERO_WS để NHÂN VẬT không bị teo
  HERO_WS: [94, 114, 118, 126, 126, 114],
  STALL_W: 110,             // bề rộng ghe hàng ~28% màn (u)
  STALL_GAP: 10,            // khoảng cách mũi-mũi lúc thanh thời gian hết (u); hết ân hạn thì chạm nhau
  STALL_OVERLAP: 8,         // lúc đụng hai mũi lấn vào nhau một chút cho thấy cú va
  SHOCK_AT: 0.6,            // tiến độ ghe hàng (0..1) bắt đầu hết hồn

  // ---- nhảy
  JUMP_TIME: 0.9,           // giây
  JUMP_HEIGHT: 130,         // u, cao hơn ghe hàng + người bán
  JUMP_FORWARD: 6,          // u nhích tới trước ở đỉnh cung
  EXIT_EXTRA: 0.4,          // giây ghe hàng trôi tiếp ra khỏi màn sau khi đáp
  COCKY_TIME: 0.7,          // giây mặt đắc chí sau khi đáp
  NEXT_ROUND_DELAY: 0.15,   // giây chờ trước câu kế

  // ---- đụng
  CRASH_TO_RESULT: 1.6,     // giây trước khi hiện bảng kết quả
  SHAKE_TIME: 0.35,
  CRASH_SNAP_T: 0.42,       // giây sau va chạm thì chụp ảnh cho bảng kết quả (RẦM!, nhân vật đang văng, bong bóng chửi đã nảy xong)

  // ---- chữ to khi được thưởng giọng miền Tây
  PRAISE_TIME: 1.35,

  // ---- bong bóng chửi
  TAUNT_HOLD: 1.4,          // giây giữ bong bóng (chưa tính lúc mờ đi)
  TAUNT_FADE: 0.3,
  TAUNT_MAX_W: 210,         // u
  TAUNT_FONT: 17,           // u

  // ---- tốc độ cảnh: trôi parallax nhân theo tốc độ ghe hàng (so với lúc mới vào)
  SPEED_DRIFT_MAX: 2.2,

  // ---- nhạc nền: xem assets/audio/nhac/playlist.json

  // ---- cảnh theo giờ trong ngày, đổi mỗi lần lên đời (2026-12-23): sáng sớm, ban ngày, trưa nắng, hoàng hôn, chạng vạng, đêm trăng
  // sky: 4 màu từ trên xuống chân trời; water: 4 màu; tint [màu, độ đậm] phủ lên bờ; sun [x, y, bán kính, màu, quầng]; night 0..1
  SCENES: [
    { sky: ['#69b9e0', '#a9dcea', '#ffe3b8', '#ffc98f'], water: ['#ffd9a6', '#7fd0bd', '#2aa39a', '#15787c'], tint: ['#ffb570', 0.16], far: ['#ffd9b0', 0.32], sun: [292, 150, 25, '#fff3c0', '#ffd98a'], night: 0 },
    { sky: ['#2f9be0', '#62c0ee', '#b5e7f5', '#e6f8f2'], water: ['#b5efe0', '#4cc7bd', '#1b9fa3', '#0d6f82'], tint: ['#ffffff', 0], far: ['#c9eef5', 0.3], sun: [305, 92, 27, '#fffbe0', '#fff2b8'], night: 0 },
    { sky: ['#1f8bd8', '#4fb4ea', '#a4def2', '#fff0c4'], water: ['#fff0bd', '#5fd0a8', '#16a08c', '#0b6d74'], tint: ['#ffe27a', 0.1], far: ['#dff3e6', 0.32], sun: [200, 118, 31, '#ffffff', '#fff0a0'], night: 0 },
    { sky: ['#5b4a9c', '#c8608f', '#ff8f62', '#ffcf6e'], water: ['#ffc36b', '#e8806a', '#94568a', '#3f3a74'], tint: ['#c8403a', 0.3], far: ['#e8796e', 0.55], sun: [255, 186, 38, '#fff0a8', '#ffb45c'], night: 0.25 },
    { sky: ['#27285f', '#5a4591', '#b06a9f', '#f2a08a'], water: ['#e79a92', '#7a6aa8', '#3a4b8c', '#1d2a5c'], tint: ['#3b2f86', 0.42], far: ['#8a68a6', 0.62], sun: [270, 206, 30, '#ffd9a0', '#ff9f7a'], night: 0.65 },
    { sky: ['#0b1538', '#16285a', '#274679', '#4a6f9a'], water: ['#5f8db0', '#2b5c86', '#163a66', '#0a1f42'], tint: ['#0c1a4a', 0.55], far: ['#1e3768', 0.75], sun: [300, 118, 26, '#fdf6d8', '#a9c8ff'], night: 1 },
  ],
  SCENE_FADE: 1.6,          // giây hoà cảnh khi lên đời
  DRIFT_BANK_FAR: 3, DRIFT_BANK_NEAR: 15, DRIFT_CLOUD: 4,

  // ---- render
  MAX_DPR: 2,               // dpr 3 vẫn vẽ ở 2 để giữ 60fps và bộ nhớ (iOS)
  WATER_STREAKS: 16,
  DRIFT_FAR: 9, DRIFT_MID: 18, DRIFT_FG: 70, // u/giây, cảnh trôi sang trái

  LEGACY_BEST_KEY: 'choNoiMienTay.best.v1', // kỷ lục cũ thang +1 — chỉ đọc một lần để đổi ×100
  TOP_KEY: 'choNoiMienTay.top.v2',          // bảng 4 điểm cao nhất [{s, d:'dd/mm'}] thang trăm
};
