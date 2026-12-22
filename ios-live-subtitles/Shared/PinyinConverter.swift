import Foundation

/// Semantic Pinyin tones aligned with HSK 1-6 Standard Course Studio (`styles.css`).
enum PinyinTone: Int, CaseIterable {
    case tone1 = 1
    case tone2 = 2
    case tone3 = 3
    case tone4 = 4
    case neutral = 5
}

struct PinyinToken: Equatable {
    let text: String
    let tone: PinyinTone
}

/// Offline, zero-latency Mandarin Pinyin converter using CoreFoundation `CFStringTransform`.
enum PinyinConverter {
    private static let tone1Chars = CharacterSet(charactersIn: "āēīōūǖĀĒĪŌŪǕ")
    private static let tone2Chars = CharacterSet(charactersIn: "áéíóúǘÁÉÍÓÚǗ")
    private static let tone3Chars = CharacterSet(charactersIn: "ǎěǐǒǔǚǍĚǏǑǓǙ")
    private static let tone4Chars = CharacterSet(charactersIn: "àèìòùǜÀÈÌÒÙǛ")

    /// Converts simplified/traditional Chinese text into tone-marked Pinyin on-device (0 ms, offline).
    static func toPinyin(_ chinese: String) -> String {
        let trimmed = chinese.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return "" }

        let mutable = NSMutableString(string: trimmed) as CFMutableString
        CFStringTransform(mutable, nil, kCFStringTransformMandarinLatin, false)
        var result = mutable as String

        // Clean up extra spacing before common punctuation
        let punctuationPatterns = [
            (" ,", ","), (" .", "."), (" ?", "?"), (" !", "!"),
            (" ，", "，"), (" 。", "。"), (" ？", "？"), (" ！", "！"),
            (" ：", "："), (" ；", "；"), (" 、", "、")
        ]
        for (target, replacement) in punctuationPatterns {
            result = result.replacingOccurrences(of: target, with: replacement)
        }
        return result.replacingOccurrences(
            of: "\\s{2,}",
            with: " ",
            options: .regularExpression
        ).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    static func detectTone(for syllable: String) -> PinyinTone {
        for scalar in syllable.unicodeScalars {
            if tone1Chars.contains(scalar) { return .tone1 }
            if tone2Chars.contains(scalar) { return .tone2 }
            if tone3Chars.contains(scalar) { return .tone3 }
            if tone4Chars.contains(scalar) { return .tone4 }
        }
        return .neutral
    }

    static func tokenize(_ pinyin: String) -> [PinyinToken] {
        guard !pinyin.isEmpty else { return [] }
        var tokens: [PinyinToken] = []
        var current = ""
        var currentIsSeparator = false

        for ch in pinyin {
            let isSep = ch.isWhitespace || ch.isPunctuation
            if current.isEmpty {
                current.append(ch)
                currentIsSeparator = isSep
            } else if isSep == currentIsSeparator {
                current.append(ch)
            } else {
                tokens.append(
                    PinyinToken(
                        text: current,
                        tone: currentIsSeparator ? .neutral : detectTone(for: current)
                    )
                )
                current = String(ch)
                currentIsSeparator = isSep
            }
        }
        if !current.isEmpty {
            tokens.append(
                PinyinToken(
                    text: current,
                    tone: currentIsSeparator ? .neutral : detectTone(for: current)
                )
            )
        }
        return tokens
    }

    /// Returns true if the string contains at least one CJK Unified Ideograph.
    static func containsChinese(_ text: String) -> Bool {
        text.unicodeScalars.contains { isChineseScalar($0) }
    }

    static func chineseCharacterCount(_ text: String) -> Int {
        text.unicodeScalars.reduce(0) { $0 + (isChineseScalar($1) ? 1 : 0) }
    }

    private static func isChineseScalar(_ scalar: UnicodeScalar) -> Bool {
        let v = scalar.value
        return (0x4E00...0x9FFF).contains(v) || (0x3400...0x4DBF).contains(v)
    }
}
