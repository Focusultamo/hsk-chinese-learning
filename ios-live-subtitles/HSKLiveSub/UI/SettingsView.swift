import Speech
import SwiftUI

/// Settings screen for Translation API (Hybrid mode), OCR crop region presets,
/// on-device ASR configuration, and App Group diagnostics.
struct SettingsView: View {
    @ObservedObject var settings: AppSettingsStore
    @ObservedObject var coordinator: SubtitlePipelineCoordinator

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("ระบบแปลภาษา (Hybrid API)", selection: Binding(
                        get: { settings.provider },
                        set: { settings.applyProviderPreset($0) }
                    )) {
                        ForEach(TranslationProvider.allCases) { provider in
                            Text(provider.displayName).tag(provider)
                        }
                    }

                    if settings.provider != .pinyinOnly {
                        SecureField("API Key (เก็บเข้ารหัสใน iOS Keychain)", text: $settings.apiKey)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()

                        TextField("Model Name", text: $settings.model)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()

                        if settings.provider == .gemini {
                            HStack(spacing: 8) {
                                Text("รุ่นแนะนำ:").font(.caption).foregroundStyle(.secondary)
                                presetModelButton("gemini-2.5-flash-lite")
                                presetModelButton("gemini-2.5-flash")
                            }
                        } else if settings.provider == .openAICompatible {
                            TextField("Base URL (เช่น https://api.openai.com/v1)", text: $settings.customBaseURL)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .keyboardType(.URL)

                            HStack(spacing: 8) {
                                Text("ตัวอย่าง:").font(.caption).foregroundStyle(.secondary)
                                Button("OpenAI") {
                                    settings.customBaseURL = "https://api.openai.com/v1"
                                    settings.model = "gpt-4o-mini"
                                }
                                .buttonStyle(.bordered)
                                .font(.caption)

                                Button("DeepSeek") {
                                    settings.customBaseURL = "https://api.deepseek.com/v1"
                                    settings.model = "deepseek-chat"
                                }
                                .buttonStyle(.bordered)
                                .font(.caption)
                            }
                        }

                        Toggle("สกัดคำศัพท์เด่น / ศัพท์สแลงอัตโนมัติ", isOn: $settings.extractKeywords)
                    }
                } header: {
                    Text("การแปลภาษาอังกฤษ (ส่งเฉพาะข้อความ · ประหยัดและเร็ว)")
                } footer: {
                    Text("เสียงและภาพถูกถอดเป็นข้อความจีนแบบออฟไลน์บน iPad ก่อน แล้วจึงส่งเฉพาะประโยคภาษาจีนสั้นๆ ไปแปล จึงประหยัดค่า API มาก และมีแคชในเครื่องกันแปลซ้ำเวลาคลิป Douyin วนลูป")
                }

                Section {
                    Toggle("อ่านซับจีนบนหน้าจอ (Apple Vision OCR)", isOn: Binding(
                        get: { settings.captureSettings.enableScreenOCR },
                        set: { settings.captureSettings.enableScreenOCR = $0 }
                    ))
                    Toggle("ฟังเสียงพูดภาษาจีนในเครื่อง (On-Device ASR)", isOn: Binding(
                        get: { settings.captureSettings.enableAudioASR },
                        set: { settings.captureSettings.enableAudioASR = $0 }
                    ))

                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text("ขอบเขตตำแหน่งซับ OCR บนจอ")
                                .font(.subheadline)
                            Spacer()
                            Text("\(Int(settings.captureSettings.ocrRegionTopRatio * 100))% – \(Int(settings.captureSettings.ocrRegionBottomRatio * 100))%")
                                .font(.caption.monospacedDigit())
                                .foregroundStyle(.secondary)
                        }

                        HStack(spacing: 8) {
                            ocrPresetButton("Douyin แนวตั้ง", top: 0.56, bottom: 0.88)
                            ocrPresetButton("YouTube/Bilibili", top: 0.72, bottom: 0.96)
                            ocrPresetButton("ครึ่งล่างทั้งหมด", top: 0.50, bottom: 0.94)
                        }

                        VStack(alignment: .leading, spacing: 4) {
                            Text("ขอบบน: \(Int(settings.captureSettings.ocrRegionTopRatio * 100))%")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                            Slider(
                                value: Binding(
                                    get: { settings.captureSettings.ocrRegionTopRatio },
                                    set: { newVal in
                                        settings.captureSettings.ocrRegionTopRatio = min(newVal, settings.captureSettings.ocrRegionBottomRatio - 0.08)
                                    }
                                ),
                                in: 0.15...0.85
                            )

                            Text("ขอบล่าง: \(Int(settings.captureSettings.ocrRegionBottomRatio * 100))%")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                            Slider(
                                value: Binding(
                                    get: { settings.captureSettings.ocrRegionBottomRatio },
                                    set: { newVal in
                                        settings.captureSettings.ocrRegionBottomRatio = max(newVal, settings.captureSettings.ocrRegionTopRatio + 0.08)
                                    }
                                ),
                                in: 0.25...0.98
                            )
                        }
                    }

                    Stepper(
                        "ความถี่สแกน OCR: ทุก \(settings.captureSettings.ocrIntervalMs) ms",
                        value: Binding(
                            get: { settings.captureSettings.ocrIntervalMs },
                            set: { settings.captureSettings.ocrIntervalMs = $0 }
                        ),
                        in: 450...1600,
                        step: 150
                    )
                } header: {
                    Text("โหมดดักจับ Douyin (OCR + เสียง)")
                } footer: {
                    Text("เมื่อเปิดทั้ง OCR และเสียง ระบบจะเลือกใช้ซับที่อ่านจากภาพก่อน (แม่นกว่าแม้มีเพลงคลอดัง) และสลับไปใช้เสียงพูดอัตโนมัติในคลิปที่ไม่มีซับฝัง")
                }

                Section("การแสดงผลซับ 3 บรรทัด") {
                    Toggle("แสดงพินอิน (Pinyin)", isOn: $settings.showPinyin)
                    Toggle("แยกสีวรรณยุกต์พินอิน (1–4)", isOn: $settings.toneColors)
                    Toggle("แสดงคำแปลภาษาอังกฤษ", isOn: $settings.showEnglish)
                }

                Section("สถานะระบบ & App Group") {
                    LabeledContent("On-Device Speech (zh-CN)") {
                        Text(coordinator.supportsOnDeviceASR ? "รองรับออฟไลน์ ✓" : "ใช้โหมดมาตรฐาน")
                            .foregroundStyle(coordinator.supportsOnDeviceASR ? HSKTheme.jade : .secondary)
                    }
                    LabeledContent("สิทธิ์ Speech Recognition") {
                        Text(authStatusText(coordinator.speechAuthStatus))
                            .foregroundStyle(coordinator.speechAuthStatus == .authorized ? HSKTheme.jade : HSKTheme.ochre)
                    }
                    LabeledContent("App Group ID") {
                        Text(AppGroupConfig.appGroupID)
                            .font(.caption.monospaced())
                            .foregroundStyle(.secondary)
                    }
                    LabeledContent("ช่องทางเชื่อมต่อ Extension") {
                        Text(AppGroupConfig.containerURL != nil
                             ? "App Group + Loopback ✓"
                             : "Loopback อัตโนมัติ (:\(AppGroupConfig.fallbackLoopbackPort)) ✓")
                            .foregroundStyle(HSKTheme.jade)
                    }
                }
            }
            .navigationTitle("ตั้งค่า")
        }
    }

    private func presetModelButton(_ modelName: String) -> some View {
        Button(modelName) {
            settings.model = modelName
        }
        .buttonStyle(.bordered)
        .font(.caption)
    }

    private func ocrPresetButton(_ title: String, top: Double, bottom: Double) -> some View {
        Button(title) {
            settings.captureSettings.ocrRegionTopRatio = top
            settings.captureSettings.ocrRegionBottomRatio = bottom
        }
        .buttonStyle(.bordered)
        .font(.caption)
    }

    private func authStatusText(_ status: SFSpeechRecognizerAuthorizationStatus) -> String {
        switch status {
        case .authorized: return "อนุญาตแล้ว ✓"
        case .denied: return "ถูกปฏิเสธ"
        case .restricted: return "ถูกจำกัด"
        case .notDetermined: return "ยังไม่ขอสิทธิ์"
        @unknown default: return "ไม่ทราบสถานะ"
        }
    }
}
