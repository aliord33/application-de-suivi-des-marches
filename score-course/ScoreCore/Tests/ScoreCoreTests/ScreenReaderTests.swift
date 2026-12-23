import XCTest
#if canImport(CoreText)
import CoreText
#endif
@testable import ScoreCore

final class ScreenReaderTests: XCTestCase {
    private let offer = RideOffer(price: 14.20, pickup: Leg(minutes: 3, km: 1.2), trip: Leg(minutes: 12, km: 6.4))

    private let card = [
        ScreenLine("UberX", height: 2),
        ScreenLine("14,20 €", height: 5),
        ScreenLine("À 3 min (1,2 km)", height: 2),
        ScreenLine("12 rue de Rivoli, Paris", height: 1),
        ScreenLine("Trajet de 12 min (6,4 km)", height: 2),
        ScreenLine("Accepter", height: 3),
    ]

    func testCarteSimple() {
        XCTAssertEqual(ScreenReader.offer(in: card), offer)
    }

    // Présentation réelle d'Uber Driver (adresses inventées).
    private func realCard(_ price: String, _ pickup: String, _ trip: String) -> [ScreenLine] {
        [
            ScreenLine("UberX", height: 2), ScreenLine("Exclusivité", height: 2), ScreenLine(price, height: 5),
            ScreenLine("4,86", height: 2), ScreenLine("Montant net de frais", height: 2),
            ScreenLine("+4,18 € inclus pour la prise en charge pr...", height: 2),
            ScreenLine(pickup, height: 2), ScreenLine("5 Rue des Exemples, 75000, Paris", height: 2),
            ScreenLine(trip, height: 2), ScreenLine("Terminal 9", height: 2), ScreenLine("Accepter", height: 2),
        ]
    }

    private func realOffer(_ price: Double, _ minutes: Int, _ pickupKm: Double, _ tripKm: Double) -> RideOffer {
        RideOffer(price: price, pickup: Leg(minutes: minutes, km: pickupKm), trip: Leg(minutes: nil, km: tripKm), isNetOfFees: true,
                  pickupDepartment: "75")
    }

    func testVraiesCartes() {
        XCTAssertEqual(ScreenReader.offer(in: realCard("12,64 €", "6 min • 1.2 km", "Course de 11.2 km")), realOffer(12.64, 6, 1.2, 11.2))
        XCTAssertEqual(ScreenReader.offer(in: realCard("17,86 €", "9 min (2.1 km)", "Course de 23.8 km")), realOffer(17.86, 9, 2.1, 23.8))
        XCTAssertEqual(ScreenReader.offer(in: realCard("23,42 €", "4 min (1.3 km)", "Course de 29.1 km")), realOffer(23.42, 4, 1.3, 29.1))
    }

    func testNotificationDUneAutreAppliIgnoree() {
        let other = [
            ScreenLine("99,99 € · 45 min · 21,5 km", height: 2),
            ScreenLine("Course 38 min (19,4 km) · 0,83 €/km", height: 2),
        ]
        XCTAssertEqual(
            ScreenReader.offer(in: other + realCard("17,86 €", "9 min (2.1 km)", "Course de 23.8 km")),
            realOffer(17.86, 9, 2.1, 23.8)
        )
    }

    func testCarteIncompleteRefusee() {
        let card = realCard("17,86 €", "9 min (2.1 km)", "Course de 23.8 km")
        XCTAssertNil(ScreenReader.offer(in: card.filter { !$0.text.hasPrefix("Course") }), "trajet non lu")
        let other = [ScreenLine("99,99 € · 45 min · 21,5 km", height: 2)]
        XCTAssertNil(ScreenReader.offer(in: other + card.filter { !$0.text.hasPrefix("9 min") }), "approche non lue")
    }

    func testValeursImpossiblesRefusees() {
        XCTAssertNil(ScreenReader.offer(in: realCard("17,86 €", "9 min (2.1 km)", "Course de 238 km")), "point perdu")
        XCTAssertNil(ScreenReader.offer(in: realCard("2 €", "9 min (2.1 km)", "Course de 23.8 km")), "prix tronqué")
    }

    func testVirgulePerdueReparee() {
        let expected = realOffer(17.86, 9, 2.1, 23.8)
        XCTAssertEqual(ScreenReader.offer(in: realCard("1786 €", "9 min (2.1 km)", "Course de 23.8 km")), expected)
        XCTAssertEqual(ScreenReader.offer(in: realCard("17,86 €", "9 min (21 km)", "Course de 23.8 km")), expected)
    }

    func testMentionNetDeFraisClignotante() {
        var gate = OfferGate()
        let net = realOffer(17.86, 9, 2.1, 23.8)
        let gross = RideOffer(price: net.price, pickup: net.pickup, trip: net.trip)
        let now = Date()
        XCTAssertNil(gate.accept(net, at: now))
        XCTAssertEqual(gate.accept(net, at: now), net)
        XCTAssertNil(gate.accept(gross, at: now))
        XCTAssertNil(gate.accept(gross, at: now), "même course, déjà annoncée")
    }

