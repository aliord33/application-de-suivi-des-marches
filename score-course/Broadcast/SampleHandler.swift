import ReplayKit
import ScoreCore

/// Reçoit l'image de l'écran pendant la diffusion et y cherche une offre de course.
/// Aucune image n'est enregistrée ni envoyée : chacune est lue en mémoire puis oubliée.
final class SampleHandler: RPBroadcastSampleHandler {
    /// iOS arrête l'extension au-delà d'environ 50 Mo : une seule image à la fois, à cadence réduite.
    private static let readInterval: TimeInterval = 0.7

    private let store = SharedStore()
    private var gate = OfferGate()
    private var lastRead = Date.distantPast

    override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
        store.markReading(at: Date())
    }

    override func broadcastFinished() {
        store.markReading(at: nil)
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with type: RPSampleBufferType) {
        guard type == .video, Date().timeIntervalSince(lastRead) >= Self.readInterval,
              let image = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        autoreleasepool {
            read(image, orientation: orientation(of: sampleBuffer))
        }
        // Mesuré après la lecture, pour laisser respirer un appareil lent.
        lastRead = Date()
    }

    private func read(_ image: CVPixelBuffer, orientation: CGImagePropertyOrientation) {
        let now = Date()
        store.markReading(at: now)
        guard let lines = try? TextRecognizer.lines(in: image, orientation: orientation),
              let offer = gate.accept(ScreenReader.offer(in: lines), at: now) else { return }
        let score = ProfitCalculator.calculate(
            offer,
            settings: store.settings,
            seenOffers: store.seenOffers,
            learnedCorrection: TripMeasure.correction(store.measures),
            at: now
        )
        BannerNotifier.show(BannerContent(score: score))
        store.add(RideRecord(date: now, score: score))
    }

    private func orientation(of sampleBuffer: CMSampleBuffer) -> CGImagePropertyOrientation {
        let value = CMGetAttachment(
            sampleBuffer, key: RPVideoSampleOrientationKey as CFString, attachmentModeOut: nil
        ) as? NSNumber
        return value.flatMap { CGImagePropertyOrientation(rawValue: $0.uint32Value) } ?? .up
    }
}
