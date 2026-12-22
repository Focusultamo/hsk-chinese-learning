import AVFoundation
import SwiftUI

/// Color tokens matching `HSK 1-6 Standard Course Studio` (`styles.css`).
enum HSKTheme {
    static let seal = Color(red: 0.714, green: 0.227, blue: 0.180)      // #b63a2e
    static let jade = Color(red: 0.122, green: 0.431, blue: 0.353)      // #1f6e5a
    static let ink = Color(red: 0.173, green: 0.322, blue: 0.510)       // #2c5282
    static let ochre = Color(red: 0.690, green: 0.435, blue: 0.094)     // #b06f18

    static func toneColor(_ tone: PinyinTone, colorScheme: ColorScheme) -> Color {
        if colorScheme == .dark {
            switch tone {
            case .tone1: return Color(red: 0.435, green: 0.698, blue: 0.969)
            case .tone2: return Color(red: 0.322, green: 0.780, blue: 0.643)
            case .tone3: return Color(red: 0.910, green: 0.667, blue: 0.302)
            case .tone4: return Color(red: 0.933, green: 0.459, blue: 0.412)
            case .neutral: return Color(red: 0.655, green: 0.620, blue: 0.573)
            }
        } else {
            switch tone {
            case .tone1: return Color(red: 0.114, green: 0.373, blue: 0.655)
            case .tone2: return Color(red: 0.122, green: 0.451, blue: 0.341)
            case .tone3: return Color(red: 0.690, green: 0.396, blue: 0.071)
            case .tone4: return Color(red: 0.714, green: 0.227, blue: 0.180)
            case .neutral: return Color(red: 0.420, green: 0.388, blue: 0.349)
            }
        }
    }
}

/// Renders tone-colored Pinyin using SwiftUI `AttributedString`.
struct TonePinyinText: View {
    let pinyin: String
    let toneColors: Bool
    var font: Font = .body

    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        Text(attributedPinyin)
            .font(font)
    }

    private var attributedPinyin: AttributedString {
        guard toneColors else {
            return AttributedString(pinyin)
        }
        var output = AttributedString()
        for token in PinyinConverter.tokenize(pinyin) {
            var part = AttributedString(token.text)
            part.foregroundColor = HSKTheme.toneColor(token.tone, colorScheme: colorScheme)
            output.append(part)
        }
        return output
    }
}

/// On-device Mandarin Chinese TTS speaker (`AVSpeechSynthesizer`) for reviewing saved sentences and words.
@MainActor
final class ChineseSpeaker: ObservableObject {
    private let synthesizer = AVSpeechSynthesizer()

    func speak(_ text: String, rate: Float = 0.46) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
        }
        let utterance = AVSpeechUtterance(string: trimmed)
        utterance.voice = AVSpeechSynthesisVoice(language: "zh-CN")
        utterance.rate = rate
        synthesizer.speak(utterance)
    }
}
