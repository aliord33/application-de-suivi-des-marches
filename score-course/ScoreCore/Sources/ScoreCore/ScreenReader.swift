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
        guard let leg = RideParser.leg.matches(in: text).first,
              let legStart = Range(leg.range, in: text)?.lowerBound else { return nil }
        let legLine = text[..<legStart].filter { $0 == "\n" }.count

        // Un écran montre d'autres montants (gains du jour, majorations sur la carte) :
        // le prix de l'offre est le plus gros affiché au-dessus du trajet ou sur sa ligne.
        // À taille égale, le plus proche du trajet.
        var priceIndex: Int?
        for index in 0...legLine where !RideParser.price.matches(in: lines[index].text).isEmpty {
            if let best = priceIndex, lines[best].height > lines[index].height { continue }
            priceIndex = index
        }
        guard let priceIndex else { return nil }
        let kept = (priceIndex < legLine ? [lines[priceIndex]] : []) + lines[legLine...]
        return RideParser.parse(kept.map(\.text).joined(separator: "\n"))
    }
}

/// Laisse passer une offre une seule fois.
public struct OfferGate {
    private let window: TimeInterval
    private var previous: RideOffer?
    private var seen: [(offer: RideOffer, date: Date)] = []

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
        if let index = seen.firstIndex(where: { $0.offer == offer }) {
            seen[index].date = date
            return nil
        }
        seen.append((offer, date))
        return offer
    }
}
