import Foundation
import NaturalLanguage
import Security
import Speech

/// Persistent settings (UserDefaults + Keychain for API key) and saved Douyin study notebook.
@MainActor
final class AppSettingsStore: ObservableObject {
    @Published var provider: TranslationProvider {
        didSet { saveDefaults() }
    }
    @Published var model: String {
        didSet { saveDefaults() }
    }
    @Published var customBaseURL: String {
        didSet { saveDefaults() }
    }
    @Published var apiKey: String {
        didSet { KeychainStorage.save(key: Self.apiKeyKeychainID, value: apiKey) }
    }
    @Published var extractKeywords: Bool {
        didSet { saveDefaults() }
    }
    @Published var showPinyin: Bool {
        didSet { saveDefaults() }
    }
    @Published var showEnglish: Bool {
        didSet { saveDefaults() }
    }
    @Published var toneColors: Bool {
        didSet { saveDefaults() }
    }
    @Published var captureSettings: CaptureSettings {
        didSet {
            captureSettings.saveToAppGroup()
            if let data = try? JSONEncoder().encode(captureSettings) {
                defaults.set(data, forKey: "hsk_capture_settings")
            }
            onCaptureSettingsChanged?(captureSettings)
        }
    }

    var onCaptureSettingsChanged: ((CaptureSettings) -> Void)?

    private static let apiKeyKeychainID = "com.focusultamo.hsklivesub.translationApiKey"
    private let defaults = UserDefaults.standard

    init() {
        let rawProvider = UserDefaults.standard.string(forKey: "hsk_provider") ?? TranslationProvider.gemini.rawValue
        self.provider = TranslationProvider(rawValue: rawProvider) ?? .gemini
        self.model = UserDefaults.standard.string(forKey: "hsk_model") ?? "gemini-2.5-flash-lite"
        self.customBaseURL = UserDefaults.standard.string(forKey: "hsk_base_url") ?? "https://api.openai.com/v1"
        self.apiKey = KeychainStorage.load(key: Self.apiKeyKeychainID) ?? ""
        self.extractKeywords = UserDefaults.standard.object(forKey: "hsk_extract_keywords") as? Bool ?? true
        self.showPinyin = UserDefaults.standard.object(forKey: "hsk_show_pinyin") as? Bool ?? true
        self.showEnglish = UserDefaults.standard.object(forKey: "hsk_show_english") as? Bool ?? true
        self.toneColors = UserDefaults.standard.object(forKey: "hsk_tone_colors") as? Bool ?? true
        if let localData = UserDefaults.standard.data(forKey: "hsk_capture_settings"),
           let decoded = try? JSONDecoder().decode(CaptureSettings.self, from: localData) {
            self.captureSettings = decoded
        } else {
            self.captureSettings = CaptureSettings.loadFromAppGroup()
        }
    }

    var translationConfig: TranslationConfig {
        TranslationConfig(
            provider: provider,
            apiKey: apiKey,
            model: model,
            customBaseURL: customBaseURL,
            extractKeywords: extractKeywords
        )
    }

    func applyProviderPreset(_ newProvider: TranslationProvider) {
        provider = newProvider
        switch newProvider {
        case .gemini:
            if model.isEmpty || !model.lowercased().contains("gemini") {
                model = "gemini-2.5-flash-lite"
            }
        case .openAICompatible:
            if model.isEmpty || model.lowercased().contains("gemini") {
                model = "gpt-4o-mini"
            }
        case .pinyinOnly:
            break
        }
    }

    private func saveDefaults() {
        defaults.set(provider.rawValue, forKey: "hsk_provider")
        defaults.set(model, forKey: "hsk_model")
        defaults.set(customBaseURL, forKey: "hsk_base_url")
        defaults.set(extractKeywords, forKey: "hsk_extract_keywords")
        defaults.set(showPinyin, forKey: "hsk_show_pinyin")
        defaults.set(showEnglish, forKey: "hsk_show_english")
        defaults.set(toneColors, forKey: "hsk_tone_colors")
    }
}

