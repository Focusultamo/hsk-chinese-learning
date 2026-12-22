import AVFoundation
import AVKit
import CoreMedia
import CoreVideo
import SwiftUI
import UIKit

/// UIView backed directly by `AVSampleBufferDisplayLayer` for live Picture-in-Picture subtitle rendering.
final class SampleBufferDisplayView: UIView {
    override class var layerClass: AnyClass {
        AVSampleBufferDisplayLayer.self
    }

    var displayLayer: AVSampleBufferDisplayLayer {
        layer as! AVSampleBufferDisplayLayer
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = UIColor(red: 0.08, green: 0.08, blue: 0.07, alpha: 1.0)
        displayLayer.videoGravity = .resizeAspect
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }
}

/// SwiftUI wrapper embedding the `AVSampleBufferDisplayLayer` host view.
/// Keeping this view attached in the view hierarchy allows iPadOS to launch Picture-in-Picture smoothly.
struct PiPHostPreviewView: UIViewRepresentable {
    @ObservedObject var pipManager: PiPSubtitleManager

    func makeUIView(context: Context) -> SampleBufferDisplayView {
        let view = SampleBufferDisplayView()
        let layer = view.displayLayer
        Task { @MainActor in
            pipManager.attach(to: layer)
        }
        return view
    }

    func updateUIView(_ uiView: SampleBufferDisplayView, context: Context) {
        let layer = uiView.displayLayer
        Task { @MainActor in
            pipManager.attach(to: layer)
        }
    }
}

/// Manages the floating Picture-in-Picture (PiP) subtitle bar that hovers above Douyin on iPadOS.
/// Renders 3-line subtitles (Chinese + tone-colored Pinyin + English) into IOSurface-backed `CVPixelBuffer` frames
/// and configures `.mixWithOthers` so Douyin audio never pauses.
@MainActor
final class PiPSubtitleManager: NSObject, ObservableObject {
    @Published private(set) var isPiPActive = false
    @Published private(set) var isPiPPossible = false
    @Published private(set) var pipErrorMessage: String?

    private weak var displayLayer: AVSampleBufferDisplayLayer?
    private var pipController: AVPictureInPictureController?
    private var heartbeatTimer: Timer?
    private var currentEntry: SubtitleEntry?
    private var showPinyin = true
    private var showEnglish = true
    private var toneColors = true

    /// Wide, sleek subtitle banner dimensions (960x270 ≈ 3.55:1 aspect ratio).
    private let renderSize = CGSize(width: 960, height: 270)

    override init() {
        super.init()
        configureAudioSessionForCoexistence()
    }

