import Foundation

/// Une portion de course : l'approche ou le trajet client.
public struct Leg: Equatable {
    /// nil si l'offre n'indique pas la durée : Uber n'affiche souvent que « Course de 11.2 km ».
    public let minutes: Int?
    public let km: Double

    public init(minutes: Int?, km: Double) {
        self.minutes = minutes
        self.km = km
    }

    public static let none = Leg(minutes: 0, km: 0)
}

public struct RideOffer: Equatable {
    public let price: Double
    public let pickup: Leg
    public let trip: Leg
    /// Uber affiche « Montant net de frais » : la commission est déjà déduite du prix.
    public let isNetOfFees: Bool

    public init(price: Double, pickup: Leg, trip: Leg, isNetOfFees: Bool = false) {
        self.price = price
        self.pickup = pickup
        self.trip = trip
        self.isNetOfFees = isNetOfFees
    }
}

public enum RideParser {
    static let price = regex(#"(\d+(?:[.,]\d{1,2})?)\s*€"#)

    /// Motif d'origine, plus les heures facultatives : sans elles, « 1 h 05 min » serait lu « 5 min ».
    static let leg = regex(#"(?:(\d+)\s*h\s*)?(\d+)\s*min[^\d(]*\(?\s*(\d+(?:[.,]\d+)?)\s*km"#)

    /// Trajet sans durée : « Course de 11.2 km ».
    static let tripWithoutDuration = regex(#"\b(?:course|trajet)\s+de\s+(\d+(?:[.,]\d+)?)\s*km"#)

    private static let netOfFees = regex(#"\bnet\s+de\s+frais"#)

    /// Renvoie nil si le prix en euros ou toute durée/distance manque.
    public static func parse(_ text: String) -> RideOffer? {
        guard let priceMatch = price.matches(in: text).first,
              let amount = decimal(priceMatch.group(1, in: text)) else { return nil }
        var legs = leg.matches(in: text).prefix(2).compactMap { toLeg($0, in: text) }
        if let match = tripWithoutDuration.matches(in: text).first, let km = decimal(match.group(1, in: text)) {
            legs = legs.prefix(1) + [Leg(minutes: nil, km: km)]
        }
        guard let trip = legs.last else { return nil }
        return RideOffer(
            price: amount,
            pickup: legs.count == 2 ? legs[0] : .none,
            trip: trip,
            isNetOfFees: !netOfFees.matches(in: text).isEmpty
        )
    }

    private static func toLeg(_ match: NSTextCheckingResult, in text: String) -> Leg? {
        guard let minutes = match.group(2, in: text).flatMap({ Int($0) }),
              let km = decimal(match.group(3, in: text)) else { return nil }
        let hours = match.group(1, in: text).flatMap { Int($0) } ?? 0
        return Leg(minutes: hours * 60 + minutes, km: km)
    }

    private static func decimal(_ text: String?) -> Double? {
        text.flatMap { Double($0.replacingOccurrences(of: ",", with: ".")) }
    }
}

func regex(_ pattern: String) -> NSRegularExpression {
    // Les motifs sont des constantes du code : un échec ici est une erreur de programmation.
    try! NSRegularExpression(pattern: pattern, options: [.caseInsensitive])
}

extension NSRegularExpression {
    func matches(in text: String) -> [NSTextCheckingResult] {
        matches(in: text, range: NSRange(text.startIndex..., in: text))
    }
}

extension NSTextCheckingResult {
    func group(_ index: Int, in text: String) -> String? {
        Range(range(at: index), in: text).map { String(text[$0]) }
    }
}
