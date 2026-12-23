import Foundation

public struct BannerContent: Equatable {
    public let level: Level
    public let headline: String
    public let details: String

    public init(level: Level, headline: String, details: String) {
        self.level = level
        self.headline = headline
        self.details = details
    }

    public init(score: RideScore) {
        let minutes = (score.isEstimated ? "≈ " : "") + Format.minutes(score.minutes)
        self.init(
            level: score.level,
            headline: Format.hourlyRate(score.hourlyRate),
            details: "\(Format.euros(score.net)) net · \(minutes) · \(Format.km(score.km))"
        )
    }

    /// max(3,5 s ; min(8 s ; nombre de mots × 450 ms)). Les signes « · » et « ≈ » ne sont pas des mots.
    public var duration: TimeInterval {
        let words = "\(headline) \(details)".split(separator: " ").filter { $0 != "·" && $0 != "≈" }.count
        return max(3.5, min(8, Double(words) * 0.45))
    }
}
