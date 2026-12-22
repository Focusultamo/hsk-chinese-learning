import Foundation

/// Shared configuration and App Group container helpers used by both
/// the main iPadOS app (`HSKLiveSub`) and the ReplayKit Broadcast Upload Extension (`HSKLiveSubBroadcast`).
enum AppGroupConfig {
    /// Reads the App Group ID from Info.plist (`HSKAppGroupIdentifier`), allowing users to customize
    /// their bundle/group prefix in one Xcode build setting (`HSK_APP_GROUP_ID`).
    static var appGroupID: String {
        if let configured = Bundle.main.object(forInfoDictionaryKey: "HSKAppGroupIdentifier") as? String,
           !configured.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
           !configured.contains("$(") {
            return configured
        }
        return "group.com.focusultamo.hsklivesub"
    }

    /// Well-known localhost TCP port fallback used when sideloaded with a free Apple ID
    /// (e.g. via Sideloadly on Windows) where App Group containers may not be provisioned.
    static let fallbackLoopbackPort: UInt16 = 48921

    static var containerURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID)
    }

    /// Stores the dynamic localhost TCP port that the main app's IPC server is listening on.
    static var ipcPortFileURL: URL? {
        containerURL?.appendingPathComponent("ipc_port.txt")
    }

    /// Stores shared capture settings (OCR region, toggle flags) read by the Broadcast Extension.
    static var captureSettingsFileURL: URL? {
        containerURL?.appendingPathComponent("capture_settings.json")
    }

    /// Stores last known broadcast status so the UI updates accurately even across process boundaries.
    static var broadcastStatusFileURL: URL? {
        containerURL?.appendingPathComponent("broadcast_status.json")
    }

    static var hskStudioBaseURL: String {
        "https://focusultamo.github.io/hsk-chinese-learning/"
    }
}

/// Lightweight settings shared from the main app to the ReplayKit Broadcast Upload Extension.
struct CaptureSettings: Codable, Equatable {
    var enableAudioASR: Bool = true
    var enableScreenOCR: Bool = true
    /// Normalized vertical band [0...1] from top of screen where Douyin subtitles usually appear.
    /// Default 0.56 ... 0.88 targets burned-in captions just above Douyin's bottom username bar.
    var ocrRegionTopRatio: Double = 0.56
    var ocrRegionBottomRatio: Double = 0.88
    /// Minimum milliseconds between OCR frame captures (default 800 ms ≈ 1.25 FPS to keep extension RAM < 20 MB).
    var ocrIntervalMs: Int = 800

    static func loadFromAppGroup() -> CaptureSettings {
        guard let url = AppGroupConfig.captureSettingsFileURL,
              let data = try? Data(contentsOf: url),
              let decoded = try? JSONDecoder().decode(CaptureSettings.self, from: data) else {
            return CaptureSettings()
        }
        return decoded
    }

    func saveToAppGroup() {
        guard let url = AppGroupConfig.captureSettingsFileURL,
              let data = try? JSONEncoder().encode(self) else { return }
        try? data.write(to: url, options: .atomic)
        DarwinNotificationHelper.post(DarwinNotificationHelper.settingsChanged)
    }
}

/// Thin Darwin Notification wrapper for cross-process notifications between Main App and Broadcast Extension.
enum DarwinNotificationHelper {
    static let broadcastStarted = "com.focusultamo.hsklivesub.broadcastStarted"
    static let broadcastStopped = "com.focusultamo.hsklivesub.broadcastStopped"
    static let settingsChanged = "com.focusultamo.hsklivesub.settingsChanged"

    static func post(_ name: String) {
        let center = CFNotificationCenterGetDarwinNotifyCenter()
        CFNotificationCenterPostNotification(
            center,
            CFNotificationName(name as CFString),
            nil,
            nil,
            true
        )
    }

    static func addObserver(
        observer: UnsafeRawPointer,
        name: String,
        callback: @escaping CFNotificationCallback
    ) {
        let center = CFNotificationCenterGetDarwinNotifyCenter()
        CFNotificationCenterAddObserver(
            center,
            observer,
            callback,
            name as CFString,
            nil,
            .deliverImmediately
        )
    }

    static func removeObserver(observer: UnsafeRawPointer, name: String) {
        let center = CFNotificationCenterGetDarwinNotifyCenter()
        CFNotificationCenterRemoveObserver(
            center,
            observer,
            CFNotificationName(name as CFString),
            nil
        )
    }
}
