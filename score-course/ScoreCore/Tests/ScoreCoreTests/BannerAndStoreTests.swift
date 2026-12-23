import XCTest
@testable import ScoreCore

final class BannerAndStoreTests: XCTestCase {
    private let score = RideScore(price: 14.2, net: 9.5, hourlyRate: 31.7, netPerKm: 1.25, minutes: 18, km: 7.6, isEstimated: false, level: .green)

    func testTexteEtDureeDeLaBanniere() {
        let content = BannerContent(score: score)
        XCTAssertEqual(content.headline, "32 €/h")
        XCTAssertEqual(content.details, "9,50 € net · 18 min · 7,6 km")
        XCTAssertEqual(content.duration, 9 * 0.45, accuracy: 1e-9)
    }

    func testDureeEstimeeSignalee() {
        let estimated = RideScore(price: 14.2, net: 9.5, hourlyRate: 31.7, netPerKm: 1.25, minutes: 18, km: 7.6, isEstimated: true, level: .green)
        let content = BannerContent(score: estimated)
        XCTAssertEqual(content.details, "9,50 € net · ≈ 18 min · 7,6 km")
        XCTAssertEqual(content.duration, 9 * 0.45, accuracy: 1e-9)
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
        XCTAssertEqual(store.history.first?.date, start.addingTimeInterval(24))

        XCTAssertFalse(store.isReading(at: start))
        store.markReading(at: start)
        XCTAssertTrue(store.isReading(at: start.addingTimeInterval(5)))
        XCTAssertFalse(store.isReading(at: start.addingTimeInterval(10)))
    }
}
