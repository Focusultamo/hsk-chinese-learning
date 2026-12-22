import CoreImage
import CoreMedia
import Foundation
import ImageIO
import ReplayKit

/// ReplayKit Broadcast Upload Extension entry point.
/// Designed to stay well under iPadOS's strict 50 MB extension memory limit by forwarding
/// downsampled 16 kHz mono app audio and throttled, cropped subtitle JPEG bands to the main app.
final class SampleHandler: RPBroadcastSampleHandler {
    private let ipcClient = IPCClient()
    private let ciContext = CIContext(options: [
        .cacheIntermediates: false,
        .useSoftwareRenderer: false
    ])
    private let colorSpace = CGColorSpaceCreateDeviceRGB()

    private let settingsLock = NSLock()
    private var captureSettings = CaptureSettings()
    private var lastOCRTimestamp: CFTimeInterval = 0
    private var lastStatusSent: CFTimeInterval = 0

    override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
        reloadSettings()
        registerSettingsObserver()
        ipcClient.onSettingsReceived = { [weak self] updated in
            self?.applySettings(updated)
        }
        writeBroadcastStatus(isActive: true, message: "Broadcast started")
        DarwinNotificationHelper.post(DarwinNotificationHelper.broadcastStarted)
        ipcClient.start()
    }

    override func broadcastPaused() {
        writeBroadcastStatus(isActive: false, message: "Broadcast paused")
    }

    override func broadcastResumed() {
        reloadSettings()
        writeBroadcastStatus(isActive: true, message: "Broadcast resumed")
    }

    override func broadcastFinished() {
        unregisterSettingsObserver()
        let payload = BroadcastStatusPayload(isActive: false, message: "Broadcast finished")
        if let data = try? JSONEncoder().encode(payload) {
            ipcClient.send(type: .statusJSON, payload: data)
        }
        writeBroadcastStatus(isActive: false, message: "Broadcast finished")
        DarwinNotificationHelper.post(DarwinNotificationHelper.broadcastStopped)
        ipcClient.stop()
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with sampleBufferType: RPSampleBufferType) {
        autoreleasepool {
            let settings = currentSettings()

            switch sampleBufferType {
            case .audioApp:
                guard settings.enableAudioASR else { return }
                if let pcmData = AudioResampler.convertToPCM16kMono(sampleBuffer) {
                    ipcClient.send(type: .audioPCM16k, payload: pcmData)
                }

            case .video:
                guard settings.enableScreenOCR else { return }
                let now = ProcessInfo.processInfo.systemUptime
                let intervalSec = max(0.35, Double(settings.ocrIntervalMs) / 1000.0)
                guard (now - lastOCRTimestamp) >= intervalSec else { return }
                lastOCRTimestamp = now

                if let jpegData = cropSubtitleRegionJPEG(from: sampleBuffer, settings: settings) {
                    ipcClient.send(type: .videoCroppedJPEG, payload: jpegData)
                }

                if (now - lastStatusSent) >= 5.0 {
                    lastStatusSent = now
                    ipcClient.send(type: .heartbeat, payload: Data())
                }

            case .audioMic:
                // Ignore microphone audio so Douyin's clean internal app audio is not contaminated by room noise.
                break

            @unknown default:
                break
            }
        }
    }

    /// Crops only the user-configured subtitle band (in correctly oriented upright coordinates)
    /// and compresses it to a tiny ~15-25 KB JPEG to minimize extension RAM and IPC bandwidth.
    private func cropSubtitleRegionJPEG(from sampleBuffer: CMSampleBuffer, settings: CaptureSettings) -> Data? {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return nil }

        var ciImage = CIImage(cvPixelBuffer: pixelBuffer)

        // Apply ReplayKit orientation attachment so portrait/landscape iPad rotations crop upright.
        if let rawOrientation = CMGetAttachment(
            sampleBuffer,
            key: RPVideoSampleOrientationKey as CFString,
            attachmentModeOut: nil
        ) as? NSNumber,
           let cgOrientation = CGImagePropertyOrientation(rawValue: rawOrientation.uint32Value) {
            ciImage = ciImage.oriented(cgOrientation)
        }

        let extent = ciImage.extent
        guard extent.width > 16, extent.height > 16 else { return nil }

        // Convert top-down normalized [topRatio, bottomRatio] into bottom-up CoreImage coordinates.
        let topRatio = max(0.0, min(0.95, settings.ocrRegionTopRatio))
        let bottomRatio = max(topRatio + 0.05, min(1.0, settings.ocrRegionBottomRatio))

        let cropHeight = extent.height * CGFloat(bottomRatio - topRatio)
        let cropY = extent.minY + extent.height * CGFloat(1.0 - bottomRatio)
        let cropRect = CGRect(
            x: extent.minX,
            y: cropY,
            width: extent.width,
            height: cropHeight
        ).integral

        var cropped = ciImage.cropped(to: cropRect)
        // Translate origin to (0, 0) before scaling.
        cropped = cropped.transformed(by: CGAffineTransform(translationX: -cropRect.minX, y: -cropRect.minY))

        // Downscale to max 680 px width (crisp for Chinese Vision OCR while keeping JPEG tiny).
        let maxWidth: CGFloat = 680.0
        if cropped.extent.width > maxWidth {
            let scale = maxWidth / cropped.extent.width
            cropped = cropped.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        }

        let options: [CIImageRepresentationOption: Any] = [
            CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String): 0.68
        ]
        return ciContext.jpegRepresentation(of: cropped, colorSpace: colorSpace, options: options)
    }

    // MARK: - Settings & App Group State

    private func currentSettings() -> CaptureSettings {
        settingsLock.lock()
        defer { settingsLock.unlock() }
        return captureSettings
    }

    private func reloadSettings() {
        applySettings(CaptureSettings.loadFromAppGroup())
    }

    private func applySettings(_ updated: CaptureSettings) {
        settingsLock.lock()
        captureSettings = updated
        settingsLock.unlock()
    }

    private func writeBroadcastStatus(isActive: Bool, message: String) {
        guard let url = AppGroupConfig.broadcastStatusFileURL else { return }
        let payload = BroadcastStatusPayload(isActive: isActive, message: message)
        if let data = try? JSONEncoder().encode(payload) {
            try? data.write(to: url, options: .atomic)
        }
    }

    private func registerSettingsObserver() {
        let pointer = Unmanaged.passUnretained(self).toOpaque()
        DarwinNotificationHelper.addObserver(
            observer: pointer,
            name: DarwinNotificationHelper.settingsChanged
        ) { _, observer, _, _, _ in
            guard let observer else { return }
            let handler = Unmanaged<SampleHandler>.fromOpaque(observer).takeUnretainedValue()
            handler.reloadSettings()
        }
    }

    private func unregisterSettingsObserver() {
        let pointer = Unmanaged.passUnretained(self).toOpaque()
        DarwinNotificationHelper.removeObserver(
            observer: pointer,
            name: DarwinNotificationHelper.settingsChanged
        )
    }
}
