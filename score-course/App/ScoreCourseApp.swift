import SwiftUI
import UserNotifications

@main
struct ScoreCourseApp: App {
    @StateObject private var model = AppModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            HomeView()
                .environmentObject(model)
                .tint(Theme.blue)
        }
        .onChange(of: scenePhase) { phase in
            if phase == .active { model.refreshPermission() }
        }
    }
}
