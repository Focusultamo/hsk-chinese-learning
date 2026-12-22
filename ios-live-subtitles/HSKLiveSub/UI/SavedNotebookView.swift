import SwiftUI

/// Saved Douyin sentences & vocabulary notebook with built-in Flashcard review
/// and 1-tap export/sync to `HSK 1-6 Standard Course Studio` web app.
struct SavedNotebookView: View {
    @ObservedObject var studyStore: SavedStudyStore
    @ObservedObject var settings: AppSettingsStore
    @ObservedObject var speaker: ChineseSpeaker

    @Environment(\.openURL) private var openURL

    @State private var searchText = ""
    @State private var filterMode: FilterMode = .all
    @State private var showFlashcards = false
    @State private var showAddSheet = false
    @State private var showExportAlert = false
    @State private var exportAlertMessage = ""

    enum FilterMode: String, CaseIterable, Identifiable {
        case all = "ทั้งหมด"
        case sentence = "ประโยค"
        case word = "คำศัพท์"
        case unmastered = "ยังไม่จำ"
        var id: String { rawValue }
    }

    private var filteredItems: [SavedStudyItem] {
        studyStore.items.filter { item in
            switch filterMode {
            case .all: break
            case .sentence: if item.kind != .sentence { return false }
            case .word: if item.kind != .word { return false }
            case .unmastered: if item.mastered { return false }
            }
            let q = searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if q.isEmpty { return true }
            return item.zh.lowercased().contains(q)
                || item.pinyin.lowercased().contains(q)
                || item.en.lowercased().contains(q)
                || item.note.lowercased().contains(q)
        }
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                if showFlashcards {
                    SavedFlashcardsView(
                        items: filteredItems,
                        toneColors: settings.toneColors,
                        speaker: speaker,
                        onToggleMastered: { studyStore.toggleMastered(id: $0) }
                    )
                } else {
                    listContent
                }
            }
            .navigationTitle("คลังที่บันทึก (\(studyStore.items.count))")
            .searchable(text: $searchText, prompt: "ค้นหาคำจีน พินอิน หรือคำแปลอังกฤษ...")
            .toolbar {
                ToolbarItemGroup(placement: .topBarLeading) {
                    Button {
                        showFlashcards.toggle()
                    } label: {
                        Label(
                            showFlashcards ? "ดูแบบรายการ" : "บัตรคำ (Flashcards)",
                            systemImage: showFlashcards ? "list.bullet" : "rectangle.on.rectangle.angled"
                        )
                    }
                    .disabled(filteredItems.isEmpty)
                }

                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button {
                        syncToHSKStudioWeb()
                    } label: {
                        Label("เปิดใน HSK Studio", systemImage: "safari")
                    }
                    .disabled(studyStore.items.isEmpty)

                    if let exportURL = makeTemporaryExportFileURL() {
                        ShareLink(
                            item: exportURL,
                            preview: SharePreview("hsk_douyin_saved.json")
                        ) {
                            Image(systemName: "square.and.arrow.up")
                        }
                    }

                    Button {
                        showAddSheet = true
                    } label: {
                        Image(systemName: "plus")
                    }
                }
            }
            .sheet(isPresented: $showAddSheet) {
                ManualAddStudyItemSheet { zh, py, en, note, kind in
                    let item = SavedStudyItem(
                        zh: zh.trimmingCharacters(in: .whitespacesAndNewlines),
                        pinyin: py.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                            ? PinyinConverter.toPinyin(zh)
                            : py.trimmingCharacters(in: .whitespacesAndNewlines),
                        en: en.trimmingCharacters(in: .whitespacesAndNewlines),
                        note: note.trimmingCharacters(in: .whitespacesAndNewlines),
                        source: "เพิ่มเอง",
                        kind: kind
                    )
                    studyStore.saveManualItem(item)
                }
            }
            .alert("ซิงก์ไปยัง HSK 1–6 Studio", isPresented: $showExportAlert) {
                Button("ตกลง", role: .cancel) {}
            } message: {
                Text(exportAlertMessage)
            }
        }
    }

    private var listContent: some View {
        List {
            Section {
                Picker("กรอง", selection: $filterMode) {
                    ForEach(FilterMode.allCases) { mode in
                        Text(mode.rawValue).tag(mode)
                    }
                }
                .pickerStyle(.segmented)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0))
            }

            if filteredItems.isEmpty {
                ContentUnavailableView(
                    "ยังไม่มีซับหรือคำศัพท์ที่บันทึก",
                    systemImage: "star.slash",
                    description: Text("แตะปุ่มดาว ⭐ ในหน้าซับสดเพื่อเก็บประโยคจาก Douyin ไว้ทบทวนและซิงก์เข้า HSK Studio")
                )
            } else {
                ForEach(filteredItems) { item in
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(alignment: .top) {
                            Text(item.zh)
                                .font(.title3.weight(.bold))
                            Spacer()
                            Text(item.kind == .word ? "คำศัพท์" : "ประโยค")
                                .font(.caption2.weight(.semibold))
                                .padding(.horizontal, 8)
                                .padding(.vertical, 3)
                                .background(
                                    (item.kind == .word ? HSKTheme.ink : HSKTheme.seal).opacity(0.14),
                                    in: Capsule()
                                )
                                .foregroundStyle(item.kind == .word ? HSKTheme.ink : HSKTheme.seal)
                        }

                        if !item.pinyin.isEmpty {
                            TonePinyinText(
                                pinyin: item.pinyin,
                                toneColors: settings.toneColors,
                                font: .subheadline
                            )
                        }

                        if !item.en.isEmpty {
                            Text(item.en)
                                .font(.body)
                                .foregroundStyle(.secondary)
                        }

                        if !item.note.isEmpty {
                            Text(item.note)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }

                        HStack(spacing: 12) {
                            Text(item.source)
                                .font(.caption2)
                                .foregroundStyle(.tertiary)
                            Spacer()
                            Button {
                                speaker.speak(item.zh)
                            } label: {
                                Label("ฟังเสียง", systemImage: "speaker.wave.2")
                                    .font(.caption)
                            }
                            .buttonStyle(.bordered)

                            Button {
                                studyStore.toggleMastered(id: item.id)
                            } label: {
                                Label(
                                    item.mastered ? "จำได้แล้ว" : "ยังไม่จำ",
                                    systemImage: item.mastered ? "checkmark.circle.fill" : "circle"
                                )
                                .font(.caption.weight(.semibold))
                            }
                            .buttonStyle(.borderedProminent)
                            .tint(item.mastered ? HSKTheme.jade : .gray)
                        }
                        .padding(.top, 4)
                    }
                    .padding(.vertical, 4)
                    .swipeActions(edge: .trailing) {
                        Button(role: .destructive) {
                            studyStore.delete(id: item.id)
                        } label: {
                            Label("ลบ", systemImage: "trash")
                        }
                    }
                }
            }
        }
    }

    private func syncToHSKStudioWeb() {
        // Keep URL hash compact (up to 40 newest items per direct URL tap; use JSON Share for larger backups).
        let payload = studyStore.exportPayload(onlyRecentCount: 40)
        guard let url = payload.makeWebImportURL() else {
            exportAlertMessage = "ไม่สามารถสร้างลิงก์ซิงก์ได้ ลองใช้ปุ่มแชร์ไฟล์ JSON แทน"
            showExportAlert = true
            return
        }
        openURL(url)
    }

    private func makeTemporaryExportFileURL() -> URL? {
        guard !studyStore.items.isEmpty, let data = studyStore.exportJSONData() else { return nil }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("hsk_douyin_saved.json")
        try? data.write(to: url, options: .atomic)
        return url
    }
}

