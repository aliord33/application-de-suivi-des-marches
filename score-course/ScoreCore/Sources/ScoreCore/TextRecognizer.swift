#if canImport(Vision)
import CoreGraphics
import CoreVideo
import ImageIO
import Vision

/// Reconnaissance de texte d'Apple, exécutée sur l'appareil.
public enum TextRecognizer {
    public static func lines(in buffer: CVPixelBuffer, orientation: CGImagePropertyOrientation) throws -> [ScreenLine] {
        try lines(with: VNImageRequestHandler(cvPixelBuffer: buffer, orientation: orientation))
    }

    public static func lines(in image: CGImage) throws -> [ScreenLine] {
        try lines(with: VNImageRequestHandler(cgImage: image))
    }

    private static func lines(with handler: VNImageRequestHandler) throws -> [ScreenLine] {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages = ["fr-FR"]
        // La correction linguistique abîme les nombres et les unités.
        request.usesLanguageCorrection = false
        try handler.perform([request])

        let boxes = (request.results ?? []).compactMap { result in
            result.topCandidates(1).first.map { (text: $0.string, box: result.boundingBox) }
        }
        return readingOrder(boxes).map { ScreenLine($0.text, height: $0.box.height) }
    }

    /// De haut en bas, puis de gauche à droite sur une même rangée (l'origine de Vision est en bas).
    private static func readingOrder(_ boxes: [(text: String, box: CGRect)]) -> [(text: String, box: CGRect)] {
        var rows: [[(text: String, box: CGRect)]] = []
        for item in boxes.sorted(by: { $0.box.midY > $1.box.midY }) {
            if let first = rows.last?.first, first.box.midY - item.box.midY < min(first.box.height, item.box.height) / 2 {
                rows[rows.count - 1].append(item)
            } else {
                rows.append([item])
            }
        }
        return rows.flatMap { $0.sorted { $0.box.minX < $1.box.minX } }
    }
}
#endif
