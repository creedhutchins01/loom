import net from 'node:net'
import {
  PacketId,
  encodeController,
  encodePacket,
  takePacket,
  u32,
  type Controller,
} from '../../electron/openrgb/protocol'

export interface CapturedPacket {
  devId: number
  id: number
  payload: Buffer
}

export async function startMock(options: {
  serverProtocol?: number
  replyToVersion?: boolean
  port?: number
  devices: Controller[]
}): Promise<{ port: number; packets: CapturedPacket[]; close: () => Promise<void> }> {
  const packets: CapturedPacket[] = []
  const serverProtocol = options.serverProtocol ?? 5
  const replyToVersion = options.replyToVersion !== false
  const sockets = new Set<net.Socket>()
  const server = net.createServer((socket) => {
    sockets.add(socket)
    socket.setNoDelay(true)
    let buffer = Buffer.alloc(0)
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      try {
        for (;;) {
          const next = takePacket(buffer)
          if (!next) break
          buffer = Buffer.from(next.rest)
          const packet = next.packet
          if (packet.id === PacketId.RequestProtocolVersion) {
            if (!replyToVersion) continue
            socket.write(encodePacket(0, PacketId.RequestProtocolVersion, u32(serverProtocol)))
            continue
          }
          if (packet.id === PacketId.RequestControllerCount) {
            socket.write(encodePacket(0, PacketId.RequestControllerCount, u32(options.devices.length)))
            continue
          }
          if (packet.id === PacketId.RequestControllerData) {
            const protocol = packet.payload.length >= 4 ? packet.payload.readUInt32LE(0) : 0
            const device = options.devices[packet.devId]
            if (!device) {
              socket.destroy()
              return
            }
            socket.write(
              encodePacket(packet.devId, PacketId.RequestControllerData, encodeController(protocol, device)),
            )
            continue
          }
          packets.push(packet)
        }
      } catch {
        socket.destroy()
      }
    })
    socket.on('close', () => {
      sockets.delete(socket)
    })
  })

  await new Promise<void>((resolve) => {
    server.listen(options.port ?? 0, '127.0.0.1', () => resolve())
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('mock OpenRGB did not bind')
  return {
    port: address.port,
    packets,
    close: () =>
      new Promise((resolve, reject) => {
        for (const socket of sockets) socket.destroy()
        server.close((error) => {
          if (error) reject(error)
          else resolve()
        })
      }),
  }
}
