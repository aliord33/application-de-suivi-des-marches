import XCTest
@testable import ScoreCore

final class ProfitCalculatorTests: XCTestCase {
    /// Sans frais, sur 60 min : le taux horaire est égal au prix.
    private let noCosts = RideSettings(commissionPercent: 0, costPerKm: 0, targetHourlyRate: 20, fixedMarginMinutes: 0)

    private func ride(_ price: Double, _ settings: RideSettings, trip: Leg = Leg(minutes: 60, km: 10)) -> RideScore {
        ProfitCalculator.calculate(RideOffer(price: price, pickup: .none, trip: trip), settings: settings)
    }

    func testReglagesParDefaut() {
        let offer = RideOffer(price: 14.20, pickup: Leg(minutes: 3, km: 1.2), trip: Leg(minutes: 12, km: 6.4))
        let score = ProfitCalculator.calculate(offer, settings: RideSettings())
        XCTAssertEqual(score.km, 7.6, accuracy: 1e-9)
        XCTAssertEqual(score.minutes, 18)
        XCTAssertEqual(score.net, 9.51, accuracy: 1e-9)
        XCTAssertEqual(score.hourlyRate, 31.7, accuracy: 1e-9)
        XCTAssertEqual(score.netPerKm, 9.51 / 7.6, accuracy: 1e-9)
        XCTAssertEqual(score.level, .green)
    }

    func testOffreNetteDeFraisSansDuree() {
        // Approche 6 min ; trajet estimé : 5 km à 20 km/h + 6,2 km à 50 km/h = 22 min ; marge 3 min.
        let offer = RideOffer(price: 12.64, pickup: Leg(minutes: 6, km: 1.2), trip: Leg(minutes: nil, km: 11.2), isNetOfFees: true)
        let score = ProfitCalculator.calculate(offer, settings: RideSettings())
        XCTAssertTrue(score.isEstimated)
        XCTAssertEqual(score.minutes, 31)
        XCTAssertEqual(score.net, 12.64 - 12.4 * 0.15, accuracy: 1e-9)
        XCTAssertEqual(score.hourlyRate, 10.78 / 31 * 60, accuracy: 1e-9)
    }

    func testSeuils() {
        XCTAssertEqual(ride(20, noCosts).level, .green)
        XCTAssertEqual(ride(19.99, noCosts).level, .orange)
        XCTAssertEqual(ride(15, noCosts).level, .orange)
        XCTAssertEqual(ride(14.99, noCosts).level, .red)
    }

    func testNetNulOuNegatifEstRouge() {
        let settings = RideSettings(commissionPercent: 0, costPerKm: 1, targetHourlyRate: 0, fixedMarginMinutes: 0)
        XCTAssertEqual(ride(10, settings).level, .red)
        XCTAssertEqual(ride(5, settings).level, .red)
    }

    func testPasDeDivisionParZero() {
        let score = ride(10, noCosts, trip: .none)
        XCTAssertEqual(score.netPerKm, 0)
        XCTAssertEqual(score.hourlyRate, 0)
    }
}
