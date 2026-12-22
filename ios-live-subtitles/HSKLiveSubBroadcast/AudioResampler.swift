import CoreMedia
import Foundation

/// Converts ReplayKit `.audioApp` CMSampleBuffers (which on iPadOS are typically 44.1/48 kHz
/// Big-Endian Signed Int16 stereo LPCM, or Float32 planar/interleaved) into clean
/// 16 kHz, 1-channel, Little-Endian Int16 PCM suitable for Apple's `SFSpeechRecognizer`.
enum AudioResampler {
    static let targetSampleRate: Double = 16_000.0

    static func convertToPCM16kMono(_ sampleBuffer: CMSampleBuffer) -> Data? {
        guard let formatDesc = CMSampleBufferGetFormatDescription(sampleBuffer),
              let asbdPtr = CMAudioFormatDescriptionGetStreamBasicDescription(formatDesc) else {
            return nil
        }
        let asbd = asbdPtr.pointee
        guard asbd.mFormatID == kAudioFormatLinearPCM,
              asbd.mSampleRate > 0,
              asbd.mChannelsPerFrame > 0 else {
            return nil
        }

        let isFloat = (asbd.mFormatFlags & kAudioFormatFlagIsFloat) != 0
        let isBigEndian = (asbd.mFormatFlags & kAudioFormatFlagIsBigEndian) != 0
        let isNonInterleaved = (asbd.mFormatFlags & kAudioFormatFlagIsNonInterleaved) != 0
        let channels = Int(asbd.mChannelsPerFrame)

        // Query needed AudioBufferList size first (handles multi-buffer non-interleaved layouts safely).
        var bufferListSize = 0
        CMSampleBufferGetAudioBufferListWithRetainedBlockBuffer(
            sampleBuffer,
            bufferListSizeNeededOut: &bufferListSize,
            bufferListOut: nil,
            bufferListSize: 0,
            blockBufferAllocator: nil,
            blockBufferMemoryAllocator: nil,
            flags: 0,
            blockBufferOut: nil
        )
        guard bufferListSize > 0 else { return nil }

        let rawABL = UnsafeMutableRawPointer.allocate(
            byteCount: bufferListSize,
            alignment: MemoryLayout<AudioBufferList>.alignment
        )
        defer { rawABL.deallocate() }
        let ablPtr = rawABL.bindMemory(to: AudioBufferList.self, capacity: 1)

        var blockBuffer: CMBlockBuffer?
        let status = CMSampleBufferGetAudioBufferListWithRetainedBlockBuffer(
            sampleBuffer,
            bufferListSizeNeededOut: nil,
            bufferListOut: ablPtr,
            bufferListSize: bufferListSize,
            blockBufferAllocator: nil,
            blockBufferMemoryAllocator: nil,
            flags: kCMSampleBufferFlag_AudioBufferList_Assure16ByteAlignment,
            blockBufferOut: &blockBuffer
        )
        guard status == noErr else { return nil }

        let buffers = UnsafeMutableAudioBufferListPointer(ablPtr)
        guard !buffers.isEmpty else { return nil }

        // Extract normalized mono Float32 samples [-1.0, 1.0].
        let monoSamples: [Float]
        if isFloat && asbd.mBitsPerChannel == 32 {
            monoSamples = extractFloat32Mono(
                buffers: buffers,
                channels: channels,
                isBigEndian: isBigEndian,
                isNonInterleaved: isNonInterleaved
            )
        } else if !isFloat && asbd.mBitsPerChannel == 16 {
            monoSamples = extractInt16Mono(
                buffers: buffers,
                channels: channels,
                isBigEndian: isBigEndian,
                isNonInterleaved: isNonInterleaved
            )
        } else {
            return nil
        }

        guard !monoSamples.isEmpty else { return nil }

        // Resample to 16 kHz using linear interpolation and encode to Little-Endian Int16.
        let srcRate = asbd.mSampleRate
        let ratio = srcRate / targetSampleRate
        let outCount = max(1, Int(Double(monoSamples.count) / ratio))
        var outData = Data(count: outCount * MemoryLayout<Int16>.size)

        outData.withUnsafeMutableBytes { rawOut in
            let dst = rawOut.bindMemory(to: Int16.self)
            let lastIndex = monoSamples.count - 1
            for i in 0..<outCount {
                let srcPos = Double(i) * ratio
                let idx0 = min(Int(srcPos), lastIndex)
                let idx1 = min(idx0 + 1, lastIndex)
                let frac = Float(srcPos - Double(idx0))
                let sample = monoSamples[idx0] * (1.0 - frac) + monoSamples[idx1] * frac
                let clamped = max(-1.0, min(1.0, sample))
                dst[i] = Int16(clamped * 32767.0).littleEndian
            }
        }

        return outData
    }

