// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "ScoreCore",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "ScoreCore", targets: ["ScoreCore"])],
    targets: [
        .target(name: "ScoreCore"),
        .testTarget(name: "ScoreCoreTests", dependencies: ["ScoreCore"]),
    ]
)