/// Minimal iOS Keychain helper so API keys are stored encrypted instead of plain UserDefaults.
enum KeychainStorage {
    static func save(key: String, value: String) {
        guard let data = value.data(using: .utf8) else { return }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: key
        ]
        SecItemDelete(query as CFDictionary)
        guard !value.isEmpty else { return }
        var insert = query
        insert[kSecValueData as String] = data
        insert[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(insert as CFDictionary, nil)
    }

    static func load(key: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        guard status == errSecSuccess, let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
}

/// Stores saved Chinese sentences and vocabulary words from Douyin for review & export to HSK Studio.
@MainActor
final class SavedStudyStore: ObservableObject {
    @Published private(set) var items: [SavedStudyItem] = []

    private let fileURL: URL

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
        self.fileURL = docs.appendingPathComponent("hsk_saved_study_items.json")
        load()
    }

    func saveSubtitle(_ entry: SubtitleEntry, note: String = "") {
        let cleanZh = entry.chinese.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanZh.isEmpty else { return }

        // Avoid exact duplicate Chinese entries; update English/keywords if improved.
        if let idx = items.firstIndex(where: { $0.zh == cleanZh }) {
            if !entry.english.isEmpty { items[idx].en = entry.english }
            if !entry.keywords.isEmpty { items[idx].keywords = entry.keywords }
            if !note.isEmpty { items[idx].note = note }
            persist()
            return
        }

        let item = SavedStudyItem(
            zh: cleanZh,
            pinyin: entry.pinyin.isEmpty ? PinyinConverter.toPinyin(cleanZh) : entry.pinyin,
            en: entry.english,
            note: note,
            source: "Douyin · \(entry.source.badgeTitle)",
            kind: cleanZh.count <= 4 ? .word : .sentence,
            keywords: entry.keywords
        )
        items.insert(item, at: 0)
        persist()
    }

    func saveWord(zh: String, pinyin: String? = nil, english: String = "", contextSentence: String = "") {
        let cleanZh = zh.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanZh.isEmpty else { return }
        if items.contains(where: { $0.zh == cleanZh }) { return }

        let item = SavedStudyItem(
            zh: cleanZh,
            pinyin: (pinyin?.isEmpty == false ? pinyin! : PinyinConverter.toPinyin(cleanZh)),
            en: english,
            note: contextSentence.isEmpty ? "" : "จากประโยค: \(contextSentence)",
            source: "Douyin · คำศัพท์",
            kind: .word
        )
        items.insert(item, at: 0)
        persist()
    }

    func saveManualItem(_ item: SavedStudyItem) {
        let cleanZh = item.zh.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanZh.isEmpty else { return }
        if let idx = items.firstIndex(where: { $0.zh == cleanZh }) {
            items[idx] = item
        } else {
            items.insert(item, at: 0)
        }
        persist()
    }

    func isSaved(_ zh: String) -> Bool {
        let clean = zh.trimmingCharacters(in: .whitespacesAndNewlines)
        return items.contains { $0.zh == clean }
    }

    func toggleMastered(id: String) {
        guard let idx = items.firstIndex(where: { $0.id == id }) else { return }
        items[idx].mastered.toggle()
        persist()
    }

    func updateItem(_ updated: SavedStudyItem) {
        guard let idx = items.firstIndex(where: { $0.id == updated.id }) else { return }
        items[idx] = updated
        persist()
    }

    func delete(id: String) {
        items.removeAll { $0.id == id }
        persist()
    }

    func exportPayload(onlyRecentCount: Int? = nil) -> HSKStudioExportPayload {
        let subset = onlyRecentCount.map { Array(items.prefix($0)) } ?? items
        return HSKStudioExportPayload(items: subset)
    }

    func exportJSONData() -> Data? {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        return try? encoder.encode(exportPayload())
    }

    private func load() {
        guard let data = try? Data(contentsOf: fileURL),
              let decoded = try? JSONDecoder().decode([SavedStudyItem].self, from: data) else {
            return
        }
        self.items = decoded
    }

