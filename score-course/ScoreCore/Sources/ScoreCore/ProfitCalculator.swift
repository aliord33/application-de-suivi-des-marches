import Foundation

public struct RideSettings: Codable, Equatable {
    public var commissionPercent: Double
    public var costPerKm: Double
    public var targetHourlyRate: Double
    public var fixedMarginMinutes: Int
    /// Vitesses servant à estimer la durée du trajet quand Uber ne l'affiche pas.
    public var citySpeed: Double
    public var roadSpeed: Double

    public init(
        commissionPercent: Double = 25,
        costPerKm: Double = 0.15,
        targetHourlyRate: Double = 15,
        fixedMarginMinutes: Int = 3,
        citySpeed: Double = 20,
        roadSpeed: Double = 50
    ) {
        self.commissionPercent = commissionPercent
        self.costPerKm = costPerKm
        self.targetHourlyRate = targetHourlyRate
        self.fixedMarginMinutes = fixedMarginMinutes
        self.citySpeed = citySpeed
        self.roadSpeed = roadSpeed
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
    /// La durée du trajet a été estimée, faute d'être affichée par Uber.
    public let isEstimated: Bool
    public let level: Level
}

public enum ProfitCalculator {
    private static let orangeRatio = 0.75
    /// Les premiers kilomètres se font à la vitesse de ville, le reste à la vitesse de route.
    private static let cityKm = 5.0

    public static func calculate(_ offer: RideOffer, settings: RideSettings) -> RideScore {
        let km = offer.pickup.km + offer.trip.km
        let minutes = minutes(of: offer.pickup, settings) + minutes(of: offer.trip, settings) + settings.fixedMarginMinutes
        let commission = offer.isNetOfFees ? 0 : settings.commissionPercent / 100
        let net = offer.price * (1 - commission) - km * settings.costPerKm
        let hourlyRate = minutes > 0 ? net / (Double(minutes) / 60) : 0
        return RideScore(
            price: offer.price,
            net: net,
            hourlyRate: hourlyRate,
            netPerKm: km > 0 ? net / km : 0,
            minutes: minutes,
            km: km,
            isEstimated: offer.pickup.minutes == nil || offer.trip.minutes == nil,
            level: level(net: net, hourlyRate: hourlyRate, target: settings.targetHourlyRate)
        )
    }

    private static func minutes(of leg: Leg, _ settings: RideSettings) -> Int {
        if let minutes = leg.minutes { return minutes }
        let hours = min(leg.km, cityKm) / settings.citySpeed + max(0, leg.km - cityKm) / settings.roadSpeed
        return Int((hours * 60).rounded())
    }

    private static func level(net: Double, hourlyRate: Double, target: Double) -> Level {
        if net <= 0 { return .red }
        if hourlyRate >= target { return .green }
        if hourlyRate >= orangeRatio * target { return .orange }
        return .red
    }
}
