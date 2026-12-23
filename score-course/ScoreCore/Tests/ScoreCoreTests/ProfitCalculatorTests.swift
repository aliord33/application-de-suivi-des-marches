import XCTest
@testable import ScoreCore

final class ProfitCalculatorTests: XCTestCase {
    /// Sans frais, sur 60 min : le taux horaire est égal au prix.
    private let noCosts = RideSettings(commissionPercent: 0, costPerKm: 0, targetHourlyRate: 20, targetPerTripMinute: 0, fixedMarginMinutes: 0)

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
        XCTAssertEqual(score.level, .orange)
    }

    func testOffreNetteDeFraisSansDuree() {
        // Approche 6 min ; trajet estimé : 5 km à 20 km/h + 6,2 km à 50 km/h = 22 min ; marge 3 min.
        let offer = RideOffer(price: 12.64, pickup: Leg(minutes: 6, km: 1.2), trip: Leg(minutes: nil, km: 11.2), isNetOfFees: true)
        let score = ProfitCalculator.calculate(offer, settings: RideSettings())
        XCTAssertTrue(score.isEstimated)
        XCTAssertEqual(score.minutes, 31)
        XCTAssertEqual(score.net, 12.64 - 12.4 * 0.15, accuracy: 1e-9)
        XCTAssertEqual(score.hourlyRate, 10.78 / 31 * 60, accuracy: 1e-9)
        XCTAssertEqual(score.level, .red)
    }

    func testLObjectifLePlusExigeantSApplique() {
        func level(_ price: Double, pickup: Int, trip: Int) -> Level {
            let offer = RideOffer(price: price, pickup: Leg(minutes: pickup, km: 0), trip: Leg(minutes: trip, km: 0), isNetOfFees: true)
            return ProfitCalculator.calculate(offer, settings: RideSettings(fixedMarginMinutes: 0)).level
        }
        // 30 min de trajet : 1 €/min exige 30 €, plus que 30 €/h sur 40 min (20 €).
        XCTAssertEqual(level(30, pickup: 10, trip: 30), .green)
        XCTAssertEqual(level(29, pickup: 10, trip: 30), .orange)
        XCTAssertEqual(level(22, pickup: 10, trip: 30), .red)
        // Longue approche : 30 €/h sur 40 min (20 €) exige plus que 10 min à 1 €/min.
        XCTAssertEqual(level(20, pickup: 30, trip: 10), .green)
        XCTAssertEqual(level(14, pickup: 30, trip: 10), .red)
    }

    func testSeuils() {
        XCTAssertEqual(ride(20, noCosts).level, .green)
        XCTAssertEqual(ride(19.99, noCosts).level, .orange)
        XCTAssertEqual(ride(15, noCosts).level, .orange)
        XCTAssertEqual(ride(14.99, noCosts).level, .red)
    }

    func testNetNulOuNegatifEstRouge() {
        let settings = RideSettings(commissionPercent: 0, costPerKm: 1, targetHourlyRate: 0, targetPerTripMinute: 0, fixedMarginMinutes: 0)
        XCTAssertEqual(ride(10, settings).level, .red)
        XCTAssertEqual(ride(5, settings).level, .red)
    }

    func testPasDeDivisionParZero() {
        let score = ride(10, noCosts, trip: .none)
        XCTAssertEqual(score.netPerKm, 0)
        XCTAssertEqual(score.hourlyRate, 0)
    }
}