    private func persist() {
        guard let data = try? JSONEncoder().encode(items) else { return }
        try? data.write(to: fileURL, options: .atomic)
    }
}

/// Central coordinator joining ReplayKit IPC, on-device Speech ASR, Vision OCR,
/// offline Pinyin, debounced Hybrid Translation API, and Chinese word segmentation.
@MainActor
final class SubtitlePipelineCoordinator: ObservableObject {
    @Published var isBroadcastConnected = false
    @Published var speechAuthStatus: SFSpeechRecognizerAuthorizationStatus = SFSpeechRecognizer.authorizationStatus()
    @Published var supportsOnDeviceASR = false
    @Published var statusBanner: String = "พร้อมรับฟัง · กดเริ่ม Broadcast แล้วเปิด Douyin"
    @Published var lastError: String?

    @Published var activeSubtitle: SubtitleEntry?
    @Published var transcriptHistory: [SubtitleEntry] = []
    @Published var isTranslating = false
    @Published var audioPacketsReceived: Int = 0
    @Published var ocrFramesReceived: Int = 0

    let settings: AppSettingsStore
    let studyStore: SavedStudyStore
    var onActiveSubtitleRendered: ((SubtitleEntry?) -> Void)?

    private let ipcServer = IPCServer()
    private let speechRecognizer = OnDeviceSpeechRecognizer(localeIdentifier: "zh-CN")
    private let ocrEngine = ScreenOCREngine()
    private let translationService = HybridTranslationService()

    private var lastOCRText: String = ""
    private var lastOCRTime: Date = .distantPast
    private var lastTranslatedChinese: String = ""
    private var debounceTask: Task<Void, Never>?
    private var demoTask: Task<Void, Never>?
    @Published var isDemoRunning = false

    init(settings: AppSettingsStore, studyStore: SavedStudyStore) {
        self.settings = settings
        self.studyStore = studyStore
        self.supportsOnDeviceASR = speechRecognizer.supportsOnDevice
        wirePipeline()
        ipcServer.pushSettings(settings.captureSettings)
        settings.onCaptureSettingsChanged = { [weak ipcServer] updated in
            ipcServer?.pushSettings(updated)
        }
        ipcServer.start()
        settings.captureSettings.saveToAppGroup()
    }

    func requestSpeechPermission() async {
        let status = await OnDeviceSpeechRecognizer.requestAuthorization()
        self.speechAuthStatus = status
        if status == .authorized {
            self.lastError = nil
            if isBroadcastConnected && settings.captureSettings.enableAudioASR {
                speechRecognizer.start()
            }
        } else {
            self.lastError = "กรุณาอนุญาต Speech Recognition ใน Settings > HSKLiveSub เพื่อถอดเสียงภาษาจีน"
        }
    }

    func clearHistory() {
        transcriptHistory.removeAll()
        activeSubtitle = nil
        onActiveSubtitleRendered?(nil)
    }

    /// Segments a Chinese subtitle line into clickable words using Apple's on-device `NLTokenizer`.
    func segmentChineseWords(_ text: String) -> [String] {
        let tokenizer = NLTokenizer(unit: .word)
        tokenizer.string = text
        tokenizer.setLanguage(.simplifiedChinese)
        var words: [String] = []
        tokenizer.enumerateTokens(in: text.startIndex..<text.endIndex) { range, _ in
            let token = String(text[range]).trimmingCharacters(in: .whitespacesAndNewlines)
            if PinyinConverter.containsChinese(token) {
                words.append(token)
            }
            return true
        }
        return words
    }

    /// Translates an individual tapped Chinese word on demand before saving.
    func translateSingleWord(_ word: String) async -> String {
        do {
            let res = try await translationService.translate(chinese: word, config: settings.translationConfig)
            return res.english
        } catch {
            return ""
        }
    }

