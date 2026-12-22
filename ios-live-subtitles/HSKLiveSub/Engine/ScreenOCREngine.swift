import Foundation
import Vision

/// On-device Apple Vision OCR engine tailored for burned-in Douyin / Bilibili / Xiaohongshu Chinese subtitles.
/// Filters out Douyin UI overlays (like/comment counters, @handles, hashtags, buttons) so only clean captions pass through.
final class ScreenOCREngine {
    private let queue = DispatchQueue(label: "com.focusultamo.hsklivesub.ocr", qos: .userInitiated)
    private var isProcessing = false

    /// Common Douyin UI chrome strings that frequently appear near the bottom of the screen.
    private static let ignoredUIStrings: Set<String> = [
        "关注", "已关注", "点赞", "评论", "收藏", "分享", "转发", "搜索", "推荐", "同城",
        "直播", "商城", "朋友", "消息", "我", "首页", "合集", "原声", "点击进入", "查看详情",
        "广告", "赞助", "展开", "收起", "购物", "立即购买", "去看看", "听抖音", "清屏",
        "倍速", "字幕", "发送", "善语结善缘", "发条评论"
    ]

    /// Recognizes Chinese subtitles from a cropped JPEG frame asynchronously.
    /// Drops frames if a previous OCR pass is still in flight to guarantee low latency.
    func recognizeSubtitle(from jpegData: Data, completion: @escaping (String?) -> Void) {
        queue.async { [weak self] in
            guard let self else { return }
            guard !self.isProcessing else { return }
            self.isProcessing = true
            defer { self.isProcessing = false }

            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.recognitionLanguages = ["zh-Hans", "zh-Hant"]
            request.usesLanguageCorrection = true
            request.minimumTextHeight = 0.04

            let handler = VNImageRequestHandler(data: jpegData, options: [:])
            do {
                try handler.perform([request])
            } catch {
                completion(nil)
                return
            }

            guard let observations = request.results, !observations.isEmpty else {
                completion(nil)
                return
            }

            let cleaned = self.extractBestCaption(from: observations)
            completion(cleaned)
        }
    }

    private func extractBestCaption(from observations: [VNRecognizedTextObservation]) -> String? {
        struct Candidate {
            let text: String
            let box: CGRect
            let score: Double
        }

        var candidates: [Candidate] = []

        for obs in observations {
            guard let top = obs.topCandidates(1).first, top.confidence >= 0.35 else { continue }
            let raw = top.string.trimmingCharacters(in: .whitespacesAndNewlines)
            guard let cleaned = cleanLine(raw) else { continue }

            let box = obs.boundingBox
            // Douyin right-side engagement rail sits at x > 0.84; skip vertical side icon labels.
            if box.minX > 0.82 { continue }

            // Favor horizontally centered text (typical burned-in captions) and lines with more Chinese chars.
            let centerOffset = abs(box.midX - 0.5)
            let centeredBonus = max(0.0, 1.0 - Double(centerOffset) * 1.6)
            let zhCount = Double(PinyinConverter.chineseCharacterCount(cleaned))
            let sizeBonus = Double(box.height) * 4.0
            let score = zhCount * 1.2 + centeredBonus * 3.0 + sizeBonus

            candidates.append(Candidate(text: cleaned, box: box, score: score))
        }

        guard !candidates.isEmpty else { return nil }

        // Sort top-to-bottom (in Vision normalized coords, larger midY is higher on screen).
        let sorted = candidates.sorted { lhs, rhs in
            if abs(lhs.box.midY - rhs.box.midY) > 0.08 {
                return lhs.box.midY > rhs.box.midY
            }
            return lhs.box.minX < rhs.box.minX
        }

        // Keep at most the 2 highest-scoring lines (typical 1- or 2-line Chinese subtitles)
        // in natural top-to-bottom reading order.
        let topTwo = Array(sorted.sorted { $0.score > $1.score }.prefix(2))
        let readingOrder = topTwo.sorted { $0.box.midY > $1.box.midY }
        let joined = readingOrder.map(\.text).joined(separator: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)

        guard PinyinConverter.chineseCharacterCount(joined) >= 2 else { return nil }
        return joined
    }

    private func cleanLine(_ raw: String) -> String? {
        var text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }

        // Reject @username handles, pure #hashtags, music ticker lines, and numeric engagement counters.
        if text.hasPrefix("@") || text.hasPrefix("＠") { return nil }
        if text.hasPrefix("#") && !text.contains(" ") { return nil }
        if text.contains("创作的原声") || text.contains("点击进入") { return nil }

        // Strip trailing hashtags if mixed into a caption line.
        if let hashRange = text.range(of: " #") {
            text = String(text[..<hashRange.lowerBound]).trimmingCharacters(in: .whitespacesAndNewlines)
        }

        // Ignore pure timestamps / counters (e.g., "12.5万", "00:34", "999+").
        if text.range(of: "^[0-9.,:万wWkK+%\\-\\s]+$", options: .regularExpression) != nil {
            return nil
        }

        if Self.ignoredUIStrings.contains(text) {
            return nil
        }

        // Must contain at least 2 Chinese characters to avoid noisy stray symbols.
        guard PinyinConverter.chineseCharacterCount(text) >= 2 else { return nil }

        // Cap overly long OCR paragraphs (typically video descriptions rather than live captions).
        if text.count > 44 { return nil }

        return text
    }

    /// Computes character-overlap similarity [0...1] so tiny OCR jitter between frames doesn't re-trigger translation.
    static func similarity(_ a: String, _ b: String) -> Double {
        let normA = normalizeForCompare(a)
        let normB = normalizeForCompare(b)
        if normA == normB { return 1.0 }
        if normA.isEmpty || normB.isEmpty { return 0.0 }

        let setA = Set(normA)
        let setB = Set(normB)
        let intersection = setA.intersection(setB).count
        let union = setA.union(setB).count
        return union == 0 ? 0.0 : Double(intersection) / Double(union)
    }

    private static func normalizeForCompare(_ text: String) -> String {
        text.unicodeScalars
            .filter { !CharacterSet.whitespacesAndNewlines.contains($0) && !CharacterSet.punctuationCharacters.contains($0) }
            .map(String.init)
            .joined()
    }
}
