import CoreGraphics
import Foundation

/// Une ligne reconnue à l'écran. `height` est la hauteur du texte, dans une unité quelconque.
public struct ScreenLine: Equatable {
    public let text: String
    public let height: CGFloat

    public init(_ text: String, height: CGFloat = 1) {
        self.text = text
        self.height = height
    }
}

/// Retrouve une offre de course dans les lignes d'un écran, données de haut en bas.
public enum ScreenReader {
    /// Nos propres bannières passent aussi à l'écran : les relire créerait de fausses courses.
    private static let ownBanner = regex(#"€\s*/\s*h|\bnet\b.*\d\s*min.*km"#)

    public static func offer(in lines: [ScreenLine]) -> RideOffer? {
        let lines = lines.filter { ownBanner.matches(in: $0.text).isEmpty }
        let text = lines.map(\.text).joined(separator: "\n")
        // Repère : la ligne du trajet, « Course de … km » ou, à défaut, la deuxième durée affichée.
        let trip = RideParser.tripWithoutDuration.matches(in: text).last
            ?? RideParser.leg.matches(in: text).dropFirst().first
        guard let trip, let tripStart = Range(trip.range, in: text)?.lowerBound else { return nil }
        let tripLine = text[..<tripStart].filter { $0 == "\n" }.count

        // Un écran montre d'autres montants (gains du jour, notification, supplément inclus) :
        // le prix de l'offre est le plus gros affiché au-dessus du trajet ou sur sa ligne.
        // À taille égale, le plus proche du trajet.
        var priceIndex: Int?
        for index in 0...tripLine where !RideParser.price.matches(in: lines[index].text).isEmpty {
            if let best = priceIndex, lines[best].height > lines[index].height { continue }
            priceIndex = index
        }
        guard let priceIndex,
              let offer = RideParser.parse(lines[priceIndex...].map(\.text).joined(separator: "\n")),
              // Une carte montre toujours l'approche. Sans elle, la lecture est incomplète
              // et le score serait trop flatteur.
              offer.pickup != .none else { return nil }
        return offer
    }
}

/// Laisse passer une offre une seule fois.
public struct OfferGate {
    private let window: TimeInterval
    private var previous: RideOffer?
    private var seen: [(offer: RideOffer, date: Date)] = []

    /// La mention « net de frais » peut manquer sur une lecture : c'est la même course pour autant.
    private static func isSameRide(_ a: RideOffer, _ b: RideOffer) -> Bool {
        a.price == b.price && a.pickup == b.pickup && a.trip == b.trip
    }

    public init(window: TimeInterval = 60) {
        self.window = window
    }

    /// Deux lectures identiques de suite sont exigées : pendant l'animation d'apparition de la carte,
    /// la première lecture peut être incomplète. Ensuite, la même offre est ignorée tant qu'elle
    /// a été vue il y a moins de `window` secondes.
    public mutating func accept(_ offer: RideOffer?, at date: Date) -> RideOffer? {
        defer { previous = offer }
        guard let offer, offer == previous else { return nil }
        seen.removeAll { date.timeIntervalSince($0.date) >= window }
        if let index = seen.firstIndex(where: { Self.isSameRide($0.offer, offer) }) {
            seen[index].date = date
            return nil
        }
        seen.append((offer, date))
        return offer
    }
}
