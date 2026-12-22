import Foundation

enum TranslationProvider: String, Codable, CaseIterable, Identifiable {
    case gemini = "gemini"
    case openAICompatible = "openai"
    case pinyinOnly = "offline"

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .gemini: return "Gemini API (แนะนำ · เร็วและประหยัด)"
        case .openAICompatible: return "OpenAI / DeepSeek / Ollama"
        case .pinyinOnly: return "ออฟไลน์ (จีน + พินอิน · ไม่ใช้ API)"
        }
    }
}

struct TranslationResult: Equatable {
    let english: String
    let pinyinOverride: String?
    let keywords: [VocabKeyword]
}

struct TranslationConfig: Equatable {
    var provider: TranslationProvider
    var apiKey: String
    var model: String
    var customBaseURL: String
    var extractKeywords: Bool
}

enum TranslationServiceError: LocalizedError {
    case missingAPIKey
    case invalidEndpoint
    case httpError(Int, String)
    case emptyResponse

    var errorDescription: String? {
        switch self {
        case .missingAPIKey:
            return "ยังไม่ได้ใส่ API Key ในหน้าตั้งค่า"
        case .invalidEndpoint:
            return "URL ของ Translation API ไม่ถูกต้อง"
        case .httpError(let code, let body):
            return "API ตอบกลับผิดพลาด (HTTP \(code)): \(body.prefix(120))"
        case .emptyResponse:
            return "ไม่ได้รับคำแปลจาก API"
        }
    }
}