private struct SavedFlashcardsView: View {
    let items: [SavedStudyItem]
    let toneColors: Bool
    @ObservedObject var speaker: ChineseSpeaker
    let onToggleMastered: (String) -> Void

    @State private var index = 0
    @State private var flipped = false

    var body: some View {
        VStack(spacing: 20) {
            if items.isEmpty {
                Text("ไม่มีบัตรคำสำหรับทบทวน")
                    .foregroundStyle(.secondary)
            } else {
                let safeIdx = min(index, items.count - 1)
                let item = items[safeIdx]

                Text("บัตรคำที่ \(safeIdx + 1) / \(items.count)")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.secondary)

                VStack(spacing: 16) {
                    Text(item.zh)
                        .font(.system(size: 36, weight: .bold))
                        .multilineTextAlignment(.center)

                    if flipped {
                        TonePinyinText(
                            pinyin: item.pinyin,
                            toneColors: toneColors,
                            font: .title3
                        )
                        .multilineTextAlignment(.center)

                        Text(item.en.isEmpty ? "(ไม่มีคำแปลอังกฤษ)" : item.en)
                            .font(.title3)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)

                        if !item.note.isEmpty {
                            Text(item.note)
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                    } else {
                        Text("แตะที่การ์ดเพื่อดูพินอินและคำแปลอังกฤษ")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(28)
                .frame(maxWidth: 640, minHeight: 280)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 22))
                .onTapGesture {
                    withAnimation(.spring(duration: 0.25)) {
                        flipped.toggle()
                    }
                }

                HStack(spacing: 14) {
                    Button {
                        index = (safeIdx - 1 + items.count) % items.count
                        flipped = false
                    } label: {
                        Label("ก่อนหน้า", systemImage: "chevron.left")
                    }
                    .buttonStyle(.bordered)

                    Button {
                        speaker.speak(item.zh)
                    } label: {
                        Label("ฟังเสียง", systemImage: "speaker.wave.2.fill")
                    }
                    .buttonStyle(.bordered)

                    Button {
                        onToggleMastered(item.id)
                    } label: {
                        Label(
                            item.mastered ? "จำได้แล้ว" : "ทำเครื่องหมายจำได้",
                            systemImage: item.mastered ? "checkmark.circle.fill" : "circle"
                        )
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(item.mastered ? HSKTheme.jade : HSKTheme.seal)

                    Button {
                        index = (safeIdx + 1) % items.count
                        flipped = false
                    } label: {
                        Label("ถัดไป", systemImage: "chevron.right")
                    }
                    .buttonStyle(.bordered)
                }
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct ManualAddStudyItemSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var zh = ""
    @State private var pinyin = ""
    @State private var english = ""
    @State private var note = ""
    @State private var kind: SavedItemKind = .sentence

    let onSave: (String, String, String, String, SavedItemKind) -> Void

    var body: some View {
        NavigationStack {
            Form {
                Section("ข้อความภาษาจีน") {
                    TextField("เช่น 家人们谁懂啊", text: $zh)
                    TextField("พินอิน (เว้นว่างให้แปลงอัตโนมัติ)", text: $pinyin)
                    TextField("คำแปลภาษาอังกฤษ", text: $english)
                    TextField("โน้ตเพิ่มเติม (ไม่บังคับ)", text: $note)
                    Picker("ประเภท", selection: $kind) {
                        Text("ประโยค").tag(SavedItemKind.sentence)
                        Text("คำศัพท์").tag(SavedItemKind.word)
                    }
                    .pickerStyle(.segmented)
                }
            }
            .navigationTitle("เพิ่มคำศัพท์ / ประโยค")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("ยกเลิก") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("บันทึก") {
                        onSave(zh, pinyin, english, note, kind)
                        dismiss()
                    }
                    .disabled(zh.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}
