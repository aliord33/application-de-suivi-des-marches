import Foundation

/// Une portion de course : l'approche ou le trajet client.
public struct Leg: Equatable {
    public let minutes: Int
    public let km: Double

    public init(minutes: Int, km: Double) {
        self.minutes = minutes
        self.km = km
    }

    public static let none = Leg(minutes: 0, km: 0)
}

public struct RideOffer: Equatable {
    public let price: Double
    public let pickup: Leg
    public let trip: Leg

    public init(price: Double, pickup: Leg, trip: Leg) {
        self.price = price
        self.pickup = pickup
        self.trip = trip
    }
}

public enum RideParser {
    static let price = regex(#"(\d+(?:[.,]\d{1,2})?)\s*€"#)

    /// Motif d'origine, plus les heures facultatives : sans elles, « 1 h 05 min » serait lu « 5 min ».
    static let leg = regex(#"(?:(\d+)\s*h\s*)?(\d+)\s*min[^\d(]*\(?\s*(\d+(?:[.,]\d+)?)\s*km"#)

    /// Renvoie nil si le prix en euros ou toute durée/distance manque.
    public static func parse(_ text: String) -> RideOffer? {
        guard let priceMatch = price.matches(in: text).first,
              let amount = decimal(priceMatch.group(1, in: text)) else { return nil }
        let legs = leg.matches(in: text).prefix(2).compactMap { toLeg($0, in: text) }
        switch legs.count {
        case 0: return nil
        case 1: return RideOffer(price: amount, pickup: .none, trip: legs[0])
        default: return RideOffer(price: amount, pickup: legs[0], trip: legs[1])
        }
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
