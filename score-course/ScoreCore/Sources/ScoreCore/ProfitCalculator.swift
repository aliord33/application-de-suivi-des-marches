import Foundation

public struct RideSettings: Codable, Equatable {
    /// Ignorée quand Uber affiche « Montant net de frais ».
    public var commissionPercent: Double
    public var contributionsPercent: Double
    public var costPerKm: Double
    public var fixedMarginMinutes: Int
    /// Attente habituelle entre deux offres.
    public var waitMinutes: Double
    /// Corrige les durées estimées : 1,2 si les trajets durent 20 % de plus.
    public var durationFactor: Double
    /// Objectif personnel sur le temps total (approche, trajet et marge).
    public var targetHourlyRate: Double
    /// Objectif personnel par minute de trajet client. Le plus exigeant des deux s'applique.
    public var targetPerTripMinute: Double

    public init(
        commissionPercent: Double = 25,
        contributionsPercent: Double = 0,
        costPerKm: Double = 0.15,
        fixedMarginMinutes: Int = 3,
        waitMinutes: Double = 7.5,
        durationFactor: Double = 1,
        targetHourlyRate: Double = 30,
        targetPerTripMinute: Double = 1
    ) {
        self.commissionPercent = commissionPercent
        self.contributionsPercent = contributionsPercent
        self.costPerKm = costPerKm
        self.fixedMarginMinutes = fixedMarginMinutes
        self.waitMinutes = waitMinutes
        self.durationFactor = durationFactor
        self.targetHourlyRate = targetHourlyRate
        self.targetPerTripMinute = targetPerTripMinute
    }
}

public enum Level: String, Codable {
    case green, orange, red
}

public struct RideScore: Codable, Equatable {
    public let price: Double
    public let net: Double
    public let hourlyRate: Double
    /// Prix versé par km, approche comprise, avant le coût de la voiture.
    public let paidPerKm: Double
    /// Temps total : approche, trajet, marge et retour à vide.
    public let minutes: Int
    /// Client à bord seulement.
    public let tripMinutes: Int
    public let km: Double
    /// Part de `km` à vide après la dépose.
    public let returnKm: Double
    /// La durée du trajet a été estimée, faute d'être affichée par Uber.
    public let isEstimated: Bool
    /// Durée estimée du trajet client avant correction, pour la comparer à la durée réelle.
    public let rawTripMinutes: Int
    /// Ce que rapporte le marché, en €/h, attente comprise.
    public let marketRate: Double
    /// L'objectif personnel du chauffeur est atteint.
    public let meetsTarget: Bool
    public let level: Level
}

public enum ProfitCalculator {
    private static let greenRatio = 1.1
    private static let orangeRatio = 0.9

    public static func calculate(
        _ offer: RideOffer,
        settings: RideSettings,
        seenOffers: [SeenOffer] = [],
        learnedCorrection: Double = 1,
        at date: Date = Date(),
        calendar: Calendar = Calendar(identifier: .gregorian)
    ) -> RideScore {
        let correction = settings.durationFactor * learnedCorrection
        let tripMinutes = offer.trip.minutes
            ?? DurationEstimator.tripMinutes(offer, at: date, calendar: calendar, factor: correction)
        let returnKm = DurationEstimator.returnKm(offer)
        let offerKm = offer.pickup.km + offer.trip.km
        let km = offerKm + returnKm
        let minutes = (offer.pickup.minutes ?? 0) + tripMinutes + settings.fixedMarginMinutes
            + DurationEstimator.returnMinutes(returnKm, at: date, calendar: calendar)

        let paid = offer.price * (offer.isNetOfFees ? 1 : 1 - settings.commissionPercent / 100)
        let net = paid * (1 - settings.contributionsPercent / 100) - km * settings.costPerKm
        let hourlyRate = minutes > 0 ? net / (Double(minutes) / 60) : 0
        let marketRate = MarketReference.hourlyRate(offers: seenOffers, settings: settings, at: date, calendar: calendar)
        let targetNet = max(
            settings.targetHourlyRate * Double(minutes) / 60,
            settings.targetPerTripMinute * Double(tripMinutes)
        )
        return RideScore(
            price: offer.price,
            net: net,
            hourlyRate: hourlyRate,
            paidPerKm: offerKm > 0 ? paid / offerKm : 0,
            minutes: minutes,
            tripMinutes: tripMinutes,
            km: km,
            returnKm: returnKm,
            isEstimated: offer.trip.minutes == nil,
            rawTripMinutes: offer.trip.minutes 
                ?? max(offer.minimumTripMinutes, Int((Double(tripMinutes) / correction).rounded())),
            marketRate: marketRate,
            meetsTarget: net >= targetNet,
            level: level(net: net, hourlyRate: hourlyRate, marketRate: marketRate)
        )
    }

    private static func level(net: Double, hourlyRate: Double, marketRate: Double) -> Level {
        if net <= 0 || hourlyRate < orangeRatio * marketRate { return .red }
        return hourlyRate < greenRatio * marketRate ? .orange : .green
    }
}
