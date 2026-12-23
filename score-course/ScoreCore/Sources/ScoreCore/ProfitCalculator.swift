import Foundation

public struct RideSettings: Codable, Equatable {
    public var commissionPercent: Double
    public var costPerKm: Double
    public var targetHourlyRate: Double
    public var fixedMarginMinutes: Int

    public init(
        commissionPercent: Double = 25,
        costPerKm: Double = 0.15,
        targetHourlyRate: Double = 15,
        fixedMarginMinutes: Int = 3
    ) {
        self.commissionPercent = commissionPercent
        self.costPerKm = costPerKm
        self.targetHourlyRate = targetHourlyRate
        self.fixedMarginMinutes = fixedMarginMinutes
    }
}

public enum Level: String, Codable {
    case green, orange, red
}

public struct RideScore: Codable, Equatable {
    public let price: Double
    public let net: Double
    public let hourlyRate: Double
    public let netPerKm: Double
    public let minutes: Int
    public let km: Double
    public let level: Level
}

public enum ProfitCalculator {
    private static let orangeRatio = 0.75

    public static func calculate(_ offer: RideOffer, settings: RideSettings) -> RideScore {
        let km = offer.pickup.km + offer.trip.km
        let minutes = offer.pickup.minutes + offer.trip.minutes + settings.fixedMarginMinutes
        let net = offer.price * (1 - settings.commissionPercent / 100) - km * settings.costPerKm
        let hourlyRate = minutes > 0 ? net / (Double(minutes) / 60) : 0
        return RideScore(
            price: offer.price,
            net: net,
            hourlyRate: hourlyRate,
            netPerKm: km > 0 ? net / km : 0,
            minutes: minutes,
            km: km,
            level: level(net: net, hourlyRate: hourlyRate, target: settings.targetHourlyRate)
        )
    }

    private static func level(net: Double, hourlyRate: Double, target: Double) -> Level {
        if net <= 0 { return .red }
        if hourlyRate >= target { return .green }
        if hourlyRate >= orangeRatio * target { return .orange }
        return .red
    }
}
