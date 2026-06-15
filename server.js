import dotenv from 'dotenv'
import express from 'express'
import bodyParser from 'body-parser'
import WebSocket, {WebSocketServer} from 'ws'
import http from 'http'
import mulaw from "mulaw-js";

dotenv.config()

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));

// === 1. Twilio webhook ===
app.post('/voice', (req, res) => {
  const twiml = `
    <Response>
      <Say>Connecting you to AI agent.</Say>
      <Connect>
        <Stream url="${process.env.PUBLIC_URL.replace('https', 'wss')}/media" />
      </Connect>
    </Response>
  `;

  res.type('text/xml');
  res.send(twiml);
});

// === 2. HTTP + WS server ===
const server = http.createServer(app);

const wss = new WebSocketServer({ server, path: '/media' });

wss.on('connection', (ws, req) => {
  console.log('🔌 Twilio connected via WebSocket');
  let audioBuffer = []

  ws.on('message', (msg) => {
    const data = JSON.parse(msg.toString());

    switch (data.event) {
      case 'start':
        console.log('📞 Call started:', data.start.callSid);
        break;

      case 'media':
        if (!data.media || !data.media.payload) {
          console.warn('⚠️ Missing media payload');
          return;
        }
        const mulawBuffer = Buffer.from(data.media.payload, "base64");
        const pcm = mulaw.decode(mulawBuffer);
        const pcmBuffer = Buffer.from(pcm);

        audioBuffer.push(pcmBuffer);
        console.log('audioBuffer length: ', audioBuffer.length)

        // every ~1 second (50 chunks)
        if (audioBuffer.length >= 50) {
          const combined = Buffer.concat(audioBuffer);
          audioBuffer = [];
          console.log("📤 Sending audio to backend:", combined.length)

          if (aiWs.readyState === 1) {
            aiWs.send(JSON.stringify({
              type: "audio_input",
              audio: combined.toString("base64")
            }));
          }
        }

        break;

      case 'stop':
        console.log('❌ Call ended');
        break;
    }
  });

  ws.on('close', () => {
    console.log('🔌 WebSocket closed');
  });
});


const aiWs = new WebSocket("ws://localhost:3001");

aiWs.on("open", () => {
  console.log("🧠 Connected to AI backend");
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