    /// Configures `AVAudioSession` with `.mixWithOthers` so PiP stays active over Douyin without interrupting video sound.
    func configureAudioSessionForCoexistence() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)
        } catch {
            pipErrorMessage = "ตั้งค่า Audio Session ไม่สำเร็จ: \(error.localizedDescription)"
        }
    }

    func attach(to layer: AVSampleBufferDisplayLayer) {
        if displayLayer === layer { return }
        displayLayer = layer

        guard AVPictureInPictureController.isPictureInPictureSupported() else {
            isPiPPossible = false
            pipErrorMessage = "อุปกรณ์หรือ Simulator นี้ไม่รองรับ Picture-in-Picture"
            return
        }

        let contentSource = AVPictureInPictureController.ContentSource(
            sampleBufferDisplayLayer: layer,
            playbackDelegate: self
        )
        let controller = AVPictureInPictureController(contentSource: contentSource)
        controller.delegate = self
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        controller.requiresLinearPlayback = true
        self.pipController = controller
        self.isPiPPossible = controller.isPictureInPicturePossible

        renderCurrentSubtitle()
        startHeartbeat()
    }

    func togglePiP() {
        guard let controller = pipController else {
            pipErrorMessage = "แถบซับ PiP ยังไม่พร้อม ลองรีเฟรชหน้าจอ"
            return
        }
        configureAudioSessionForCoexistence()
        renderCurrentSubtitle()

        if controller.isPictureInPictureActive {
            controller.stopPictureInPicture()
        } else {
            controller.startPictureInPicture()
        }
    }

    func update(
        entry: SubtitleEntry?,
        showPinyin: Bool,
        showEnglish: Bool,
        toneColors: Bool
    ) {
        self.currentEntry = entry
        self.showPinyin = showPinyin
        self.showEnglish = showEnglish
        self.toneColors = toneColors
        renderCurrentSubtitle()
    }

    private func startHeartbeat() {
        heartbeatTimer?.invalidate()
        heartbeatTimer = Timer.scheduledTimer(withTimeInterval: 1.2, repeats: true) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isPiPPossible = self.pipController?.isPictureInPicturePossible ?? false
                self.renderCurrentSubtitle()
            }
        }
    }

    private func renderCurrentSubtitle() {
        guard let layer = displayLayer else { return }
        guard let pixelBuffer = renderBannerPixelBuffer() else { return }
        guard let sampleBuffer = makeSampleBuffer(from: pixelBuffer) else { return }

        let renderer = layer.sampleBufferRenderer
        if renderer.status == .failed {
            renderer.flush()
        }
        renderer.enqueue(sampleBuffer)
    }

    /// Draws the 3-line subtitle card into an IOSurface-backed BGRA `CVPixelBuffer`.
    /// Note: `kCVPixelBufferIOSurfacePropertiesKey` is mandatory for out-of-process iPadOS PiP compositing.
    private func renderBannerPixelBuffer() -> CVPixelBuffer? {
        let width = Int(renderSize.width)
        let height = Int(renderSize.height)

        let attrs: [CFString: Any] = [
            kCVPixelBufferCGImageCompatibilityKey: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey: true,
            kCVPixelBufferIOSurfacePropertiesKey: [:] as [String: Any]
        ]

        var pixelBufferOut: CVPixelBuffer?
        let status = CVPixelBufferCreate(
            kCFAllocatorDefault,
            width,
            height,
            kCVPixelFormatType_32BGRA,
            attrs as CFDictionary,
            &pixelBufferOut
        )
        guard status == kCVReturnSuccess, let pixelBuffer = pixelBufferOut else {
            return nil
        }

        CVPixelBufferLockBaseAddress(pixelBuffer, [])
        defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, []) }

        guard let baseAddress = CVPixelBufferGetBaseAddress(pixelBuffer) else { return nil }
        let bytesPerRow = CVPixelBufferGetBytesPerRow(pixelBuffer)
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let bitmapInfo = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue

        guard let cgContext = CGContext(
            data: baseAddress,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: colorSpace,
            bitmapInfo: bitmapInfo
        ) else {
            return nil
        }

        // Flip CGContext into standard top-down UIKit drawing coordinates.
        cgContext.translateBy(x: 0, y: CGFloat(height))
        cgContext.scaleBy(x: 1.0, y: -1.0)

        UIGraphicsPushContext(cgContext)
        drawSubtitleCard(in: CGRect(origin: .zero, size: renderSize))
        UIGraphicsPopContext()

        return pixelBuffer
    }

    private func drawSubtitleCard(in rect: CGRect) {
        // Warm charcoal background matching HSK Studio dark theme (#151412)
        UIColor(red: 0.082, green: 0.078, blue: 0.071, alpha: 1.0).setFill()
        UIRectFill(rect)

        // Subtle inner border
        let borderRect = rect.insetBy(dx: 6, dy: 6)
        let borderPath = UIBezierPath(roundedRect: borderRect, cornerRadius: 18)
        UIColor(red: 0.24, green: 0.21, blue: 0.18, alpha: 1.0).setStroke()
        borderPath.lineWidth = 2
        borderPath.stroke()

        // Top-left status pill
        let badgeLabel: String
        if let entry = currentEntry {
            badgeLabel = "● LIVE · \(entry.source.badgeTitle)"
        } else {
            badgeLabel = "● HSKLiveSub · รอรับเสียง / ซับจาก Douyin"
        }
        let badgeAttrs: [NSAttributedString.Key: Any] = [
            .font: UIFont.systemFont(ofSize: 18, weight: .semibold),
            .foregroundColor: UIColor(red: 0.88, green: 0.40, blue: 0.35, alpha: 1.0)
        ]
        NSAttributedString(string: badgeLabel, attributes: badgeAttrs)
            .draw(at: CGPoint(x: 26, y: 16))

        let contentRect = CGRect(x: 28, y: 48, width: rect.width - 56, height: rect.height - 62)

        guard let entry = currentEntry, !entry.chinese.isEmpty else {
            let placeholderParagraph = NSMutableParagraphStyle()
            placeholderParagraph.alignment = .center
            let placeholder = NSAttributedString(
                string: "เปิด Douyin แล้วเริ่มเล่นคลิป ซับจีน + พินอิน + อังกฤษจะขึ้นที่นี่",
                attributes: [
                    .font: UIFont.systemFont(ofSize: 28, weight: .medium),
                    .foregroundColor: UIColor(red: 0.72, green: 0.69, blue: 0.64, alpha: 1.0),
                    .paragraphStyle: placeholderParagraph
                ]
            )
            placeholder.draw(in: CGRect(x: 32, y: 112, width: rect.width - 64, height: 80))
            return
        }

        let centerParagraph = NSMutableParagraphStyle()
        centerParagraph.alignment = .center
        centerParagraph.lineBreakMode = .byTruncatingTail

        // 1) Chinese Hanzi line
        let zhFontSize: CGFloat = entry.chinese.count > 22 ? 36 : 44
        let zhFont = UIFont(name: "PingFangSC-Semibold", size: zhFontSize)
            ?? UIFont.systemFont(ofSize: zhFontSize, weight: .bold)
        let zhAttr = NSAttributedString(
            string: entry.chinese,
            attributes: [
                .font: zhFont,
                .foregroundColor: UIColor(red: 0.96, green: 0.94, blue: 0.90, alpha: 1.0),
                .paragraphStyle: centerParagraph
            ]
        )
        zhAttr.draw(in: CGRect(x: contentRect.minX, y: 52, width: contentRect.width, height: 64))

        // 2) Tone-colored Pinyin line
        if showPinyin && !entry.pinyin.isEmpty {
            let pyAttr = makeToneAttributedPinyin(
                entry.pinyin,
                fontSize: entry.pinyin.count > 48 ? 22 : 26,
                paragraphStyle: centerParagraph
            )
            pyAttr.draw(in: CGRect(x: contentRect.minX, y: 120, width: contentRect.width, height: 42))
        }

        // 3) English translation line
        if showEnglish {
            let enText = entry.english.isEmpty ? "..." : entry.english
            let enParagraph = NSMutableParagraphStyle()
            enParagraph.alignment = .center
            enParagraph.lineBreakMode = .byTruncatingTail
            let enFontSize: CGFloat = enText.count > 64 ? 24 : 28
            let enAttr = NSAttributedString(
                string: enText,
                attributes: [
                    .font: UIFont.systemFont(ofSize: enFontSize, weight: .medium),
                    .foregroundColor: UIColor(red: 0.90, green: 0.87, blue: 0.82, alpha: 1.0),
                    .paragraphStyle: enParagraph
                ]
            )
            let enY: CGFloat = showPinyin ? 168 : 132
            enAttr.draw(in: CGRect(x: contentRect.minX, y: enY, width: contentRect.width, height: 82))
        }
    }

    private func makeToneAttributedPinyin(
        _ pinyin: String,
        fontSize: CGFloat,
        paragraphStyle: NSParagraphStyle
    ) -> NSAttributedString {
        let font = UIFont.systemFont(ofSize: fontSize, weight: .medium)
        guard toneColors else {
            return NSAttributedString(
                string: pinyin,
                attributes: [
                    .font: font,
                    .foregroundColor: UIColor(red: 0.72, green: 0.69, blue: 0.64, alpha: 1.0),
                    .paragraphStyle: paragraphStyle
                ]
            )
        }

        let result = NSMutableAttributedString()
        for token in PinyinConverter.tokenize(pinyin) {
            result.append(NSAttributedString(
                string: token.text,
                attributes: [
                    .font: font,
                    .foregroundColor: uiColorForDarkTone(token.tone),
                    .paragraphStyle: paragraphStyle
                ]
            ))
        }
        return result
    }

    private func uiColorForDarkTone(_ tone: PinyinTone) -> UIColor {
        switch tone {
        case .tone1: return UIColor(red: 0.435, green: 0.698, blue: 0.969, alpha: 1.0) // #6fb2f7
        case .tone2: return UIColor(red: 0.322, green: 0.780, blue: 0.643, alpha: 1.0) // #52c7a4
        case .tone3: return UIColor(red: 0.910, green: 0.667, blue: 0.302, alpha: 1.0) // #e8aa4d
        case .tone4: return UIColor(red: 0.933, green: 0.459, blue: 0.412, alpha: 1.0) // #ee7569
        case .neutral: return UIColor(red: 0.655, green: 0.620, blue: 0.573, alpha: 1.0) // #a79e92
        }
    }

    private func makeSampleBuffer(from pixelBuffer: CVPixelBuffer) -> CMSampleBuffer? {
        var formatDescription: CMVideoFormatDescription?
        let descStatus = CMVideoFormatDescriptionCreateForImageBuffer(
            allocator: kCFAllocatorDefault,
            imageBuffer: pixelBuffer,
            formatDescriptionOut: &formatDescription
        )
        guard descStatus == noErr, let formatDescription else { return nil }

        var timingInfo = CMSampleTimingInfo(
            duration: .invalid,
            presentationTimeStamp: CMClockGetTime(CMClockGetHostTimeClock()),
            decodeTimeStamp: .invalid
        )

        var sampleBufferOut: CMSampleBuffer?
        let createStatus = CMSampleBufferCreateReadyWithImageBuffer(
            allocator: kCFAllocatorDefault,
            imageBuffer: pixelBuffer,
            formatDescription: formatDescription,
            sampleTiming: &timingInfo,
            sampleBufferOut: &sampleBufferOut
        )
        guard createStatus == noErr, let sampleBuffer = sampleBufferOut else { return nil }

        if let attachments = CMSampleBufferGetSampleAttachmentsArray(sampleBuffer, createIfNecessary: true) {
            let dict = unsafeBitCast(CFArrayGetValueAtIndex(attachments, 0), to: CFMutableDictionary.self)
            CFDictionarySetValue(
                dict,
                Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(),
                Unmanaged.passUnretained(kCFBooleanTrue).toOpaque()
            )
        }
        return sampleBuffer
    }
}

