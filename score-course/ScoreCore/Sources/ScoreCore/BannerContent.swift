import Foundation

public struct BannerContent: Equatable {
    public let level: Level
    public let headline: String
    public let details: String
    public let isStarred: Bool

    public init(level: Level, headline: String, details: String, isStarred: Bool = false) {
        self.level = level
        self.headline = headline
        self.details = details
        self.isStarred = isStarred
    }

    public init(score: RideScore) {
        let minutes = (score.isEstimated ? "≈ " : "") + Format.minutes(score.minutes)
        var lines = ["\(Format.euros(score.net)) net · \(minutes) · \(Format.km(score.km))"]
        if score.returnKm > 0 { lines.append("dont retour à vide probable : \(Int(score.returnKm.rounded())) km") }
        self.init(
            level: score.level,
            headline: "\(Format.hourlyRate(score.hourlyRate)) (marché \(Format.hourlyRate(score.marketRate)))",
            details: lines.joined(separator: "\n"),
            isStarred: score.meetsTarget
        )
    }

    /// Titre de la notification, avec sa pastille.
    public var title: String { "\(level.badge)\(isStarred ? "⭐️" : "") \(headline)" }

    /// max(3,5 s ; min(8 s ; nombre de mots × 450 ms)). Les signes isolés ne sont pas des mots.
    public var duration: TimeInterval {
        let words = "\(headline) \(details)".split(whereSeparator: \.isWhitespace).filter { !["·", "≈", ":"].contains($0) }.count
        return max(3.5, min(8, Double(words) * 0.45))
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
