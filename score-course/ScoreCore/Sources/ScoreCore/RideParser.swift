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
    /// Départements lus dans les adresses, nil si aucun code postal n'est visible.
    public let pickupDepartment: String?
    public let dropoffDepartment: String?
    public let goesToAirport: Bool
    /// Arrêts demandés par le client (« 1 arrêt »).
    public let stops: Int
    /// Durée minimale du trajet, d'après « Course longue (+45 min) » ; 0 sans cette mention.
    public let minimumTripMinutes: Int

    public init(price: Double, pickup: Leg, trip: Leg, isNetOfFees: Bool = false,
                pickupDepartment: String? = nil, dropoffDepartment: String? = nil, goesToAirport: Bool = false,
                stops: Int = 0, minimumTripMinutes: Int = 0) {
        self.price = price
        self.pickup = pickup
        self.trip = trip
        self.isNetOfFees = isNetOfFees
        self.pickupDepartment = pickupDepartment
        self.dropoffDepartment = dropoffDepartment
        self.goesToAirport = goesToAirport
        self.stops = stops
        self.minimumTripMinutes = minimumTripMinutes
    }

    /// Même course, même si la reconnaissance a lu une adresse ou une mention différemment.
    public func isSameRide(as other: RideOffer) -> Bool {
        price == other.price && pickup == other.pickup && trip == other.trip
    }

    /// Une virgule perdue par la reconnaissance de texte donne des valeurs impossibles.
    public var isPlausible: Bool {
        let perKm = price / (pickup.km + trip.km)
        return (0.3...20).contains(perKm) && price <= 500 && (pickup.minutes ?? 0) <= 60
    }
}

public enum RideParser {
    static let price = regex(#"(\d+(?:[.,]\d{1,2})?)\s*€"#)

    /// Motif d'origine, plus les heures facultatives : sans elles, « 1 h 05 min » serait lu « 5 min ».
    static let leg = regex(#"(?:(\d+)\s*h\s*)?(\d+)\s*min[^\d(]*\(?\s*(\d+(?:[.,]\d+)?)\s*km"#)

    /// Trajet sans durée : « Course de 11.2 km ».
    static let tripWithoutDuration = regex(#"\b(?:course|trajet)\s+de\s+(\d+(?:[.,]\d+)?)\s*km"#)

    private static let postalCode = regex(#"\b(\d{2})\d{3}\b"#)
    private static let airport = regex(#"a[ée]roport|\bCDG\b|\bORY\b"#)
    private static let netOfFees = regex(#"\bnet\s+de\s+frais"#)

    private static let stops = regex(#"(?m)^\s*(\d)\s*arr[êe]ts?\s*$"#)
    private static let longTrip = regex(#"course\s+longue\s*\(?\s*\+\s*(\d+)\s*min"#)

    /// Renvoie nil si le prix en euros ou toute durée/distance manque.
    public static func parse(_ text: String) -> RideOffer? {
        guard let priceMatch = price.matches(in: text).first,
              let amount = readPrice(priceMatch.group(1, in: text)) else { return nil }
        var matches = Array(leg.matches(in: text).prefix(2))
        var legs = matches.compactMap { toLeg($0, in: text) }
        if legs.count == 2 || !tripWithoutDuration.matches(in: text).isEmpty, let pickup = legs.first {
            legs[0] = repaired(pickup)
        }
        if let match = tripWithoutDuration.matches(in: text).first, let km = decimal(match.group(1, in: text)) {
            legs = legs.prefix(1) + [Leg(minutes: nil, km: km)]
            matches = matches.prefix(1) + [match]
        }
        // Adresse de départ entre l'approche et le trajet, adresse d'arrivée après le trajet.
        let source = NSString(string: text)
        let tripRange = matches.last?.range ?? NSRange(location: source.length, length: 0)
        let pickupEnd = matches.count == 2 ? NSMaxRange(matches[0].range) : tripRange.location
        let pickupAddress = source.substring(with: NSRange(location: pickupEnd, length: max(0, tripRange.location - pickupEnd)))
        let dropoffAddress = source.substring(from: NSMaxRange(tripRange))
        guard let trip = legs.last else { return nil }
        return RideOffer(
            price: amount,
            pickup: legs.count == 2 ? legs[0] : .none,
            trip: trip,
            isNetOfFees: !netOfFees.matches(in: text).isEmpty,
            pickupDepartment: department(in: pickupAddress),
            dropoffDepartment: department(in: dropoffAddress),
            goesToAirport: !airport.matches(in: dropoffAddress).isEmpty,
            stops: integer(stops, in: text),
            minimumTripMinutes: integer(longTrip, in: text)
        )
    }

    private static func integer(_ pattern: NSRegularExpression, in text: String) -> Int {
        pattern.matches(in: text).first?.group(1, in: text).flatMap { Int($0) } ?? 0
    }

    private static func department(in address: String) -> String? {
        postalCode.matches(in: address).first?.group(1, in: address)
    }

    /// Uber affiche toujours les centimes : « 1704 € » est un « 17,04 € » dont la virgule n'a pas été lue.
    private static func readPrice(_ text: String?) -> Double? {
        guard let text, let value = decimal(text) else { return nil }
        return text.count >= 3 && text.allSatisfy(\.isNumber) ? value / 100 : value
    }

    /// De même, « 9 min (21 km) » est une approche de 2.1 km : personne ne roule à 140 km/h en ville.
    private static func repaired(_ pickup: Leg) -> Leg {
        guard let minutes = pickup.minutes, pickup.km == pickup.km.rounded(),
              pickup.km > 70 * Double(minutes) / 60 else { return pickup }
        return Leg(minutes: minutes, km: pickup.km / 10)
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
