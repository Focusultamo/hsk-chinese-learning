# HSKLiveSub — แอปซับสดภาษาจีน + พินอิน + อังกฤษสำหรับ iPadOS (Douyin / YouTube / Bilibili)

แอป Native สำหรับ **iPadOS 17+** ที่ช่วยฝึกภาษาจีนขณะดู **Douyin** (หรือ YouTube / Bilibili / Xiaohongshu) จบใน iPad เครื่องเดียว โดยใช้สถาปัตยกรรมแบบ **ไฮบริด (Hybrid)** และ **ไม่ต้องมีเครื่อง Mac** (Build `.ipa` อัตโนมัติฟรีบน GitHub Actions แล้วติดตั้งจาก Windows ผ่าน Sideloadly / AltStore ได้เลย!):

- **ถอดเสียงและอ่านซับแบบออฟไลน์ฟรีในเครื่อง iPad:**
  - `ReplayKit Broadcast Upload Extension` ดึง **เสียงภายในแอป Douyin (App Audio)** และ **ภาพแถบซับด้านล่าง** ส่งต่อให้แอปหลักผ่าน Local Loopback TCP (`127.0.0.1:48921`) — กิน RAM ต่ำกว่า 20 MB และ**ทำงานได้แม้ติดตั้งด้วย Apple ID ฟรีที่ไม่มี App Groups**
  - `SFSpeechRecognizer (zh-CN)` ถอดเสียงพูดภาษาจีนในเครื่อง (พร้อมสลับเซสชันอัตโนมัติทุก 50 วินาที ฟังต่อเนื่องได้ยาว)
  - `Apple Vision OCR (zh-Hans / zh-Hant)` อ่านซับจีนที่ฝังมากับคลิป Douyin พร้อมกรองปุ่ม UI ของ Douyin ออก (แม่นยำมากแม้คลิปจะมีเพลงพื้นหลังดัง)
  - `CFStringTransform` แปลงเป็น **พินอินแยกสีตามวรรณยุกต์ 1–4** ทันทีแบบออฟไลน์
- **ส่งเฉพาะข้อความไปแปลอังกฤษผ่าน API (ประหยัดและเร็ว):**
  - รองรับ **Gemini API** (`gemini-2.5-flash-lite` แนะนำ), **OpenAI / DeepSeek / Ollama**, หรือโหมดออฟไลน์ (จีน + พินอิน)
  - มี **LRU Cache 250 ประโยค** ในเครื่อง เวลาคลิป Douyin วนลูปจะแปลทันทีใน 0 ms และไม่เสียค่า API ซ้ำ
- **แสดงซับ 3 บรรทัดได้ 2 แบบ:**
  1. **แถบซับลอย Picture-in-Picture (PiP):** ลอยทับด้านล่างจอ Douyin โดยไม่ตัดเสียง Douyin (ตั้งค่า `.mixWithOthers`)
  2. **Split View / Stage Manager:** เปิดแอปคู่กับ Douyin กดจิ้มคำศัพท์จีนทีละคำ (ตัดคำอัตโนมัติด้วย `NLTokenizer`) เพื่อดูความหมายและบันทึกเข้าคลังได้ทันที
