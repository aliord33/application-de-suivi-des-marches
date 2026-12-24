import Foundation

public struct BannerContent: Equatable {
    public let level: Level
    public let details: String
    public let isStarred: Bool

    public init(level: Level, details: String, isStarred: Bool = false) {
        self.level = level
        self.details = details
        self.isStarred = isStarred
    }

    public init(score: RideScore) {
        // Minutes affichées : client à bord seulement. Le €/h compte tout le temps passé.
        let minutes = (score.isEstimated ? "≈ " : "") + Format.minutes(score.tripMinutes)
        self.init(
            level: score.level,
            details: "\(Format.perKm(score.paidPerKm)) | \(minutes) | \(Format.hourlyRate(score.hourlyRate))",
            isStarred: score.meetsTarget
        )
    }

    /// Titre de la notification, une barre à la couleur du score.
    public var title: String { String(repeating: level.badge, count: 10) + (isStarred ? "⭐️" : "") }

    /// max(3,5 s ; min(8 s ; nombre de mots × 450 ms)). Les signes isolés ne sont pas des mots.
    public var duration: TimeInterval {
        let words = details.split(whereSeparator: \.isWhitespace).filter { !["|", "≈"].contains($0) }.count
        return max(3.5, min(8, Double(words) * 0.45))
    }
}

extension Level {
    var badge: String {
        switch self {
        case .green: return "🟩"
        case .orange: return "🟧"
        case .red: return "🟥"
        }
    }
}