    /// Built-in Douyin subtitle simulator so users can preview PiP floating subtitles,
    /// tone-colored Pinyin, translation API, and saving without starting a broadcast first.
    func toggleDemoPlayback() {
        if isDemoRunning {
            demoTask?.cancel()
            demoTask = nil
            isDemoRunning = false
            statusBanner = isBroadcastConnected ? "กำลังฟังจากหน้าจอ iPad" : "หยุดโหมดจำลองแล้ว"
            return
        }

        isDemoRunning = true
        statusBanner = "กำลังเล่นซับจำลอง Douyin (ลองเปิด PiP ดูได้เลย)"

        let sampleLines: [(zh: String, fallbackEn: String, source: SubtitleSource)] = [
            ("家人们谁懂啊，这家面馆真的太香了！", "Guys, you won't believe how insanely good this noodle shop smells!", .ocr),
            ("我今天专门坐地铁过来打卡的。", "I took the subway all the way here today just to check it out.", .audio),
            ("老板说这个汤底每天熬八个小时。", "The owner says this broth is simmered for eight hours every day.", .ocr),
            ("一口下去直接破防，性价比拉满！", "One bite and I'm completely blown away—unbeatable value!", .hybrid),
            ("你们来上海旅游一定要试一试。", "If you ever visit Shanghai, you definitely have to try it.", .audio)
        ]

        demoTask = Task { [weak self] in
            guard let self else { return }
            var index = 0
            while !Task.isCancelled {
                let sample = sampleLines[index % sampleLines.count]
                let pinyin = PinyinConverter.toPinyin(sample.zh)
                let entry = SubtitleEntry(
                    chinese: sample.zh,
                    pinyin: pinyin,
                    english: self.settings.apiKey.isEmpty ? sample.fallbackEn : "กำลังแปล...",
                    source: sample.source,
                    isFinal: true
                )
                self.presentSubtitle(entry, commitToHistory: true)

                if self.settings.provider != .pinyinOnly && !self.settings.apiKey.isEmpty {
                    await self.translateAndAttach(entryID: entry.id, chinese: sample.zh)
                }

                index += 1
                try? await Task.sleep(nanoseconds: 4_200_000_000)
            }
        }
    }

    // MARK: - Pipeline Wiring

    private func wirePipeline() {
        ipcServer.onConnectionStateChanged = { [weak self] connected in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isBroadcastConnected = connected
                if connected {
                    self.statusBanner = "เชื่อมต่อหน้าจอแล้ว · เปิด Douyin ได้เลย"
                    self.lastError = nil
                    if self.settings.captureSettings.enableAudioASR && self.speechAuthStatus == .authorized {
                        self.speechRecognizer.start()
                    }
                } else {
                    self.speechRecognizer.stop()
                    if !self.isDemoRunning {
                        self.statusBanner = "พร้อมรับฟัง · กดเริ่ม Broadcast แล้วเปิด Douyin"
                    }
                }
            }
        }

        ipcServer.onAudioPCM16k = { [weak self] pcmData in
            guard let self else { return }
            self.speechRecognizer.appendPCM16k(pcmData)
            Task { @MainActor [weak self] in
                self?.audioPacketsReceived += 1
            }
        }

        ipcServer.onVideoCroppedJPEG = { [weak self] jpegData in
            guard let self else { return }
            Task { @MainActor [weak self] in
                self?.ocrFramesReceived += 1
            }
            self.ocrEngine.recognizeSubtitle(from: jpegData) { [weak self] text in
                guard let text else { return }
                Task { @MainActor [weak self] in
                    self?.handleOCRText(text)
                }
            }
        }

        speechRecognizer.onTranscript = { [weak self] text, isFinal in
            Task { @MainActor [weak self] in
                self?.handleAudioTranscript(text, isFinal: isFinal)
            }
        }

