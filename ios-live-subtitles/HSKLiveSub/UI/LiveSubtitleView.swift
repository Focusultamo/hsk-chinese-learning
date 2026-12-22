import Speech
import SwiftUI

/// Primary Live Subtitle Companion screen optimized for iPad Full-Screen, Split View, and Stage Manager.
struct LiveSubtitleView: View {
    @ObservedObject var coordinator: SubtitlePipelineCoordinator
    @ObservedObject var settings: AppSettingsStore
    @ObservedObject var studyStore: SavedStudyStore
    @ObservedObject var pipManager: PiPSubtitleManager
    @ObservedObject var speaker: ChineseSpeaker

    @State private var selectedWord: String?
    @State private var selectedWordEnglish: String = ""
    @State private var isTranslatingWord = false
    @State private var toastMessage: String?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    controlBarCard
                    permissionOrErrorBanner
                    activeSubtitleCard
                    tappableWordsCard
                    historySection
                }
                .padding(16)
            }
            .navigationTitle("HSK Live Subtitles")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button {
                        coordinator.toggleDemoPlayback()
                    } label: {
                        Label(
                            coordinator.isDemoRunning ? "หยุดจำลอง" : "ลองซับจำลอง",
                            systemImage: coordinator.isDemoRunning ? "stop.circle.fill" : "play.circle"
                        )
                    }
                    .tint(coordinator.isDemoRunning ? HSKTheme.seal : HSKTheme.ink)

                    Button {
                        coordinator.clearHistory()
                    } label: {
                        Image(systemName: "trash")
                    }
                    .disabled(coordinator.transcriptHistory.isEmpty && coordinator.activeSubtitle == nil)
                }
            }
            .overlay(alignment: .bottom) {
                if let toast = toastMessage {
                    Text(toast)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)
                        .background(HSKTheme.jade, in: Capsule())
                        .shadow(radius: 8)
                        .padding(.bottom, 16)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
        }
    }

    // MARK: - Top Control Card

    private var controlBarCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 10) {
                Circle()
                    .fill(coordinator.isBroadcastConnected ? HSKTheme.jade : (coordinator.isDemoRunning ? HSKTheme.ochre : Color.secondary.opacity(0.5)))
                    .frame(width: 10, height: 10)
                Text(coordinator.statusBanner)
                    .font(.subheadline.weight(.semibold))
                Spacer()
                if coordinator.isBroadcastConnected {
                    Text("เสียง \(coordinator.audioPacketsReceived) · OCR \(coordinator.ocrFramesReceived)")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(.secondary)
                }
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) {
                    BroadcastPickerButton(isConnected: coordinator.isBroadcastConnected)
                        .frame(height: 44)
                    pipActionButton
                }
                VStack(spacing: 10) {
                    BroadcastPickerButton(isConnected: coordinator.isBroadcastConnected)
                        .frame(height: 44)
                    pipActionButton
                        .frame(maxWidth: .infinity)
                }
            }

            // Quick display toggles
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    quickToggleChip(title: "พินอิน", isOn: $settings.showPinyin)
                    quickToggleChip(title: "คำแปลอังกฤษ", isOn: $settings.showEnglish)
                    quickToggleChip(title: "สีวรรณยุกต์", isOn: $settings.toneColors)
                    quickToggleChip(
                        title: "OCR หน้าจอ",
                        isOn: Binding(
                            get: { settings.captureSettings.enableScreenOCR },
                            set: { settings.captureSettings.enableScreenOCR = $0 }
                        )
                    )
                    quickToggleChip(
                        title: "ฟังเสียงแอป",
                        isOn: Binding(
                            get: { settings.captureSettings.enableAudioASR },
                            set: { settings.captureSettings.enableAudioASR = $0 }
                        )
                    )
                }
            }
        }
        .padding(14)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 16))
    }

    private var pipActionButton: some View {
        Button {
            pipManager.togglePiP()
        } label: {
            Label(
                pipManager.isPiPActive ? "ปิดแถบซับลอย (PiP)" : "เปิดแถบซับลอย (PiP)",
                systemImage: pipManager.isPiPActive ? "pip.exit" : "pip.enter"
            )
            .font(.subheadline.weight(.semibold))
            .frame(height: 44)
            .padding(.horizontal, 14)
        }
        .buttonStyle(.borderedProminent)
        .tint(pipManager.isPiPActive ? HSKTheme.ochre : HSKTheme.ink)
    }

    private func quickToggleChip(title: String, isOn: Binding<Bool>) -> some View {
        Button {
            isOn.wrappedValue.toggle()
        } label: {
            Text(title)
                .font(.caption.weight(.semibold))
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(
                    isOn.wrappedValue ? HSKTheme.seal.opacity(0.16) : Color.secondary.opacity(0.12),
                    in: Capsule()
                )
                .foregroundStyle(isOn.wrappedValue ? HSKTheme.seal : .secondary)
        }
        .buttonStyle(.plain)
    }

    // MARK: - Permission / Error Banner

    @ViewBuilder
    private var permissionOrErrorBanner: some View {
        if coordinator.speechAuthStatus != .authorized {
            HStack(spacing: 12) {
                Image(systemName: "waveform.badge.exclamationmark")
                    .foregroundStyle(HSKTheme.ochre)
                VStack(alignment: .leading, spacing: 2) {
                    Text("อนุญาตการรู้จำเสียงพูดภาษาจีน (Speech Recognition)")
                        .font(.subheadline.weight(.semibold))
                    Text("เพื่อให้แอปถอดเสียงคลิป Douyin แบบออฟไลน์ในเครื่องได้")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Button("อนุญาต") {
                    Task { await coordinator.requestSpeechPermission() }
                }
                .buttonStyle(.borderedProminent)
                .tint(HSKTheme.seal)
            }
            .padding(12)
            .background(HSKTheme.ochre.opacity(0.12), in: RoundedRectangle(cornerRadius: 14))
        }

        if let error = coordinator.lastError ?? pipManager.pipErrorMessage {
            HStack(spacing: 10) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .foregroundStyle(HSKTheme.seal)
                Text(error)
                    .font(.caption)
                Spacer()
            }
            .padding(10)
            .background(HSKTheme.seal.opacity(0.12), in: RoundedRectangle(cornerRadius: 12))
        }
    }

    // MARK: - Active 3-Line Subtitle Stage & PiP Host

    private var activeSubtitleCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("ซับปัจจุบัน (3 บรรทัด)")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.secondary)
                if let entry = coordinator.activeSubtitle {
                    Text(entry.source.badgeTitle)
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(HSKTheme.jade.opacity(0.16), in: Capsule())
                        .foregroundStyle(HSKTheme.jade)
                }
                if coordinator.isTranslating {
                    ProgressView()
                        .controlSize(.mini)
                }
                Spacer()
                if let entry = coordinator.activeSubtitle {
                    Button {
                        speaker.speak(entry.chinese)
                    } label: {
                        Image(systemName: "speaker.wave.2.fill")
                    }
                    .buttonStyle(.bordered)

                    let alreadySaved = studyStore.isSaved(entry.chinese)
                    Button {
                        studyStore.saveSubtitle(entry)
                        showToast("บันทึกประโยคเข้าคลังแล้ว")
                    } label: {
                        Label(
                            alreadySaved ? "บันทึกแล้ว" : "บันทึกประโยค",
                            systemImage: alreadySaved ? "star.fill" : "star"
                        )
                        .font(.caption.weight(.semibold))
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(alreadySaved ? HSKTheme.jade : HSKTheme.seal)
                }
            }

            // Live PiP Host Layer (also acts as crisp live preview of the exact floating PiP bar!)
            PiPHostPreviewView(pipManager: pipManager)
                .aspectRatio(960.0 / 270.0, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .overlay(
                    RoundedRectangle(cornerRadius: 14)
                        .stroke(Color.secondary.opacity(0.25), lineWidth: 1)
                )

            if let entry = coordinator.activeSubtitle {
                VStack(alignment: .leading, spacing: 6) {
                    Text(entry.chinese)
                        .font(.title2.weight(.bold))
                        .textSelection(.enabled)

                    if settings.showPinyin && !entry.pinyin.isEmpty {
                        TonePinyinText(
                            pinyin: entry.pinyin,
                            toneColors: settings.toneColors,
                            font: .headline
                        )
                    }

                    if settings.showEnglish {
                        Text(entry.english.isEmpty ? "กำลังรอคำแปล..." : entry.english)
                            .font(.body)
                            .foregroundStyle(.secondary)
                            .textSelection(.enabled)
                    }
                }
                .padding(.top, 4)
            } else {
                Text("ขั้นตอนใช้งาน: 1) กด \"เริ่มฟังเสียง/หน้าจอ Douyin\"  2) กด \"เปิดแถบซับลอย (PiP)\" หรือเปิดแบบ Split View  3) เปิดแอป Douyin ได้เลย")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(16)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
    }

    // MARK: - Interactive Word Breakdown & Instant Word Saving

    @ViewBuilder
    private var tappableWordsCard: some View {
        if let entry = coordinator.activeSubtitle, !entry.chinese.isEmpty {
            let words = coordinator.segmentChineseWords(entry.chinese)
            VStack(alignment: .leading, spacing: 10) {
                Text("แตะคำศัพท์เพื่อแปลและบันทึกทีละคำ")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.secondary)

                if !entry.keywords.isEmpty {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(entry.keywords) { kw in
                                Button {
                                    studyStore.saveWord(
                                        zh: kw.zh,
                                        pinyin: kw.pinyin,
                                        english: kw.en,
                                        contextSentence: entry.chinese
                                    )
                                    showToast("บันทึกคำว่า \(kw.zh) แล้ว")
                                } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        HStack(spacing: 4) {
                                            Text(kw.zh).font(.subheadline.weight(.bold))
                                            Image(systemName: studyStore.isSaved(kw.zh) ? "checkmark.circle.fill" : "plus.circle")
                                                .font(.caption)
                                        }
                                        Text(kw.pinyin).font(.caption2).foregroundStyle(.secondary)
                                        Text(kw.en).font(.caption2).lineLimit(1)
                                    }
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 7)
                                    .background(HSKTheme.jade.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
                                    .foregroundStyle(.primary)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }

                // NLTokenizer clickable chips for every word in the subtitle
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(Array(words.enumerated()), id: \.offset) { _, word in
                            Button {
                                inspectWord(word)
                            } label: {
                                Text(word)
                                    .font(.subheadline.weight(.medium))
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 6)
                                    .background(
                                        selectedWord == word ? HSKTheme.seal.opacity(0.20) : Color(.tertiarySystemFill),
                                        in: Capsule()
                                    )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }

                if let word = selectedWord {
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 2) {
                            HStack(spacing: 6) {
                                Text(word).font(.headline)
                                TonePinyinText(
                                    pinyin: PinyinConverter.toPinyin(word),
                                    toneColors: settings.toneColors,
                                    font: .subheadline
                                )
                            }
                            if isTranslatingWord {
                                Text("กำลังแปลคำนี้...").font(.caption).foregroundStyle(.secondary)
                            } else if !selectedWordEnglish.isEmpty {
                                Text(selectedWordEnglish).font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                        Spacer()
                        Button {
                            speaker.speak(word)
                        } label: {
                            Image(systemName: "speaker.wave.2")
                        }
                        .buttonStyle(.bordered)

                        Button {
                            studyStore.saveWord(
                                zh: word,
                                english: selectedWordEnglish,
                                contextSentence: entry.chinese
                            )
                            showToast("บันทึกคำว่า \(word) แล้ว")
                        } label: {
                            Label("เซฟคำ", systemImage: "star.fill")
                                .font(.caption.weight(.semibold))
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(HSKTheme.jade)
                    }
                    .padding(10)
                    .background(Color(.tertiarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12))
                }
            }
            .padding(14)
            .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
        }
    }

    // MARK: - Scrolling Transcript History

    private var historySection: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("ประวัติซับล่าสุด (\(coordinator.transcriptHistory.count))")
                    .font(.headline)
                Spacer()
            }

            if coordinator.transcriptHistory.isEmpty {
                Text("ยังไม่มีประวัติซับในเซสชันนี้")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.vertical, 24)
            } else {
                LazyVStack(spacing: 10) {
                    ForEach(coordinator.transcriptHistory) { item in
                        historyRow(item)
                    }
                }
            }
        }
    }

    private func historyRow(_ item: SubtitleEntry) -> some View {
        let isSaved = studyStore.isSaved(item.chinese)
        return HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(item.chinese)
                        .font(.body.weight(.semibold))
                    Spacer(minLength: 4)
                    Text(item.source.badgeTitle)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(.secondary)
                }
                if settings.showPinyin && !item.pinyin.isEmpty {
                    TonePinyinText(
                        pinyin: item.pinyin,
                        toneColors: settings.toneColors,
                        font: .subheadline
                    )
                }
                if settings.showEnglish && !item.english.isEmpty {
                    Text(item.english)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }

            VStack(spacing: 8) {
                Button {
                    speaker.speak(item.chinese)
                } label: {
                    Image(systemName: "speaker.wave.2")
                        .frame(width: 30, height: 30)
                }
                .buttonStyle(.bordered)

                Button {
                    studyStore.saveSubtitle(item)
                    showToast("บันทึกประโยคเข้าคลังแล้ว")
                } label: {
                    Image(systemName: isSaved ? "star.fill" : "star")
                        .frame(width: 30, height: 30)
                }
                .buttonStyle(.borderedProminent)
                .tint(isSaved ? HSKTheme.jade : HSKTheme.seal)
            }
        }
        .padding(12)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14))
    }

    // MARK: - Helpers

    private func inspectWord(_ word: String) {
        selectedWord = word
        selectedWordEnglish = ""
        isTranslatingWord = settings.provider != .pinyinOnly
        guard settings.provider != .pinyinOnly else { return }

        Task {
            let translated = await coordinator.translateSingleWord(word)
            if selectedWord == word {
                selectedWordEnglish = translated
                isTranslatingWord = false
            }
        }
    }

    private func showToast(_ message: String) {
        withAnimation {
            toastMessage = message
        }
        Task {
            try? await Task.sleep(nanoseconds: 1_800_000_000)
            withAnimation {
                if toastMessage == message {
                    toastMessage = nil
                }
            }
        }
    }
}
