import XCTest
@testable import ScoreCore

final class ProfitCalculatorTests: XCTestCase {
    private struct SharedCase: Decodable {
        let nom, date, texte, message: String
    }

    /// Mêmes cas que le raccourci : les deux versions doivent donner exactement la même notification.
    func testCasPartagesAvecLeRaccourci() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../cas.json")
        let cases = try JSONDecoder().decode([SharedCase].self, from: Data(contentsOf: url))
        XCTAssertGreaterThan(cases.count, 10)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm"
        for item in cases {
            let lines = item.texte.split(separator: "\n").map {
                ScreenLine(String($0), height: $0.hasSuffix("€") ? 5 : 2)
            }
            let offer = try XCTUnwrap(ScreenReader.offer(in: lines), item.nom)
            let date = try XCTUnwrap(formatter.date(from: item.date))
            let content = BannerContent(score: ProfitCalculator.calculate(offer, settings: RideSettings(), at: date))
            XCTAssertEqual("\(content.title)\n\(content.details)", item.message, item.nom)
        }
    }

    func testReferenceSAdapteAuxOffresRecues() {
        func rate(_ net: Double?) -> Double {
            let offers = net.map { Array(repeating: SeenOffer(date: Date(), net: $0, minutes: 30), count: 100) } ?? []
            return MarketReference.hourlyRate(offers: offers, settings: RideSettings())
        }
        XCTAssertGreaterThan(rate(20), rate(nil))
        XCTAssertLessThan(rate(8), rate(nil))
        XCTAssertEqual(rate(1), 15)
    }

    func testNetNegatifEtDivisionParZero() {
        let settings = RideSettings(costPerKm: 1, fixedMarginMinutes: 0)
        let negative = ProfitCalculator.calculate(RideOffer(price: 5, pickup: .none, trip: Leg(minutes: 60, km: 10)), settings: settings)
        XCTAssertEqual(negative.level, .red)
        let empty = ProfitCalculator.calculate(RideOffer(price: 10, pickup: .none, trip: .none), settings: settings)
        XCTAssertEqual(empty.hourlyRate, 0)
        XCTAssertEqual(empty.netPerKm, 0)
    }
}
