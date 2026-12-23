# HSK 1–6 Standard Course Studio · Core 600 · Radicals & Phonetic Swap Lab

เว็บไซต์เรียนภาษาจีนมาตรฐานครบทุกระดับ **HSK 1–6 (146 บทเรียน)** อิงโครงสร้างหนังสือเรียน **HSK Standard Course (HSK标准教程)** พร้อมหมวด **600 Core Chinese Characters (~80% Conversation)** และหมวด **Semantic Radicals (`部首`) + Phonetic Swap Lab (`形声字`) + Pinyin IME Picker**

🔗 **เปิดใช้งานบนเบราว์เซอร์ / Safari ได้ทันที:** https://focusultamo.github.io/hsk-chinese-learning/

## จุดเด่นของเว็บแอป
- **หลักสูตร HSK 1–6 ครบ 146 บท (9 เล่ม)**: HSK 1 (15 บท), HSK 2 (15 บท), HSK 3 (20 บท), HSK 4上/4下 (20 บท), HSK 5上/5下 (36 บท), HSK 6上/6下 (40 บท)
- **แบ่งทุกบทเป็น 4 หัวข้อหลัก + แบบฝึกหัด**: ① เนื้อหา (`课文`) · ② บทสนทนา (`对话` 216 บท) · ③ แกรมมาร์ (`语法` 292 โครงสร้าง) · ④ คำศัพท์ (`生词` 1,015 คำ + บัตรคำ + คัดอักษร `田字格`) · ⑤ แบบฝึกหัดท้ายบท (584 ข้อ)
- **Top 600 Spoken Chinese Characters (80% Conversation)**: แบ่ง 12 Milestone Sets (ชุดละ 50 ตัว) พร้อม Live Conversation Coverage Meter, บัตรคำ, ควิซ 3 โหมด และกระดานคัดอักษร `田字格`
- **Semantic Radicals (`部首`), Phonetic Swap Lab (`形声字`) & Pinyin IME Picker**:
  - **72 Semantic Radicals (`部首`)** แบ่ง 6 หมวด พร้อม Spotlight, Memory Clues และคำตัวอย่างพร้อมเสียงอ่าน
  - **30 Phonetic Families (`形声字` Swap Lab)** เริ่มจากตระกูล `青 (qīng)` → `请/清/晴/情/睛/精/蜻` ปลดล็อก 142 ตัวอักษรด้วยสมการ `[Semantic Radical] + [Phonetic Base] = Compound`
  - **Component-Pair Quiz & Simulated Pinyin IME Picker** (30 ประโยคจริง) ฝึกเลือกตัวอักษรจากแถบพินอิน `[1 请] [2 清] [3 晴] [4 情]` โดยใช้รากศัพท์บอกความหมาย
- **สมุดจดคำศัพท์ส่วนตัว (`我的生词本` · My Vocab Notebook)**: จดคำศัพท์ที่เรียนมาเอง พร้อมปุ่มดึงพินอิน/คำแปลอัตโนมัติ แปลงพินอินตัวเลขเป็นวรรณยุกต์ (`ni3 hao3` → `nǐ hǎo`) จัดหมวดด้วยแท็ก กด `📓` จดจากบทเรียนได้ในคลิกเดียว ทบทวนเป็นบัตรคำ & ข้อสอบจากคำที่จดเอง และสำรอง/นำเข้าไฟล์ JSON / CSV ได้
- **รองรับ Safari / iOS / iPadOS / Desktop**: เปิด-ปิดพินอิน สีแยกวรรณยุกต์ คำแปลไทย เสียงอ่านภาษาจีน (Web Speech API) โหมดกลางวัน/กลางคืน และบันทึกความก้าวหน้าในเบราว์เซอร์อัตโนมัติ
- **ซับจากคลิป (Douyin) & แอปเสริม iPadOS ([`ios-live-subtitles/`](ios-live-subtitles/README.md))**: แอป Native iPadOS (`HSKLiveSub`) ใช้ ReplayKit + On-Device Speech/Vision OCR + Hybrid Translation API แสดงซับ 3 บรรทัด (จีน + พินอินแยกสีวรรณยุกต์ + อังกฤษ) แบบ Picture-in-Picture ลอยทับ Douyin หรือ Split View และซิงก์ประโยค/คำศัพท์ที่บันทึกเข้ามาทบทวนในแท็บ **ซับจากคลิป (Douyin)** พร้อมจับคู่คำศัพท์ HSK 1–6 อัตโนมัติ

## โครงสร้างโปรเจกต์ (Modular & Lazy-Loaded)
- `index.html` — หน้าหลักแบบ ES Module (`<script type="module" src="js/main.js">`) ไม่บล็อกการเรนเดอร์ด้วยสคริปต์ข้อมูลขนาดใหญ่
- `css/` — แยกสไตล์เป็น 4 ไฟล์ (`base.css`, `layout.css`, `study.css`, `features.css`)
- `js/` — โมดูลแกนกลาง (`config.js`, `state.js`, `utils.js`, `speech.js`, `data-loader.js`, `tianzige.js`, `main.js`), คอมโพเนนต์ใช้ร่วมกัน (`components/flashcards.js`, `exercises.js`, `popover.js`), และมุมมองแต่ละโหมด (`views/textbook.js`, `vocab-bank.js`, `exam.js`, `core600.js`, `radicals.js`, `notebook.js`, `saved-clips.js`)
- `data/` — ข้อมูล JSON แบบ Pre-normalized แยกโหลดตามต้องการ (`lessons/hsk1.json`–`hsk6.json`, `vocab-index.json`, `core600.json`, `components.json`) ทำให้เปิดหน้าแรกโหลดข้อมูลเริ่มต้นเพียง ~33 KB (gzip)
