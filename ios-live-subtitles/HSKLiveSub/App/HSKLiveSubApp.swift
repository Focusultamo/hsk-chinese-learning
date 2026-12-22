import Combine
import SwiftUI

@main
struct HSKLiveSubApp: App {
    @StateObject private var appContainer = AppContainer()

    var body: some Scene {
        WindowGroup {
            RootTabView(container: appContainer)
                .tint(HSKTheme.seal)
        }
    }
}

/// Holds shared app-lifetime services and bridges subtitle/settings updates straight into the PiP banner.
@MainActor
final class AppContainer: ObservableObject {
    let settings: AppSettingsStore
    let studyStore: SavedStudyStore
    let coordinator: SubtitlePipelineCoordinator
    let pipManager: PiPSubtitleManager
    let speaker: ChineseSpeaker

    private var cancellables: Set<AnyCancellable> = []

    init() {
        let settings = AppSettingsStore()
        let studyStore = SavedStudyStore()
        let coordinator = SubtitlePipelineCoordinator(settings: settings, studyStore: studyStore)
        let pipManager = PiPSubtitleManager()
        let speaker = ChineseSpeaker()

        self.settings = settings
        self.studyStore = studyStore
        self.coordinator = coordinator
        self.pipManager = pipManager
        self.speaker = speaker

        coordinator.onActiveSubtitleRendered = { [weak pipManager, weak settings] entry in
            guard let pipManager, let settings else { return }
            pipManager.update(
                entry: entry,
                showPinyin: settings.showPinyin,
                showEnglish: settings.showEnglish,
                toneColors: settings.toneColors
            )
        }

        // Re-render PiP frame immediately whenever display toggles change.
        Publishers.CombineLatest3(settings.$showPinyin, settings.$showEnglish, settings.$toneColors)
            .sink { [weak pipManager, weak coordinator] showPy, showEn, tones in
                pipManager?.update(
                    entry: coordinator?.activeSubtitle,
                    showPinyin: showPy,
                    showEnglish: showEn,
                    toneColors: tones
                )
            }
            .store(in: &cancellables)
    }
}

struct RootTabView: View {
    @ObservedObject var container: AppContainer

    var body: some View {
        TabView {
            LiveSubtitleView(
                coordinator: container.coordinator,
                settings: container.settings,
                studyStore: container.studyStore,
                pipManager: container.pipManager,
                speaker: container.speaker
            )
            .tabItem {
                Label("ซับสด", systemImage: "captions.bubble.fill")
            }

            SavedNotebookView(
                studyStore: container.studyStore,
                settings: container.settings,
                speaker: container.speaker
            )
            .tabItem {
                Label("คลังที่บันทึก", systemImage: "star.fill")
            }
            .badge(container.studyStore.items.count)

            SettingsView(
                settings: container.settings,
                coordinator: container.coordinator
            )
            .tabItem {
                Label("ตั้งค่า", systemImage: "slider.horizontal.3")
            }
        }
    }
}