    func testAutresMontantsIgnores() {
        let noise = [ScreenLine("85,40 €", height: 3), ScreenLine("+2,50 €", height: 1)]
        XCTAssertEqual(ScreenReader.offer(in: noise + card), offer)
    }

    func testNotreBanniereNEstPasRelue() {
        let banner = [ScreenLine("32 €/h", height: 9), ScreenLine("9,51 € net · 18 min · 7,6 km", height: 9)]
        XCTAssertNil(ScreenReader.offer(in: banner))
        XCTAssertEqual(ScreenReader.offer(in: banner + card), offer)
    }

    func testToutSurUneLigne() {
        XCTAssertEqual(ScreenReader.offer(in: [ScreenLine("14,20 € · 3 min (1,2 km) · 12 min (6,4 km)")]), offer)
    }

    func testEcranSansOffre() {
        XCTAssertNil(ScreenReader.offer(in: []))
        XCTAssertNil(ScreenReader.offer(in: [ScreenLine("85,40 €"), ScreenLine("Vous êtes en ligne")]))
        XCTAssertNil(ScreenReader.offer(in: [ScreenLine("12 min (6,4 km)")]))
    }

    func testUneOffreNEstAccepteeQuUneFois() {
        var gate = OfferGate()
        let start = Date(timeIntervalSince1970: 0)
        XCTAssertNil(gate.accept(offer, at: start), "première lecture : à confirmer")
        XCTAssertEqual(gate.accept(offer, at: start.addingTimeInterval(1)), offer)
        XCTAssertNil(gate.accept(offer, at: start.addingTimeInterval(2)))
        XCTAssertNil(gate.accept(nil, at: start.addingTimeInterval(3)))
        XCTAssertNil(gate.accept(offer, at: start.addingTimeInterval(61)))
        XCTAssertEqual(gate.accept(offer, at: start.addingTimeInterval(62)), offer)
    }

    #if canImport(CoreText)
    /// Bout en bout : on dessine une carte d'offre et la vraie reconnaissance d'Apple la lit.
    func testReconnaissanceSurUneImage() throws {
        let cards: [(rows: [(String, CGFloat, CGFloat)], expected: RideOffer)] = [
            ([
                ("85,40 €", 54, 2350), ("UberX", 48, 1150), ("14,20 €", 120, 980), ("À 3 min (1,2 km)", 51, 850),
                ("12 rue de Rivoli, Paris", 42, 780), ("Trajet de 12 min (6,4 km)", 51, 660), ("Accepter", 60, 300),
            ], offer),
            ([
                ("99,99 € · 45 min · 21,5 km", 44, 2290), ("Course 38 min (19,4 km) · 0,83 €/km", 44, 2225),
                ("UberX", 48, 1300), ("12,64 €", 120, 1130), ("Montant net de frais", 48, 1000),
                ("6 min • 1.2 km", 56, 830), ("5 Rue des Exemples, 75000,", 46, 760), ("Ville-sur-Seine", 46, 700),
                ("4,84", 46, 620), ("Course de 11.2 km", 56, 490), ("P12, Ville-le-Roi", 46, 420),
                ("Mise en relation", 54, 250),
            ], realOffer(12.64, 6, 1.2, 11.2)),
        ]
        for card in cards {
            for dark in [false, true] {
                let lines = try TextRecognizer.lines(in: drawCard(card.rows, dark: dark))
                XCTAssertEqual(ScreenReader.offer(in: lines), card.expected, "sombre=\(dark) lignes=\(lines)")
            }
        }
    }

    private func drawCard(_ rows: [(String, CGFloat, CGFloat)], dark: Bool) throws -> CGImage {
        let size = CGSize(width: 1179, height: 2556)
        let context = try XCTUnwrap(CGContext(
            data: nil, width: Int(size.width), height: Int(size.height), bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.setFillColor(CGColor(gray: dark ? 0.08 : 1, alpha: 1))
        context.fill(CGRect(origin: .zero, size: size))
        let color = CGColor(gray: dark ? 1 : 0, alpha: 1)
        for (text, fontSize, y) in rows {
            let font = CTFontCreateWithName("Helvetica-Bold" as CFString, fontSize, nil)
            let attributes = [kCTFontAttributeName: font, kCTForegroundColorAttributeName: color] as CFDictionary
            let string = try XCTUnwrap(CFAttributedStringCreate(nil, text as CFString, attributes))
            context.textPosition = CGPoint(x: 70, y: y)
            CTLineDraw(CTLineCreateWithAttributedString(string), context)
        }
        return try XCTUnwrap(context.makeImage())
    }
    #endif
}
