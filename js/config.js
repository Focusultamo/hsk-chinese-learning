// Static configuration, curriculum metadata, and preset constants.

export const LEVELS = [
  { level: 1, lessonCount: 15, name: "HSK 1", sub: "15 บท · 150 คำ", cefr: "A1", books: ["HSK 1"], desc: "ระดับต้นพื้นฐาน · ทักทาย ชีวิตประจำวัน ตัวเลข วันเวลา พินอินและขีดอักษร" },
  { level: 2, lessonCount: 15, name: "HSK 2", sub: "15 บท · 300 คำ", cefr: "A2", books: ["HSK 2"], desc: "ระดับต้น · การเดินทาง งาน ช้อปปิ้ง การเปรียบเทียบ บทเสริมผลลัพธ์และประสบการณ์" },
  { level: 3, lessonCount: 20, name: "HSK 3", sub: "20 บท · 600 คำ", cefr: "B1", books: ["HSK 3"], desc: "ระดับต้นตอนปลาย · รูปประโยค 把 / 被 บทเสริมทิศทาง และประโยคเชื่อมซับซ้อน" },
  { level: 4, lessonCount: 20, name: "HSK 4", sub: "20 บท (4上/4下) · 1,200 คำ", cefr: "B2", books: ["HSK 4上", "HSK 4下"], desc: "ระดับกลาง · ความคิดเห็น สังคม วัฒนธรรม แยกคำคล้าย และอ่านบทความสั้น" },
  { level: 5, lessonCount: 36, name: "HSK 5", sub: "36 บท (5上/5下) · 2,500 คำ", cefr: "C1", books: ["HSK 5上", "HSK 5下"], desc: "ระดับกลาง-สูง · บทอ่านเชิงลึก บทสนทนา สำนวนจีน 4 พยางค์ และภาษาเขียน" },
  { level: 6, lessonCount: 40, name: "HSK 6", sub: "40 บท (6上/6下) · 5,000 คำ", cefr: "C2", books: ["HSK 6上", "HSK 6下"], desc: "ระดับสูง · บทความวรรณกรรม/สังคม บทสนทนาเจาะลึก และจับผิดประโยค (病句辨析)" }
];

export const TOTAL_LESSONS = LEVELS.reduce((sum, lv) => sum + lv.lessonCount, 0);
export const STORAGE_KEY = "hsk_studio_progress_v1";
export const THEME_KEY = "hsk_studio_theme";

export const RADICAL_CATS = [
  { id: "all", label: "All 72", icon: "✨" },
  { id: "people", label: "People & Body", icon: "👤" },
  { id: "nature", label: "Nature & Elements", icon: "🌊" },
  { id: "action", label: "Actions & Speech", icon: "✋" },
  { id: "home", label: "Home & Objects", icon: "🏠" },
  { id: "life", label: "Plants & Animals", icon: "🌿" },
  { id: "mind", label: "Mind & Society", icon: "❤️" }
];

export const NB_DEFAULT_TAGS = [
  "ชีวิตประจำวัน",
  "HSK 1–6",
  "600 อักษรหลัก",
  "รากศัพท์·形声",
  "TikTok / ซีรีส์",
  "ทำงาน / ธุรกิจ",
  "การเดินทาง",
  "แกรมมาร์ / สำนวน",
  "อื่นๆ"
];

export const NB_SAMPLE_NOTES = [
  {
    zh: "加油",
    pinyin: "jiāyóu",
    meaning: "สู้ๆ / เติมพลัง (keep going!)",
    tag: "ชีวิตประจำวัน",
    example: "明天考试，加油！",
    note: "加 (เพิ่ม) + 油 (น้ำมัน: 氵น้ำ + 由) → เติมน้ำมัน = สู้ๆ!"
  },
  {
    zh: "请问",
    pinyin: "qǐngwèn",
    meaning: "ขอถามหน่อย / ขอโทษนะครับ (excuse me)",
    tag: "รากศัพท์·形声",
    example: "请问，地铁站在哪儿？",
    note: "请 = 讠(คำพูด) + 青(qīng) · 问 = 门(ประตู) + 口(ปาก)"
  },
  {
    zh: "没问题",
    pinyin: "méi wèntí",
    meaning: "ไม่มีปัญหา / ได้เลย (no problem)",
    tag: "ชีวิตประจำวัน",
    example: "好的，没问题，交给我吧！",
    note: "没 (ไม่มี) + 问题 (ปัญหา/คำถาม) — ใช้ตอบรับได้ทุกสถานการณ์"
  }
];

export const DOUYIN_DEMO_CLIPS = [
  {
    id: "demo-douyin-1",
    zh: "家人们谁懂啊，这家面馆真的太香了！",
    pinyin: "jiā rén men shéi dǒng a, zhè jiā miàn guǎn zhēn de tài xiāng le!",
    en: "Guys, you won't believe how insanely good this noodle shop smells!",
    note: "สำนวนฮิตใน Douyin: 家人们谁懂啊 (ทุกคนใครเข้าใจบ้าง!)",
    source: "Douyin · OCR",
    kind: "sentence",
    keywords: [
      { zh: "家人们", pinyin: "jiā rén men", en: "everyone / fam (slang)" },
      { zh: "面馆", pinyin: "miàn guǎn", en: "noodle shop" }
    ]
  },
  {
    id: "demo-douyin-2",
    zh: "我今天专门坐地铁过来打卡的。",
    pinyin: "wǒ jīn tiān zhuān mén zuò dì tiě guò lái dǎ kǎ de.",
    en: "I took the subway all the way here today just to check it out.",
    source: "Douyin · เสียง",
    kind: "sentence",
    keywords: [
      { zh: "专门", pinyin: "zhuān mén", en: "specially / specifically" },
      { zh: "打卡", pinyin: "dǎ kǎ", en: "check in at a trendy spot" }
    ]
  },
  {
    id: "demo-douyin-3",
    zh: "性价比",
    pinyin: "xìng jià bǐ",
    en: "value for money / cost-performance ratio",
    note: "จากประโยค: 一口下去直接破防，性价比拉满！",
    source: "Douyin · คำศัพท์",
    kind: "word",
    keywords: []
  }
];
