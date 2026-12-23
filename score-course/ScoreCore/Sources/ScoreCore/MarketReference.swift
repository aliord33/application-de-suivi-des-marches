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
    /// Jamais de vert en dessous, même si toutes les offres sont mauvaises.
    private static let floor = 15.0

    static func national(_ settings: RideSettings) -> Double {
        let net = averagePrice * (1 - settings.contributionsPercent / 100) - averageKm * settings.costPerKm
        return net / ((averageMinutes + settings.waitMinutes) / 60)
    }

    public static func hourlyRate(offers: [SeenOffer], settings: RideSettings) -> Double {
        let national = Self.national(settings)
        guard !offers.isEmpty else { return national }
        let count = Double(offers.count)
        let lived = bestRate(offers, waitMinutes: settings.waitMinutes)
        return max(floor, (nationalWeight * national + count * lived) / (nationalWeight + count))
    }

    /// Le r tel que : moyenne(max(0, net - r × durée)) = r × attente.
    static func bestRate(_ offers: [SeenOffer], waitMinutes: Double) -> Double {
        var low = 0.0, high = 200.0
        for _ in 0..<50 {
            let rate = (low + high) / 2
            let surplus = offers.reduce(0) { $0 + max(0, $1.net - rate * Double($1.minutes) / 60) } / Double(offers.count)
            if surplus > rate * waitMinutes / 60 { low = rate } else { high = rate }
        }
        return low
    }
}
