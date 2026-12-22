import AVFoundation
import Foundation
import Speech

/// On-device Mandarin Chinese (`zh-CN`) streaming speech recognizer powered by Apple's `SFSpeechRecognizer`.
/// Automatically rolls over recognition sessions every ~50 seconds so continuous Douyin playback
/// never hits Apple's ~60-second single-task timeout.
final class OnDeviceSpeechRecognizer {
    var onTranscript: ((_ text: String, _ isFinal: Bool) -> Void)?
    var onError: ((String) -> Void)?

    private let recognizer: SFSpeechRecognizer?
    private let pcmFormat: AVAudioFormat
    private let queue = DispatchQueue(label: "com.focusultamo.hsklivesub.asr", qos: .userInitiated)

    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var isRunning = false
    private var sessionStartTime: Date = .distantPast
    private var lastTranscript: String = ""
    private var rolloverGeneration: Int = 0

    /// Roll over gracefully before Apple's 60-second streaming ASR limit.
    private let maxSessionDuration: TimeInterval = 50.0

    var supportsOnDevice: Bool {
        recognizer?.supportsOnDeviceRecognition ?? false
    }

    init(localeIdentifier: String = "zh-CN") {
        self.recognizer = SFSpeechRecognizer(locale: Locale(identifier: localeIdentifier))
        // Matches 16 kHz, 1-channel, signed 16-bit little-endian PCM emitted by `AudioResampler`.
        self.pcmFormat = AVAudioFormat(
            commonFormat: .pcmFormatInt16,
            sampleRate: 16_000,
            channels: 1,
            interleaved: true
        )!
    }

    static func requestAuthorization() async -> SFSpeechRecognizerAuthorizationStatus {
        await withCheckedContinuation { continuation in
            SFSpeechRecognizer.requestAuthorization { status in
                continuation.resume(returning: status)
            }
        }
    }

    func start() {
        queue.async { [weak self] in
            guard let self, !self.isRunning else { return }
            self.isRunning = true
            self.startNewTaskLocked()
        }
    }

    func stop() {
        queue.async { [weak self] in
            guard let self else { return }
            self.isRunning = false
            self.rolloverGeneration += 1
            self.tearDownTaskLocked()
        }
    }

    /// Feeds raw 16 kHz mono Int16 PCM bytes coming from `IPCServer`.
    func appendPCM16k(_ data: Data) {
        queue.async { [weak self] in
            guard let self, self.isRunning, !data.isEmpty else { return }

            let now = Date()
            if self.request == nil || now.timeIntervalSince(self.sessionStartTime) >= self.maxSessionDuration {
                self.startNewTaskLocked()
            }

            let frameCount = AVAudioFrameCount(data.count / MemoryLayout<Int16>.size)
            guard frameCount > 0,
                  let buffer = AVAudioPCMBuffer(pcmFormat: self.pcmFormat, frameCapacity: frameCount),
                  let channelData = buffer.int16ChannelData else {
                return
            }

            buffer.frameLength = frameCount
            data.withUnsafeBytes { rawPtr in
                guard let base = rawPtr.baseAddress else { return }
                memcpy(channelData[0], base, Int(frameCount) * MemoryLayout<Int16>.size)
            }

            self.request?.append(buffer)
        }
    }

    private func startNewTaskLocked() {
        tearDownTaskLocked()

        guard let recognizer, recognizer.isAvailable else {
            onError?("ระบบถอดเสียงภาษาจีน (zh-CN) ยังไม่พร้อมใช้งานบนอุปกรณ์นี้")
            return
        }

        rolloverGeneration += 1
        let generation = rolloverGeneration

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        req.addsPunctuation = true
        if recognizer.supportsOnDeviceRecognition {
            req.requiresOnDeviceRecognition = true
        }
        req.taskHint = .dictation

        self.request = req
        self.sessionStartTime = Date()
        self.lastTranscript = ""

        self.task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            guard let self else { return }
            self.queue.async {
                guard self.isRunning, generation == self.rolloverGeneration else { return }

                if let result {
                    let fullText = result.bestTranscription.formattedString
                        .trimmingCharacters(in: .whitespacesAndNewlines)
                    let displaySentence = self.extractRecentSentence(from: fullText)

                    if !displaySentence.isEmpty && (displaySentence != self.lastTranscript || result.isFinal) {
                        self.lastTranscript = displaySentence
                        self.onTranscript?(displaySentence, result.isFinal)
                    }

                    if result.isFinal {
                        self.startNewTaskLocked()
                        return
                    }
                }

                if let error {
                    // Error 216/1110 (no speech / cancelled during rollover) are normal during silence or pauses.
                    let nsError = error as NSError
                    let ignorableCodes = [203, 216, 1110, 301]
                    if !ignorableCodes.contains(nsError.code) {
                        self.onError?(error.localizedDescription)
                    }
                    // Restart smoothly after a short delay to continue listening.
                    self.tearDownTaskLocked()
                    self.queue.asyncAfter(deadline: .now() + 0.4) { [weak self] in
                        guard let self, self.isRunning, generation == self.rolloverGeneration else { return }
                        self.startNewTaskLocked()
                    }
                }
            }
        }
    }

    private func tearDownTaskLocked() {
        request?.endAudio()
        request = nil
        task?.cancel()
        task = nil
    }

    /// Keeps subtitle display concise by taking the latest 1-2 clauses when dictation accumulates multiple sentences.
    private func extractRecentSentence(from fullText: String) -> String {
        let separators = CharacterSet(charactersIn: "。！？!?\n")
        let parts = fullText.components(separatedBy: separators)
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        guard let last = parts.last else { return fullText }
        if last.count <= 36 {
            return last
        }
        // Take trailing ~34 characters on a comma boundary if available.
        let commaParts = last.components(separatedBy: CharacterSet(charactersIn: "，,"))
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        if let tail = commaParts.last, tail.count >= 6 {
            return tail
        }
        return String(last.suffix(34))
    }
}