        speechRecognizer.onError = { [weak self] message in
            Task { @MainActor [weak self] in
                self?.lastError = message
            }
        }
    }

    private func handleOCRText(_ text: String) {
        let now = Date()
        let similarity = ScreenOCREngine.similarity(text, lastOCRText)
        lastOCRTime = now

        // Skip tiny OCR flicker between consecutive frames.
        if similarity >= 0.84 && text.count <= lastOCRText.count + 1 {
            return
        }

        lastOCRText = text
        let pinyin = PinyinConverter.toPinyin(text)
        let entry = SubtitleEntry(
            chinese: text,
            pinyin: pinyin,
            english: settings.provider == .pinyinOnly ? "" : (activeSubtitle?.english ?? ""),
            source: .ocr,
            isFinal: true
        )
        presentSubtitle(entry, commitToHistory: true)
        scheduleTranslation(entryID: entry.id, chinese: text, delayMs: 320)
    }

    private func handleAudioTranscript(_ text: String, isFinal: Bool) {
        // Smart Hybrid Fusion: if clean Douyin on-screen OCR was just read within 3.5s,
        // keep OCR as the authoritative text (prevents loud BGM from garbling captions).
        let ocrRecentlyActive = settings.captureSettings.enableScreenOCR &&
            Date().timeIntervalSince(lastOCRTime) < 3.5 &&
            !lastOCRText.isEmpty

        if ocrRecentlyActive {
            return
        }

        let pinyin = PinyinConverter.toPinyin(text)
        let existingEnglish = (activeSubtitle?.source == .audio && !isFinal) ? (activeSubtitle?.english ?? "") : ""
        let entry = SubtitleEntry(
            chinese: text,
            pinyin: pinyin,
            english: existingEnglish,
            source: .audio,
            isFinal: isFinal
        )
        presentSubtitle(entry, commitToHistory: isFinal || text.count >= 6)

        // Translate immediately on final segment, or after a short stability debounce on partial speech.
        let delayMs: UInt64 = isFinal ? 80 : 520
        scheduleTranslation(entryID: entry.id, chinese: text, delayMs: delayMs)
    }

    private func presentSubtitle(_ entry: SubtitleEntry, commitToHistory: Bool) {
        activeSubtitle = entry
        onActiveSubtitleRendered?(entry)

        guard commitToHistory else { return }
        if let first = transcriptHistory.first,
           ScreenOCREngine.similarity(first.chinese, entry.chinese) >= 0.78,
           Date().timeIntervalSince(first.timestamp) < 6.0 {
            transcriptHistory[0] = entry
        } else {
            transcriptHistory.insert(entry, at: 0)
            if transcriptHistory.count > 120 {
                transcriptHistory.removeLast(transcriptHistory.count - 120)
            }
        }
    }

    private func scheduleTranslation(entryID: UUID, chinese: String, delayMs: UInt64) {
        guard settings.provider != .pinyinOnly else { return }
        if ScreenOCREngine.similarity(chinese, lastTranslatedChinese) >= 0.92 {
            return
        }

        debounceTask?.cancel()
        debounceTask = Task { [weak self] in
            if delayMs > 0 {
                try? await Task.sleep(nanoseconds: delayMs * 1_000_000)
            }
            guard !Task.isCancelled, let self else { return }
            await self.translateAndAttach(entryID: entryID, chinese: chinese)
        }
    }

    private func translateAndAttach(entryID: UUID, chinese: String) async {
        isTranslating = true
        defer { isTranslating = false }

        do {
            let result = try await translationService.translate(
                chinese: chinese,
                config: settings.translationConfig
            )
            lastTranslatedChinese = chinese
            lastError = nil

            if var current = activeSubtitle, current.id == entryID || current.chinese == chinese {
                current.english = result.english
                current.keywords = result.keywords
                activeSubtitle = current
                onActiveSubtitleRendered?(current)
            }
            if let idx = transcriptHistory.firstIndex(where: { $0.id == entryID || $0.chinese == chinese }) {
                transcriptHistory[idx].english = result.english
                transcriptHistory[idx].keywords = result.keywords
            }
        } catch {
            lastError = error.localizedDescription
        }
    }
}