// MARK: - AVPictureInPictureControllerDelegate

extension PiPSubtitleManager: AVPictureInPictureControllerDelegate {
    nonisolated func pictureInPictureControllerWillStartPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) {
        Task { @MainActor in
            self.pipErrorMessage = nil
        }
    }

    nonisolated func pictureInPictureControllerDidStartPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) {
        Task { @MainActor in
            self.isPiPActive = true
            self.renderCurrentSubtitle()
        }
    }

    nonisolated func pictureInPictureControllerDidStopPictureInPicture(_ pictureInPictureController: AVPictureInPictureController) {
        Task { @MainActor in
            self.isPiPActive = false
        }
    }

    nonisolated func pictureInPictureController(
        _ pictureInPictureController: AVPictureInPictureController,
        failedToStartPictureInPictureWithError error: Error
    ) {
        Task { @MainActor in
            self.isPiPActive = false
            self.pipErrorMessage = "เปิด PiP ไม่สำเร็จ: \(error.localizedDescription)"
        }
    }
}

// MARK: - AVPictureInPictureSampleBufferPlaybackDelegate

extension PiPSubtitleManager: AVPictureInPictureSampleBufferPlaybackDelegate {
    nonisolated func pictureInPictureController(
        _ pictureInPictureController: AVPictureInPictureController,
        setPlaying playing: Bool
    ) {
        // Live subtitle stream always remains active.
    }

    nonisolated func pictureInPictureControllerTimeRangeForPlayback(
        _ pictureInPictureController: AVPictureInPictureController
    ) -> CMTimeRange {
        CMTimeRange(start: .zero, duration: .positiveInfinity)
    }

    nonisolated func pictureInPictureControllerIsPlaybackPaused(
        _ pictureInPictureController: AVPictureInPictureController
    ) -> Bool {
        false
    }

    nonisolated func pictureInPictureController(
        _ pictureInPictureController: AVPictureInPictureController,
        didTransitionToRenderSize newRenderSize: CMVideoDimensions
    ) {
        Task { @MainActor in
            self.renderCurrentSubtitle()
        }
    }

    nonisolated func pictureInPictureController(
        _ pictureInPictureController: AVPictureInPictureController,
        skipByInterval skipInterval: CMTime,
        completion completionHandler: @escaping () -> Void
    ) {
        completionHandler()
    }
}
