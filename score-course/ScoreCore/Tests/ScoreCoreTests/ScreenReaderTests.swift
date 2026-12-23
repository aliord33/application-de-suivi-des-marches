import CoreText
import XCTest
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

    /// Bout en bout : on dessine une fausse carte d'offre et la vraie reconnaissance d'Apple la lit.
    func testReconnaissanceSurUneImage() throws {
        for dark in [false, true] {
            let image = try drawCard(dark: dark)
            let lines = try TextRecognizer.lines(in: image)
            XCTAssertEqual(ScreenReader.offer(in: lines), offer, "sombre=\(dark) lignes=\(lines)")
        }
    }

    private func drawCard(dark: Bool) throws -> CGImage {
        let size = CGSize(width: 1179, height: 2556)
        let context = try XCTUnwrap(CGContext(
            data: nil, width: Int(size.width), height: Int(size.height), bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.setFillColor(CGColor(gray: dark ? 0.08 : 1, alpha: 1))
        context.fill(CGRect(origin: .zero, size: size))
        let color = CGColor(gray: dark ? 1 : 0, alpha: 1)
        let rows: [(String, CGFloat, CGFloat)] = [
            ("85,40 €", 54, 2350), ("UberX", 48, 1150), ("14,20 €", 120, 980),
            ("À 3 min (1,2 km)", 51, 850), ("12 rue de Rivoli, Paris", 42, 780),
            ("Trajet de 12 min (6,4 km)", 51, 660), ("Accepter", 60, 300),
        ]
        for (text, fontSize, y) in rows {
            let font = CTFontCreateWithName("Helvetica-Bold" as CFString, fontSize, nil)
            let attributes = [kCTFontAttributeName: font, kCTForegroundColorAttributeName: color] as CFDictionary
            let string = try XCTUnwrap(CFAttributedStringCreate(nil, text as CFString, attributes))
            context.textPosition = CGPoint(x: 70, y: y)
            CTLineDraw(CTLineCreateWithAttributedString(string), context)
        }
        return try XCTUnwrap(context.makeImage())
    }
}
