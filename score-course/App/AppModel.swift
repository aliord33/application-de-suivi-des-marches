import ScoreCore
import SwiftUI
import UserNotifications

@MainActor
final class AppModel: NSObject, ObservableObject {
    @Published var settings: RideSettings {
        didSet { if settings != oldValue { store.settings = settings } }
    }
    @Published private(set) var history: [RideRecord]
    @Published private(set) var measures: [TripMeasure]
    @Published private(set) var isReading = false
    @Published private(set) var notificationsAllowed = true

    private let store: SharedStore

    override init() {
        let store = SharedStore()
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-demo") { Demo.fill(store) }
        #endif
        self.store = store
        settings = store.settings
        history = store.history
        measures = store.measures
        super.init()
        UNUserNotificationCenter.current().delegate = self
    }

    /// L'extension écrit depuis un autre processus : on relit le stockage tant que l'écran est visible.
    func watchStore() async {
        while !Task.isCancelled {
            let newHistory = store.history
            if newHistory != history { history = newHistory }
            let reading = store.isReading(at: Date())
            if reading != isReading { isReading = reading }
            try? await Task.sleep(nanoseconds: 1_000_000_000)
        }
    }

    func setActualTripMinutes(_ minutes: Int, for record: RideRecord) {
        store.setActualTripMinutes(minutes, for: record)
        measures = store.measures
    }

    func refreshPermission() {
        Task {
            let status = await UNUserNotificationCenter.current().notificationSettings()
            notificationsAllowed = status.authorizationStatus == .authorized && status.alertSetting == .enabled
        }
    }

    func requestNotifications() {
        Task {
            let center = UNUserNotificationCenter.current()
            if await center.notificationSettings().authorizationStatus == .notDetermined {
                _ = try? await center.requestAuthorization(options: [.alert])
            } else if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
                await UIApplication.shared.open(url)
            }
            refreshPermission()
        }
    }

    /// Affiche une course d'exemple, sans l'ajouter à l'historique.
    func testBanner() {
        let offer = RideOffer(price: 14.20, pickup: Leg(minutes: 3, km: 1.2), trip: Leg(minutes: nil, km: 6.4), isNetOfFees: true)
        BannerNotifier.show(BannerContent(score: ProfitCalculator.calculate(offer, settings: settings)))
    }
}

extension AppModel: UNUserNotificationCenterDelegate {
    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner])
    }
}

#if DEBUG
/// Données d'exemple pour les captures d'écran (argument de lancement `-demo`).
private enum Demo {
    static func fill(_ store: SharedStore) {
        guard store.history.isEmpty else { return }
        let rides = [(4.10, 9, 2.8, 5.1), (7.30, 8, 2.5, 7.9), (22.90, 5, 2.0, 13.8), (14.20, 3, 1.2, 6.4)]
        for (index, ride) in rides.enumerated() {
            let offer = RideOffer(
                price: ride.0, pickup: Leg(minutes: ride.1, km: ride.2), trip: Leg(minutes: nil, km: ride.3), isNetOfFees: true
            )
            let date = Date().addingTimeInterval(Double(index - rides.count) * 900)
            store.add(RideRecord(date: date, score: ProfitCalculator.calculate(offer, settings: RideSettings(), at: date)))
        }
    }
}
#endif
