import Foundation
import Network

/// Lightweight local loopback TCP client (`127.0.0.1`) used inside the ReplayKit Broadcast Upload Extension
/// to stream 16 kHz PCM audio and cropped subtitle JPEGs to the main app without exceeding the 50 MB RAM cap.
/// Supports both App Group port discovery and direct fixed-port fallback (`127.0.0.1:48921`) for free Apple ID sideloading,
/// plus receives live `CaptureSettings` updates pushed from the main app over the same TCP socket.
final class IPCClient {
    var onSettingsReceived: ((CaptureSettings) -> Void)?

    private let queue = DispatchQueue(label: "com.focusultamo.hsklivesub.ipc.client", qos: .userInitiated)
    private var connection: NWConnection?
    private let decoder = IPCStreamDecoder()
    private var isReady = false
    private var isStopped = false
    private var inFlightCount = 0
    private let maxInFlightPackets = 8
    private var reconnectWorkItem: DispatchWorkItem?

    func start() {
        queue.async { [weak self] in
            self?.isStopped = false
            self?.connectLocked()
        }
    }

    func stop() {
        queue.async { [weak self] in
            guard let self else { return }
            self.isStopped = true
            self.reconnectWorkItem?.cancel()
            self.reconnectWorkItem = nil
            self.isReady = false
            self.connection?.cancel()
            self.connection = nil
            self.decoder.reset()
        }
    }

    /// Sends a length-prefixed packet if connected; drops frames under backpressure to keep memory flat.
    func send(type: IPCPacketType, payload: Data) {
        queue.async { [weak self] in
            guard let self, !self.isStopped else { return }
            guard self.isReady, let connection = self.connection else { return }
            guard self.inFlightCount < self.maxInFlightPackets else { return }

            let framed = IPCPacketCodec.encode(type: type, payload: payload)
            self.inFlightCount += 1
            connection.send(content: framed, completion: .contentProcessed { [weak self] error in
                guard let self else { return }
                self.inFlightCount = max(0, self.inFlightCount - 1)
                if error != nil {
                    self.handleDisconnectLocked()
                }
            })
        }
    }

    private func connectLocked() {
        guard !isStopped else { return }
        reconnectWorkItem?.cancel()
        reconnectWorkItem = nil

        let port = readServerPort() ?? NWEndpoint.Port(rawValue: AppGroupConfig.fallbackLoopbackPort)!

        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        if let tcpOptions = params.defaultProtocolStack.transportProtocol as? NWProtocolTCP.Options {
            tcpOptions.noDelay = true
        }

        let conn = NWConnection(
            host: NWEndpoint.Host.ipv4(.loopback),
            port: port,
            using: params
        )
        self.connection = conn
        self.decoder.reset()
        self.isReady = false
        self.inFlightCount = 0

        conn.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
                self.isReady = true
                self.receiveLoopLocked(on: conn)
                let status = BroadcastStatusPayload(isActive: true, message: "connected")
                if let data = try? JSONEncoder().encode(status) {
                    let framed = IPCPacketCodec.encode(type: .statusJSON, payload: data)
                    conn.send(content: framed, completion: .contentProcessed { _ in })
                }
            case .failed, .cancelled:
                self.handleDisconnectLocked()
            default:
                break
            }
        }

        conn.start(queue: queue)
    }

    private func receiveLoopLocked(on connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16_384) { [weak self] data, _, isComplete, error in
            guard let self else { return }

            if let data, !data.isEmpty {
                self.decoder.append(data) { [weak self] packetType, payload in
                    guard let self else { return }
                    if packetType == .settingsJSON,
                       let updated = try? JSONDecoder().decode(CaptureSettings.self, from: payload) {
                        self.onSettingsReceived?(updated)
                    }
                }
            }

            if isComplete || error != nil {
                if self.connection === connection {
                    self.handleDisconnectLocked()
                }
                return
            }

            self.receiveLoopLocked(on: connection)
        }
    }

    private func handleDisconnectLocked() {
        isReady = false
        connection?.cancel()
        connection = nil
        decoder.reset()
        inFlightCount = 0
        if !isStopped {
            scheduleReconnectLocked()
        }
    }

    private func scheduleReconnectLocked() {
        guard !isStopped, reconnectWorkItem == nil else { return }
        let work = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.reconnectWorkItem = nil
            self.connectLocked()
        }
        reconnectWorkItem = work
        queue.asyncAfter(deadline: .now() + 1.0, execute: work)
    }

    private func readServerPort() -> NWEndpoint.Port? {
        guard let url = AppGroupConfig.ipcPortFileURL,
              let raw = try? String(contentsOf: url, encoding: .utf8)
                .trimmingCharacters(in: .whitespacesAndNewlines),
              let portInt = UInt16(raw),
              portInt > 0 else {
            return nil
        }
        return NWEndpoint.Port(rawValue: portInt)
    }
}
