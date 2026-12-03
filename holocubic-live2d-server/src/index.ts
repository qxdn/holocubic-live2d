// Telemetry 必须在 Hono 创建 tracer 和 meter 前初始化。
import { shutdownTelemetry } from './telemetry.ts'
import { initCharacters } from './core/character/index.ts'
import { openDatabase } from './core/db/index.ts'
import { serve } from '@hono/node-server'
import { OpenAPIHono } from '@hono/zod-openapi'
import { MastraServer } from '@mastra/hono'
import type { AppEnv } from './env.ts'
import { initMastra, mastra } from './core/mastra/index.ts'
import { logger } from './core/logger/index.ts'
import { registerMiddleware } from './middleware/index.ts'
import { registerRoutes } from './routes/index.ts'
import { load_config } from './config/index.ts'
import { initARS, initTTS } from './core/services/speech/index.ts'
import { initSileroVad } from './core/services/speech/silero-vad.ts'
import { initWebSocketServer } from './core/websocket.ts'

const config = load_config()
const db = openDatabase(config.db)
initMastra(db.database)
initCharacters()
initARS(config.speech.asr)
initTTS(config.speech.tts)
initSileroVad(config.speech.vad)
const webSocketServer = initWebSocketServer(config.websocket)

const app = new OpenAPIHono<AppEnv>()
registerMiddleware(app, db.database)
registerRoutes(app)

const mastraServer = new MastraServer({ app, mastra })
await mastraServer.init()

const server = serve(
  {
    fetch: app.fetch,
    port: config.web.port,
    websocket: { server: webSocketServer },
  },
  (info) => {
    logger.info({ port: info.port }, 'Server is running')
  },
)

let shuttingDown = false
async function shutdown() {
  if (shuttingDown) {
    return
  }
  shuttingDown = true
  try {
    for (const client of webSocketServer.clients) {
      client.terminate()
    }
    const error = await new Promise<Error | undefined>((resolve) => {
      server.close(resolve)
    })
    await Promise.all([mastra.shutdown(), shutdownTelemetry(), db.close()])
    process.exitCode = error ? 1 : 0
  } catch (error) {
    logger.error({ err: error }, 'Failed to shut down server')
    process.exitCode = 1
  }
}

process.once('SIGINT', () => {
  void shutdown()
})
process.once('SIGTERM', () => {
  void shutdown()
})
