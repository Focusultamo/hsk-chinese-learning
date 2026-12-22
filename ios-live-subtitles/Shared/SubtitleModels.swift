import Foundation

enum SubtitleSource: String, Codable, CaseIterable {
    case ocr
    case audio
    case hybrid
    case manual

    var badgeTitle: String {
        switch self {
        case .ocr: return "OCR"
        case .audio: return "เสียง"
        case .hybrid: return "OCR+เสียง"
        case .manual: return "เพิ่มเอง"
        }
    }
}

struct VocabKeyword: Identifiable, Codable, Hashable {
    var id: String { zh }
    let zh: String
    let pinyin: String
    let en: String
}

/// A live subtitle item displayed in both the floating PiP bar and the Split-View live transcript.
struct SubtitleEntry: Identifiable, Codable, Hashable {
    let id: UUID
    let chinese: String
    let pinyin: String
    var english: String
    let source: SubtitleSource
    let timestamp: Date
    var isFinal: Bool
    var keywords: [VocabKeyword]

    init(
        id: UUID = UUID(),
        chinese: String,
        pinyin: String,
        english: String = "",
        source: SubtitleSource,
        timestamp: Date = Date(),
        isFinal: Bool = false,
        keywords: [VocabKeyword] = []
    ) {
        self.id = id
        self.chinese = chinese
        self.pinyin = pinyin
        self.english = english
        self.source = source
        self.timestamp = timestamp
        self.isFinal = isFinal
        self.keywords = keywords
    }
}

enum SavedItemKind: String, Codable, CaseIterable {
    case sentence
    case word
}

/// Persistent saved sentence or vocabulary item.
/// Schema intentionally matches `HSK 1-6 Standard Course Studio` web app (`app.js`) for lossless sync.
struct SavedStudyItem: Identifiable, Codable, Hashable {
    let id: String
    var zh: String
    var pinyin: String
    var en: String
    var note: String
    var source: String
    var kind: SavedItemKind
    var keywords: [VocabKeyword]
    var createdAt: TimeInterval
    var mastered: Bool

    init(
        id: String = UUID().uuidString,
        zh: String,
        pinyin: String,
        en: String,
        note: String = "",
        source: String = "Douyin",
        kind: SavedItemKind = .sentence,
        keywords: [VocabKeyword] = [],
        createdAt: TimeInterval = Date().timeIntervalSince1970 * 1000,
        mastered: Bool = false
    ) {
        self.id = id
        self.zh = zh
        self.pinyin = pinyin
        self.en = en
        self.note = note
        self.source = source
        self.kind = kind
        self.keywords = keywords
        self.createdAt = createdAt
        self.mastered = mastered
    }
}

/// JSON container for sharing saved items via Files/AirDrop or URL hash import into HSK Studio.
struct HSKStudioExportPayload: Codable {
    let version: Int
    let exportedAt: String
    let app: String
    let items: [SavedStudyItem]

    init(items: [SavedStudyItem]) {
        self.version = 1
        self.exportedAt = ISO8601DateFormatter().string(from: Date())
        self.app = "HSKLiveSub-iPadOS"
        self.items = items
    }

    /// Generates a direct Safari URL (`https://focusultamo.github.io/hsk-chinese-learning/#import=...`)
    /// so saved Douyin sentences/words sync into HSK Studio with a single tap.
    func makeWebImportURL(baseURLString: String = AppGroupConfig.hskStudioBaseURL) -> URL? {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.withoutEscapingSlashes]
        guard let data = try? encoder.encode(self) else { return nil }
        let base64url = data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        return URL(string: "\(baseURLString)#import=\(base64url)")
    }
}