/// Fast text-only hybrid translation service.
/// Only sends short recognized Chinese captions (never heavy audio/video) and caches results in an LRU cache
/// so looping Douyin videos translate in 0 ms at zero extra API cost.
actor HybridTranslationService {
    private let session: URLSession
    private var cache: [String: TranslationResult] = [:]
    private var cacheOrder: [String] = []
    private let maxCacheEntries = 250

    private static let systemPrompt = """
    You are a concise Chinese-to-English live subtitle translator specializing in Douyin / everyday spoken Mandarin and internet slang.
    Respond ONLY with valid JSON (no markdown fences):
    {"en":"natural concise English subtitle","keywords":[{"zh":"word","pinyin":"tone-marked pinyin","en":"short meaning"}]}
    Rules:
    - Keep "en" natural, idiomatic, and short enough to read on one subtitle line.
    - Include 1 to 3 useful vocabulary "keywords" (slang, idioms, or key words) when helpful; otherwise [].
    """

    init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 12
        config.timeoutIntervalForResource = 15
        self.session = URLSession(configuration: config)
    }

    func clearCache() {
        cache.removeAll()
        cacheOrder.removeAll()
    }

    func translate(chinese: String, config: TranslationConfig) async throws -> TranslationResult {
        let cleaned = chinese.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleaned.isEmpty else {
            return TranslationResult(english: "", pinyinOverride: nil, keywords: [])
        }

        if config.provider == .pinyinOnly {
            return TranslationResult(english: "", pinyinOverride: nil, keywords: [])
        }

        let cacheKey = "\(config.provider.rawValue)|\(config.model)|\(cleaned)"
        if let cached = cache[cacheKey] {
            return cached
        }

        let result: TranslationResult
        switch config.provider {
        case .gemini:
            result = try await translateWithGemini(chinese: cleaned, config: config)
        case .openAICompatible:
            result = try await translateWithOpenAICompatible(chinese: cleaned, config: config)
        case .pinyinOnly:
            result = TranslationResult(english: "", pinyinOverride: nil, keywords: [])
        }

        insertCache(key: cacheKey, value: result)
        return result
    }

    // MARK: - Gemini REST API

    private func translateWithGemini(chinese: String, config: TranslationConfig) async throws -> TranslationResult {
        let apiKey = config.apiKey.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !apiKey.isEmpty else { throw TranslationServiceError.missingAPIKey }

        let model = config.model.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "gemini-2.5-flash-lite"
            : config.model.trimmingCharacters(in: .whitespacesAndNewlines)

        let urlString = "https://generativelanguage.googleapis.com/v1beta/models/\(model):generateContent"
        guard let url = URL(string: urlString) else { throw TranslationServiceError.invalidEndpoint }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(apiKey, forHTTPHeaderField: "x-goog-api-key")

        let userPrompt = config.extractKeywords
            ? "Translate this Chinese subtitle into English and extract up to 3 useful words:\n\(chinese)"
            : "Translate this Chinese subtitle into English (return empty keywords []):\n\(chinese)"

        let body: [String: Any] = [
            "systemInstruction": [
                "parts": [["text": Self.systemPrompt]]
            ],
            "contents": [
                [
                    "role": "user",
                    "parts": [["text": userPrompt]]
                ]
            ],
            "generationConfig": [
                "temperature": 0.2,
                "maxOutputTokens": 220,
                "responseMimeType": "application/json"
            ]
        ]

        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw TranslationServiceError.emptyResponse
        }
        guard (200...299).contains(http.statusCode) else {
            let errText = String(data: data, encoding: .utf8) ?? ""
            throw TranslationServiceError.httpError(http.statusCode, errText)
        }

        struct GeminiResponse: Decodable {
            struct Candidate: Decodable {
                struct Content: Decodable {
                    struct Part: Decodable { let text: String? }
                    let parts: [Part]?
                }
                let content: Content?
            }
            let candidates: [Candidate]?
        }

        let decoded = try JSONDecoder().decode(GeminiResponse.self, from: data)
        guard let rawText = decoded.candidates?.first?.content?.parts?.first?.text else {
            throw TranslationServiceError.emptyResponse
        }
        return parseModelJSON(rawText)
    }

    // MARK: - OpenAI-Compatible API (OpenAI / DeepSeek / Groq / Ollama)

    private func translateWithOpenAICompatible(chinese: String, config: TranslationConfig) async throws -> TranslationResult {
        let base = config.customBaseURL.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "https://api.openai.com/v1"
            : config.customBaseURL.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))

        let endpointString = base.hasSuffix("/chat/completions") ? base : "\(base)/chat/completions"
        guard let url = URL(string: endpointString) else {
            throw TranslationServiceError.invalidEndpoint
        }

        let apiKey = config.apiKey.trimmingCharacters(in: .whitespacesAndNewlines)
        let isLocalEndpoint = base.contains("localhost") || base.contains("127.0.0.1") || base.contains("192.168.") || base.contains("10.")
        if apiKey.isEmpty && !isLocalEndpoint {
            throw TranslationServiceError.missingAPIKey
        }

        let model = config.model.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "gpt-4o-mini"
            : config.model.trimmingCharacters(in: .whitespacesAndNewlines)

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if !apiKey.isEmpty {
            request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        }

        let userPrompt = config.extractKeywords
            ? "Translate this Chinese subtitle into English and extract up to 3 useful words:\n\(chinese)"
            : "Translate this Chinese subtitle into English (return empty keywords []):\n\(chinese)"

        let body: [String: Any] = [
            "model": model,
            "temperature": 0.2,
            "max_tokens": 220,
            "messages": [
                ["role": "system", "content": Self.systemPrompt],
                ["role": "user", "content": userPrompt]
            ]
        ]

        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw TranslationServiceError.emptyResponse
        }
        guard (200...299).contains(http.statusCode) else {
            let errText = String(data: data, encoding: .utf8) ?? ""
            throw TranslationServiceError.httpError(http.statusCode, errText)
        }

        struct OpenAIResponse: Decodable {
            struct Choice: Decodable {
                struct Message: Decodable { let content: String? }
                let message: Message?
            }
            let choices: [Choice]?
        }

        let decoded = try JSONDecoder().decode(OpenAIResponse.self, from: data)
        guard let rawText = decoded.choices?.first?.message?.content else {
            throw TranslationServiceError.emptyResponse
        }
        return parseModelJSON(rawText)
    }

    // MARK: - JSON Parsing & LRU Cache

    private func parseModelJSON(_ rawText: String) -> TranslationResult {
        var trimmed = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.hasPrefix("```") {
            trimmed = trimmed
                .replacingOccurrences(of: "^```[a-zA-Z]*\\s*", with: "", options: .regularExpression)
                .replacingOccurrences(of: "\\s*```$", with: "", options: .regularExpression)
                .trimmingCharacters(in: .whitespacesAndNewlines)
        }

        struct ParsedPayload: Decodable {
            let en: String?
            let pinyin: String?
            let keywords: [VocabKeyword]?
        }

        if let data = trimmed.data(using: .utf8),
           let parsed = try? JSONDecoder().decode(ParsedPayload.self, from: data),
           let en = parsed.en?.trimmingCharacters(in: .whitespacesAndNewlines),
           !en.isEmpty {
            let kws = (parsed.keywords ?? []).filter { !$0.zh.isEmpty && !$0.en.isEmpty }
            return TranslationResult(english: en, pinyinOverride: parsed.pinyin, keywords: kws)
        }

        // Graceful fallback if an OpenAI-compatible model returned plain text instead of JSON.
        return TranslationResult(english: trimmed, pinyinOverride: nil, keywords: [])
    }

    private func insertCache(key: String, value: TranslationResult) {
        if cache[key] == nil {
            cacheOrder.append(key)
        }
        cache[key] = value
        if cacheOrder.count > maxCacheEntries {
            let oldest = cacheOrder.removeFirst()
            cache.removeValue(forKey: oldest)
        }
    }
}
