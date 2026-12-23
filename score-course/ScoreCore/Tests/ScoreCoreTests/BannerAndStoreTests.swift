import XCTest
@testable import ScoreCore

final class BannerAndStoreTests: XCTestCase {
    private let score = RideScore(
        price: 14.2, net: 9.5, hourlyRate: 31.7, netPerKm: 1.25, minutes: 18, km: 7.6, returnKm: 0,
        isEstimated: true, rawTripMinutes: 12, marketRate: 26.3, meetsTarget: true, level: .green
    )

    func testTexteEtDureeDeLaBanniere() {
        let content = BannerContent(score: score)
        XCTAssertEqual(content.title, "🟢⭐️ 32 €/h (marché 26 €/h)")
        XCTAssertEqual(content.details, "9,50 € net · ≈ 18 min · 7,6 km")
        XCTAssertEqual(content.duration, 12 * 0.45, accuracy: 1e-9)
    }

    func testDureeBornee() {
        func duration(_ words: Int) -> TimeInterval {
            BannerContent(level: .red, headline: "mot", details: Array(repeating: "mot", count: words - 1).joined(separator: " ")).duration
        }
        XCTAssertEqual(duration(2), 3.5)
        XCTAssertEqual(duration(40), 8)
    }

    func testStockage() throws {
        let name = "test-\(UUID())"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        let store = SharedStore(defaults: defaults)
        XCTAssertEqual(store.settings, RideSettings())
        store.settings.commissionPercent = 20
        XCTAssertEqual(SharedStore(defaults: defaults).settings.commissionPercent, 20)

        let start = Date(timeIntervalSince1970: 0)
        for index in 0..<25 { store.add(RideRecord(date: start.addingTimeInterval(Double(index)), score: score)) }
        XCTAssertEqual(store.history.count, 20)
        XCTAssertEqual(store.seenOffers.count, 25)
        let ride = try XCTUnwrap(store.history.first)
        store.setActualTripMinutes(15, for: ride)
        store.setActualTripMinutes(18, for: ride)
        XCTAssertEqual(store.measures, [TripMeasure(rideID: ride.id, estimated: 12, actual: 18)], "la dernière saisie remplace")
        XCTAssertEqual(store.history.first?.date, start.addingTimeInterval(24))

        XCTAssertFalse(store.isReading(at: start))
        store.markReading(at: start)
        XCTAssertTrue(store.isReading(at: start.addingTimeInterval(5)))
        XCTAssertFalse(store.isReading(at: start.addingTimeInterval(10)))
    }
}
