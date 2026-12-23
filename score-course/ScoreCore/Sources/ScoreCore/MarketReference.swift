import Foundation

/// Une offre vue, réduite aux chiffres utiles : aucune adresse n'est conservée.
public struct SeenOffer: Codable, Equatable {
    public let date: Date
    public let net: Double
    public let minutes: Int

    public init(date: Date, net: Double, minutes: Int) {
        self.date = date
        self.net = net
        self.minutes = minutes
    }
}

/// Ce que rapporte une heure de travail, attente comprise, en choisissant bien ses courses.
/// Une course vaut la peine si elle fait mieux que ce taux ; sinon, mieux vaut attendre la suivante.
public enum MarketReference {
    /// Moyennes Uber 2025 (ARPE), et 6 min d'approche.
    private static let averagePrice = 17.3
    private static let averageMinutes = 6 + 21.8
    private static let averageKm = 12.0

    /// La référence nationale pèse comme 20 offres face à celles du chauffeur.
    private static let nationalWeight = 20.0
    /// Une offre de nuit renseigne peu sur la pointe.
    private static let otherPartWeight = 0.1
    /// Jamais de vert en dessous, même si toutes les offres sont mauvaises.
    private static let floor = 15.0

    static func national(_ settings: RideSettings) -> Double {
        let net = averagePrice * (1 - settings.contributionsPercent / 100) - averageKm * settings.costPerKm
        return net / ((averageMinutes + settings.waitMinutes) / 60)
    }

    /// Part de la moyenne nationale, puis se cale sur les offres reçues, surtout au même moment de la journée.
    static func hourlyRate(offers: [SeenOffer], settings: RideSettings, at date: Date, calendar: Calendar) -> Double {
        let national = Self.national(settings)
        guard !offers.isEmpty else { return national }
        let now = DayPart(date, calendar: calendar)
        let weighted = offers.map { (offer: $0, weight: DayPart($0.date, calendar: calendar) == now ? 1 : otherPartWeight) }
        let weight = weighted.reduce(0) { $0 + $1.weight }
        let lived = bestRate(weighted, waitMinutes: settings.waitMinutes)
        return max(floor, (nationalWeight * national + weight * lived) / (nationalWeight + weight))
    }

    /// Le r tel que : moyenne(max(0, net - r × durée)) = r × attente.
    private static func bestRate(_ offers: [(offer: SeenOffer, weight: Double)], waitMinutes: Double) -> Double {
        let weight = offers.reduce(0) { $0 + $1.weight }
        var low = 0.0, high = 200.0
        for _ in 0..<50 {
            let rate = (low + high) / 2
            var surplus = 0.0
            for (offer, weight) in offers {
                surplus += weight * max(0, offer.net - rate * Double(offer.minutes) / 60)
            }
            if surplus / weight > rate * waitMinutes / 60 { low = rate } else { high = rate }
        }
        return low
    }
}

/// Durée réelle d'un trajet, saisie par le chauffeur.
public struct TripMeasure: Codable, Equatable {
    public let rideID: UUID
    public let estimated: Int
    public let actual: Int

    /// Rapport entre durées réelles et estimées ; 1 tant que rien n'est saisi.
    public static func correction(_ measures: [TripMeasure]) -> Double {
        let caution = 60.0
        let actual = measures.reduce(caution) { $0 + Double($1.actual) }
        let estimated = measures.reduce(caution) { $0 + Double($1.estimated) }
        return min(2, max(0.5, actual / estimated))
    }
}
