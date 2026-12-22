import Foundation
import Network

/// Local loopback (`127.0.0.1`) TCP server hosted by the main iPadOS app.
/// Receives downsampled audio and cropped subtitle frames from `HSKLiveSubBroadcast`.
final class IPCServer {
    var onAudioPCM16k: ((Data) -> Void)?
    var onVideoCroppedJPEG: ((Data) -> Void)?
    var onBroadcastStatus: ((BroadcastStatusPayload) -> Void)?
    var onConnectionStateChanged: ((Bool) -> Void)?

    private let queue = DispatchQueue(label: "com.focusultamo.hsklivesub.ipc.server", qos: .userInitiated)
    private var listener: NWListener?
    private var activeConnection: NWConnection?
    private let decoder = IPCStreamDecoder()
    private var isStarted = false

    func start() {
        queue.async { [weak self] in
            guard let self, !self.isStarted else { return }
            self.startListenerLocked()
        }
    }

    func stop() {
        queue.async { [weak self] in
            guard let self else { return }
            self.isStarted = false
            self.activeConnection?.cancel()
            self.activeConnection = nil
            self.listener?.cancel()
            self.listener = nil
            self.decoder.reset()
            self.onConnectionStateChanged?(false)
        }
    }

    private func startListenerLocked() {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        params.requiredLocalEndpoint = NWEndpoint.hostPort(
            host: NWEndpoint.Host.ipv4(.loopback),
            port: .any
        )
        if let tcpOptions = params.defaultProtocolStack.transportProtocol as? NWProtocolTCP.Options {
            tcpOptions.noDelay = true
        }

        do {
            let listener = try NWListener(using: params)
            self.listener = listener
            self.isStarted = true

            listener.stateUpdateHandler = { [weak self] state in
                guard let self else { return }
                switch state {
                case .ready:
                    if let port = listener.port?.rawValue {
                        self.publishPortToAppGroup(port)
                    }
                case .failed:
                    self.isStarted = false
                    listener.cancel()
                    self.queue.asyncAfter(deadline: .now() + 1.0) { [weak self] in
                        self?.startListenerLocked()
                    }
                default:
                    break
                }
            }

            listener.newConnectionHandler = { [weak self] connection in
                self?.acceptConnectionLocked(connection)
            }

            listener.start(queue: queue)
        } catch {
            self.isStarted = false
        }
    }

    private func acceptConnectionLocked(_ connection: NWConnection) {
        activeConnection?.cancel()
        activeConnection = connection
        decoder.reset()

        connection.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
                self.onConnectionStateChanged?(true)
                self.receiveLoopLocked(on: connection)
            case .failed, .cancelled:
                if self.activeConnection === connection {
                    self.activeConnection = nil
                    self.decoder.reset()
                    self.onConnectionStateChanged?(false)
                }
            default:
                break
            }
        }

        connection.start(queue: queue)
    }

    private func receiveLoopLocked(on connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65_536) { [weak self] data, _, isComplete, error in
            guard let self else { return }

            if let data, !data.isEmpty {
                self.decoder.append(data) { [weak self] packetType, payload in
                    guard let self else { return }
                    switch packetType {
                    case .audioPCM16k:
                        self.onAudioPCM16k?(payload)
                    case .videoCroppedJPEG:
                        self.onVideoCroppedJPEG?(payload)
                    case .statusJSON:
                        if let status = try? JSONDecoder().decode(BroadcastStatusPayload.self, from: payload) {
                            self.onBroadcastStatus?(status)
                        }
                    case .heartbeat:
                        break
                    }
                }
            }

            if isComplete || error != nil {
                connection.cancel()
                if self.activeConnection === connection {
                    self.activeConnection = nil
                    self.decoder.reset()
                    self.onConnectionStateChanged?(false)
                }
                return
            }

            self.receiveLoopLocked(on: connection)
        }
    }

    private func publishPortToAppGroup(_ port: UInt16) {
        guard let url = AppGroupConfig.ipcPortFileURL else { return }
        try? String(port).write(to: url, atomically: true, encoding: .utf8)
    }
}