- **เชื่อมต่อกับเว็บ [HSK 1–6 Standard Course Studio](https://focusultamo.github.io/hsk-chinese-learning/):**
  - กดปุ่ม **เปิดใน HSK Studio** ในแท็บ `คลังที่บันทึก` เพื่อซิงก์ประโยคและคำศัพท์จาก Douyin ไปทบทวนต่อบนเว็บได้ในคลิกเดียว หรือแชร์ไฟล์ `.json` เพื่อนำเข้า

---

## วิธีติดตั้งลง iPad จากคอมพิวเตอร์ Windows (ไม่ต้องมี Mac!)

ระบบ GitHub Actions (`.github/workflows/build-ipad-ipa.yml`) จะใช้เครื่อง **Cloud macOS ฟรีของ GitHub** Compile โค้ดเป็นไฟล์ **`HSKLiveSub-iPadOS.ipa`** ให้อัตโนมัติทุกครั้งที่มีการอัปเดต:

### ขั้นตอนที่ 1: ดาวน์โหลดไฟล์ `.ipa` ลง Windows
- ดาวน์โหลดตรงได้จากหน้า **GitHub Releases**:
  👉 `https://github.com/Focusultamo/hsk-chinese-learning/releases/tag/ipad-latest` (ไฟล์ **`HSKLiveSub-iPadOS.ipa`**)
- *(หรือกดสั่ง Build ใหม่เองได้ทุกเมื่อที่แท็บ **Actions** → **Build iPadOS IPA (No Mac Needed)** → **Run workflow**)*

### ขั้นตอนที่ 2: เตรียมโปรแกรมบน Windows (ฟรี)
1. ติดตั้ง **iTunes** (เวอร์ชันเว็บจาก Apple ไม่ใช่ Microsoft Store) และ **iCloud for Windows** เพื่อให้ Windows รู้จักสาย USB ของ iPad
2. ดาวน์โหลดและติดตั้ง **Sideloadly** (ฟรีสำหรับ Windows): https://sideloadly.io/
   *(หรือใช้ **AltStore / SideStore** บน Windows ก็ได้เช่นกัน)*

### ขั้นตอนที่ 3: ลงแอปเข้า iPad ผ่าน Sideloadly
1. เสียบสาย USB ระหว่าง Windows กับ iPad แล้วกด **Trust** บนหน้าจอ iPad
2. เปิด **Sideloadly** บน Windows:
   - ลากไฟล์ **`HSKLiveSub-iPadOS.ipa`** วางลงในช่อง IPA
   - ใส่ **Apple ID** (ใช้บัญชีฟรีธรรมดาได้เลย)
   - กด **Start** แล้วใส่รหัสผ่าน / 2FA ตามปกติ รอจนขึ้น `Done.`
3. บน iPad (ทำเฉพาะครั้งแรก):
   - ไปที่ `Settings > General > VPN & Device Management` → แตะ Apple ID ของคุณ → กด **Trust**
   - เปิด **Developer Mode** ที่ `Settings > Privacy & Security > Developer Mode` (iPadOS 16+) แล้วรีสตาร์ท 1 ครั้ง

> **ข้อควรทราบสำหรับ Apple ID ฟรี:** แอปที่ลงด้วย Apple ID ฟรีจะมีอายุ 7 วัน (Sideloadly สามารถตั้งค่า Wi-Fi Auto-Refresh ให้ต่ออายุอัตโนมัติเมื่อเปิดคอม Windows ในวง Wi-Fi เดียวกัน หรือถ้าใช้ AltStore/SideStore ก็ต่ออายุผ่าน Wi-Fi ได้เช่นกัน)

---

## โครงสร้างโปรเจกต์

```text
ios-live-subtitles/
├── HSKLiveSub.xcodeproj        # เปิดใน Xcode หรือ Build ผ่าน GitHub Actions
├── project.yml                 # สเปกสำหรับ XcodeGen
├── Shared/                     # โค้ดที่ใช้ร่วมกันทั้งแอปหลักและ Broadcast Extension
│   ├── AppGroupConfig.swift
│   ├── IPCProtocol.swift
│   ├── SubtitleModels.swift
│   └── PinyinConverter.swift
├── HSKLiveSub/                 # Target 1: แอปหลัก iPadOS (SwiftUI + ASR + OCR + PiP)
│   ├── App/HSKLiveSubApp.swift
│   ├── Engine/                 # IPCServer, OnDeviceSpeechRecognizer, ScreenOCREngine, HybridTranslationService
│   ├── PiP/PiPSubtitleManager.swift
│   └── UI/                     # LiveSubtitleView, SavedNotebookView, SettingsView
└── HSKLiveSubBroadcast/        # Target 2: ReplayKit Broadcast Upload Extension (< 20 MB RAM)
    ├── SampleHandler.swift
    ├── AudioResampler.swift
    └── IPCClient.swift
```

---

## วิธีใช้งานกับแอป Douyin บน iPad

1. เปิดแอป **HSK Live Sub** → ไปที่แท็บ **ตั้งค่า**:
   - เลือก **Gemini API** (แนะนำรุ่น `gemini-2.5-flash-lite`) แล้ววาง API Key (เก็บเข้ารหัสใน iOS Keychain) — หรือเลือกโหมด **ออฟไลน์** ถ้ายังไม่อยากใส่คีย์
   - เลือกพรีเซ็ตขอบเขต OCR เป็น **Douyin แนวตั้ง (56%–88%)**
2. กลับมาที่แท็บ **ซับสด** → กดอนุญาต **Speech Recognition**
   - *(ทิป: เปิด `Settings > General > Keyboard > Enable Dictation` และเพิ่มคีย์บอร์ด `Chinese (Simplified)` บน iPad เพื่อให้ Apple ดาวน์โหลดโมเดลถอดเสียงภาษาจีนออฟไลน์ลงเครื่อง)*
3. กดปุ่มสีแดง **▶ เริ่มฟังเสียง/หน้าจอ Douyin** → แตะ **Start Broadcast**
4. เลือกวิธีดูซับที่ถนัด:
   - **แบบลอยทับจอ (PiP):** กดปุ่ม **เปิดแถบซับลอย (PiP)** แล้วสลับไปเปิด **Douyin** เต็มจอ ลากแถบซับไปวางด้านล่างจอได้เลย
   - **แบบ Split View / Stage Manager:** เปิด Douyin คู่กับ HSK Live Sub เพื่อกดแตะคำศัพท์จีนทีละคำและเซฟเข้าคลังระหว่างดูคลิป
5. ในแท็บ **คลังที่บันทึก**:
   - ทบทวนด้วย **บัตรคำ (Flashcards)** ในแอปได้ทันที
   - หรือแตะไอคอน **Safari (เปิดใน HSK Studio)** เพื่อนำเข้าประโยค/คำศัพท์ที่บันทึกไปทบทวนต่อในเว็บ [HSK 1–6 Standard Course Studio](https://focusultamo.github.io/hsk-chinese-learning/) พร้อมจับคู่คำศัพท์ HSK 1–6 อัตโนมัติครับ

---

## กรณี Build ด้วย Xcode บน Mac (ทางเลือก)
หากมีเครื่อง Mac สามารถดับเบิลคลิก `HSKLiveSub.xcodeproj`, ตั้งค่า Team & Bundle ID ทั้ง 2 Targets (`HSKLiveSub` และ `HSKLiveSubBroadcast`), และกด Run (`⌘R`) ลง iPad ได้ทันทีครับ
