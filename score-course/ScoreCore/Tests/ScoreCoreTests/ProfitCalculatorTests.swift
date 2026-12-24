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
        let calendar = Calendar(identifier: .gregorian)
        let day = calendar.date(from: DateComponents(year: 2026, month: 12, day: 22, hour: 14))!
        let night = calendar.date(from: DateComponents(year: 2026, month: 12, day: 22, hour: 23))!
        func rate(_ net: Double?, seenAt date: Date? = nil) -> Double {
            let offer = net.map { SeenOffer(date: date ?? day, net: $0, minutes: 30) }
            let offers = offer.map { Array(repeating: $0, count: 100) } ?? []
            return MarketReference.hourlyRate(offers: offers, settings: RideSettings(), at: day, calendar: calendar)
        }
        XCTAssertLessThan(rate(20, seenAt: night), rate(20))
        XCTAssertGreaterThan(rate(20), rate(nil))
        XCTAssertLessThan(rate(8), rate(nil))
        XCTAssertEqual(rate(1), 15)
    }

    func testDureesReellesCorrigentLEstimation() {
        func measure(_ estimated: Int, _ actual: Int) -> TripMeasure { TripMeasure(rideID: UUID(), estimated: estimated, actual: actual) }
        XCTAssertEqual(TripMeasure.correction([]), 1)
        XCTAssertEqual(TripMeasure.correction([measure(30, 45), measure(30, 45)]), 1.25)
        let offer = RideOffer(price: 20, pickup: Leg(minutes: 5, km: 2), trip: Leg(minutes: nil, km: 20), isNetOfFees: true)
        let before = ProfitCalculator.calculate(offer, settings: RideSettings())
        let after = ProfitCalculator.calculate(offer, settings: RideSettings(), learnedCorrection: 1.25)
        XCTAssertGreaterThan(after.minutes, before.minutes)
        XCTAssertEqual(after.rawTripMinutes, before.rawTripMinutes)
    }

    func testNetNegatifEtDivisionParZero() {
        let settings = RideSettings(costPerKm: 1, fixedMarginMinutes: 0)
        let negative = ProfitCalculator.calculate(RideOffer(price: 5, pickup: .none, trip: Leg(minutes: 60, km: 10)), settings: settings)
        XCTAssertEqual(negative.level, .red)
        let empty = ProfitCalculator.calculate(RideOffer(price: 10, pickup: .none, trip: .none), settings: settings)
        XCTAssertEqual(empty.hourlyRate, 0)
        XCTAssertEqual(empty.paidPerKm, 0)
    }
}
