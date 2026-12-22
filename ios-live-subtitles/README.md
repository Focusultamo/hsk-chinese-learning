# HSKLiveSub — แอปซับสดภาษาจีน + พินอิน + อังกฤษสำหรับ iPadOS (Douyin / YouTube / Bilibili)

แอป Native สำหรับ **iPadOS 17+** ที่ช่วยฝึกภาษาจีนขณะดู **Douyin** (หรือ YouTube / Bilibili / Xiaohongshu) จบใน iPad เครื่องเดียว โดยใช้สถาปัตยกรรมแบบ **ไฮบริด (Hybrid)**:
- **ถอดเสียงและอ่านซับแบบออฟไลน์ฟรีในเครื่อง iPad:**
  - `ReplayKit Broadcast Upload Extension` ดึง **เสียงภายในแอป Douyin (App Audio)** และ **ภาพแถบซับด้านล่าง** ส่งต่อให้แอปหลักผ่าน Local Loopback IPC (ประหยัด RAM ต่ำกว่า 20 MB ไม่โดนระบบตัด)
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

## โครงสร้างโปรเจกต์

```text
ios-live-subtitles/
├── HSKLiveSub.xcodeproj        # เปิดใน Xcode บน Mac ได้ทันที (ไม่ต้องลง CocoaPods/SPM)
├── project.yml                 # สเปกสำหรับ XcodeGen (ทางเลือกถ้าต้องการ Gen ใหม่)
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

## ขั้นตอน Build และติดตั้งลง iPad (บนเครื่อง Mac + Xcode 15/16+)

โปรเจกต์นี้ใช้ **Apple Native Frameworks 100%** ไม่มีไลบรารีภายนอก จึงเปิดและ Build ได้ทันที:

1. **เปิดโปรเจกต์ใน Xcode:**
   ดับเบิลคลิกที่ `ios-live-subtitles/HSKLiveSub.xcodeproj`
   *(หรือถ้าใช้ XcodeGen สามารถรัน `xcodegen generate` ในโฟลเดอร์ `ios-live-subtitles` ได้เช่นกัน)*

2. **ตั้งค่า Signing & Bundle Identifier (ทำทั้ง 2 Targets):**
   - ไปที่โปรเจกต์ `HSKLiveSub` → แท็บ **Build Settings** → ช่องค้นหาพิมพ์ `HSK_APP_GROUP_ID` แล้วเปลี่ยนให้ตรงกับชื่อกลุ่มของคุณ เช่น `group.com.<ชื่อคุณ>.hsklivesub`
   - เลือก Target **`HSKLiveSub`** → แท็บ **Signing & Capabilities**:
     - เลือก **Team** เป็น Apple ID ของคุณ
     - เปลี่ยน **Bundle Identifier** เช่น `com.<ชื่อคุณ>.hsklivesub`
     - เช็กหัวข้อ **App Groups** ให้ติ๊กตรงกับค่า `HSK_APP_GROUP_ID` ด้านบน
   - เลือก Target **`HSKLiveSubBroadcast`** → แท็บ **Signing & Capabilities**:
     - เลือก **Team** เดียวกัน
     - เปลี่ยน **Bundle Identifier** ให้ต่อท้ายด้วย `.Broadcast` เสมอ เช่น `com.<ชื่อคุณ>.hsklivesub.Broadcast` *(แอปหลักจะหา Extension ด้วย `<MainBundleID>.Broadcast` อัตโนมัติ)*
     - เช็กหัวข้อ **App Groups** ให้ติ๊กกลุ่มเดียวกันเป๊ะๆ

   > **หมายเหตุสำหรับ Apple ID ฟรี (Personal Team):** หาก Apple ID แบบฟรีไม่อนุญาต App Groups ในบางกรณี การเปลี่ยนไปใช้ Apple Developer Account จะทำให้ App Groups และ TestFlight ทำงานสมบูรณ์ที่สุด

3. **เสียบสาย iPad แล้วกด Run (`⌘R`):**
   - เลือกปลายทางเป็น iPad เครื่องจริง (แนะนำเครื่องจริง เพราะ ReplayKit + Picture-in-Picture + Douyin จะทำงานเต็มรูปแบบ)
   - กด **Run** และกด Trust Developer ใน `Settings > General > VPN & Device Management` บน iPad หากเป็นครั้งแรก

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