    private static func extractInt16Mono(
        buffers: UnsafeMutableAudioBufferListPointer,
        channels: Int,
        isBigEndian: Bool,
        isNonInterleaved: Bool
    ) -> [Float] {
        let scale: Float = 1.0 / 32768.0
        if isNonInterleaved && buffers.count >= channels {
            guard let firstData = buffers[0].mData else { return [] }
            let frameCount = Int(buffers[0].mDataByteSize) / MemoryLayout<Int16>.size
            guard frameCount > 0 else { return [] }
            var mono = [Float](repeating: 0, count: frameCount)
            let invCh = 1.0 / Float(channels)
            for ch in 0..<channels {
                guard let ptr = buffers[ch].mData?.assumingMemoryBound(to: Int16.self) else { continue }
                for i in 0..<frameCount {
                    let raw = isBigEndian ? Int16(bigEndian: ptr[i]) : Int16(littleEndian: ptr[i])
                    mono[i] += Float(raw) * scale * invCh
                }
            }
            _ = firstData
            return mono
        } else {
            guard let ptr = buffers[0].mData?.assumingMemoryBound(to: Int16.self) else { return [] }
            let totalSamples = Int(buffers[0].mDataByteSize) / MemoryLayout<Int16>.size
            let frameCount = totalSamples / max(1, channels)
            guard frameCount > 0 else { return [] }
            var mono = [Float](repeating: 0, count: frameCount)
            let invCh = 1.0 / Float(channels)
            for i in 0..<frameCount {
                var sum: Float = 0
                let base = i * channels
                for ch in 0..<channels {
                    let raw = isBigEndian ? Int16(bigEndian: ptr[base + ch]) : Int16(littleEndian: ptr[base + ch])
                    sum += Float(raw) * scale
                }
                mono[i] = sum * invCh
            }
            return mono
        }
    }

    private static func extractFloat32Mono(
        buffers: UnsafeMutableAudioBufferListPointer,
        channels: Int,
        isBigEndian: Bool,
        isNonInterleaved: Bool
    ) -> [Float] {
        if isNonInterleaved && buffers.count >= channels {
            let frameCount = Int(buffers[0].mDataByteSize) / MemoryLayout<Float>.size
            guard frameCount > 0 else { return [] }
            var mono = [Float](repeating: 0, count: frameCount)
            let invCh = 1.0 / Float(channels)
            for ch in 0..<channels {
                guard let rawPtr = buffers[ch].mData else { continue }
                if isBigEndian {
                    let u32 = rawPtr.assumingMemoryBound(to: UInt32.self)
                    for i in 0..<frameCount {
                        mono[i] += Float(bitPattern: UInt32(bigEndian: u32[i])) * invCh
                    }
                } else {
                    let f32 = rawPtr.assumingMemoryBound(to: Float.self)
                    for i in 0..<frameCount {
                        mono[i] += f32[i] * invCh
                    }
                }
            }
            return mono
        } else {
            guard let rawPtr = buffers[0].mData else { return [] }
            let totalSamples = Int(buffers[0].mDataByteSize) / MemoryLayout<Float>.size
            let frameCount = totalSamples / max(1, channels)
            guard frameCount > 0 else { return [] }
            var mono = [Float](repeating: 0, count: frameCount)
            let invCh = 1.0 / Float(channels)
            if isBigEndian {
                let u32 = rawPtr.assumingMemoryBound(to: UInt32.self)
                for i in 0..<frameCount {
                    var sum: Float = 0
                    let base = i * channels
                    for ch in 0..<channels {
                        sum += Float(bitPattern: UInt32(bigEndian: u32[base + ch]))
                    }
                    mono[i] = sum * invCh
                }
            } else {
                let f32 = rawPtr.assumingMemoryBound(to: Float.self)
                for i in 0..<frameCount {
                    var sum: Float = 0
                    let base = i * channels
                    for ch in 0..<channels {
                        sum += f32[base + ch]
                    }
                    mono[i] = sum * invCh
                }
            }
            return mono
        }
    }
}
