import Foundation

/// Packet types streamed over local loopback TCP (`127.0.0.1`) from the ReplayKit Broadcast Extension
/// to the Main App. Keeping ASR/OCR in the Main App avoids the Extension's 50 MB RAM Jetsam limit
/// and allows direct Speech Recognition permission handling.
enum IPCPacketType: UInt8 {
    /// 16 kHz, 1-channel, signed 16-bit little-endian linear PCM audio from ReplayKit `.audioApp`.
    case audioPCM16k = 1
    /// Cropped JPEG video frame covering the configured subtitle region.
    case videoCroppedJPEG = 2
    /// JSON-encoded `BroadcastStatusPayload`.
    case statusJSON = 3
    /// Keep-alive heartbeat packet (empty payload).
    case heartbeat = 4
    /// JSON-encoded `CaptureSettings` pushed live from Main App to Broadcast Extension over TCP.
    case settingsJSON = 5
}

struct BroadcastStatusPayload: Codable, Equatable {
    let isActive: Bool
    let sampleRate: Int
    let videoWidth: Int
    let videoHeight: Int
    let message: String?
    let timestamp: TimeInterval

    init(
        isActive: Bool,
        sampleRate: Int = 16_000,
        videoWidth: Int = 0,
        videoHeight: Int = 0,
        message: String? = nil,
        timestamp: TimeInterval = Date().timeIntervalSince1970
    ) {
        self.isActive = isActive
        self.sampleRate = sampleRate
        self.videoWidth = videoWidth
        self.videoHeight = videoHeight
        self.message = message
        self.timestamp = timestamp
    }
}

/// Wire format: `[1-byte packet type][4-byte big-endian UInt32 payload length][payload bytes]`.
enum IPCPacketCodec {
    static let headerSize = 5
    /// Hard safety ceiling per packet (2 MB) to prevent malformed frames from causing memory spikes.
    static let maxPayloadBytes = 2 * 1024 * 1024

    static func encode(type: IPCPacketType, payload: Data) -> Data {
        var packet = Data(capacity: headerSize + payload.count)
        packet.append(type.rawValue)
        var lengthBE = UInt32(payload.count).bigEndian
        withUnsafeBytes(of: &lengthBE) { packet.append(contentsOf: $0) }
        packet.append(payload)
        return packet
    }
}

/// Stateful incremental frame parser for TCP byte streams.
final class IPCStreamDecoder {
    private var buffer = Data()

    func reset() {
        buffer.removeAll(keepingCapacity: false)
    }

    func append(_ data: Data, onPacket: (IPCPacketType, Data) -> Void) {
        buffer.append(data)

        while buffer.count >= IPCPacketCodec.headerSize {
            let rawType = buffer[buffer.startIndex]
            let lenStart = buffer.index(buffer.startIndex, offsetBy: 1)
            let lenEnd = buffer.index(buffer.startIndex, offsetBy: 5)
            let lengthBytes = buffer[lenStart..<lenEnd]
            let payloadLength = Int(
                UInt32(lengthBytes[lengthBytes.startIndex]) << 24 |
                UInt32(lengthBytes[lengthBytes.index(lengthBytes.startIndex, offsetBy: 1)]) << 16 |
                UInt32(lengthBytes[lengthBytes.index(lengthBytes.startIndex, offsetBy: 2)]) << 8 |
                UInt32(lengthBytes[lengthBytes.index(lengthBytes.startIndex, offsetBy: 3)])
            )

            guard payloadLength >= 0, payloadLength <= IPCPacketCodec.maxPayloadBytes else {
                // Framing desynced; clear buffer to recover cleanly.
                buffer.removeAll(keepingCapacity: false)
                return
            }

            let totalFrameSize = IPCPacketCodec.headerSize + payloadLength
            guard buffer.count >= totalFrameSize else {
                return
            }

            let payloadStart = buffer.index(buffer.startIndex, offsetBy: IPCPacketCodec.headerSize)
            let payloadEnd = buffer.index(buffer.startIndex, offsetBy: totalFrameSize)
            let payload = Data(buffer[payloadStart..<payloadEnd])
            buffer.removeSubrange(buffer.startIndex..<payloadEnd)

            if let packetType = IPCPacketType(rawValue: rawType) {
                onPacket(packetType, payload)
            }
        }
    }
}
