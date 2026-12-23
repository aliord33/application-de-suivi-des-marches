import Foundation
import UserNotifications

/// Affiche le score en haut de l'écran, par-dessus l'appli ouverte, puis le retire.
public enum BannerNotifier {
    private static let identifier = "score"
    private static var removal: DispatchWorkItem?

    /// À appeler toujours depuis la même file.
    public static func show(_ content: BannerContent) {
        let notification = UNMutableNotificationContent()
        notification.title = "\(content.level.badge) \(content.headline)"
        notification.body = content.details

        let center = UNUserNotificationCenter.current()
        center.removeDeliveredNotifications(withIdentifiers: [identifier])
        center.add(UNNotificationRequest(identifier: identifier, content: notification, trigger: nil))

        removal?.cancel()
        let work = DispatchWorkItem { center.removeDeliveredNotifications(withIdentifiers: [identifier]) }
        removal = work
        DispatchQueue.main.asyncAfter(deadline: .now() + content.duration, execute: work)
    }
}

extension Level {
    var badge: String {
        switch self {
        case .green: return "🟢"
        case .orange: return "🟠"
        case .red: return "🔴"
        }
    }
}
