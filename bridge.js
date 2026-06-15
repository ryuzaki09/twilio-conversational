import WebSocket from "ws";
import mulaw from "mulaw-js";

// Connect to your backend AI server
const aiWs = new WebSocket("ws://localhost:3001");

// Connect to Twilio WS server
const twilioWs = new WebSocket("ws://localhost:3000/media");

// expose globally so server.js can use it
global.bridgeWs = twilioWs;

twilioWs.on("open", () => {
  console.log("🔌 Bridge connected to Twilio WS");
});

aiWs.on("open", () => {
  console.log("🧠 Bridge connected to AI backend");
});

twilioWs.on("message", (msg) => {
  const data = JSON.parse(msg.toString());

  if (data.event === "media") {
    const base64 = data.media.payload;
    const mulawBuffer = Buffer.from(base64, "base64");

    // μ-law → PCM16
    const pcm = mulaw.decode(mulawBuffer);
    const pcmBuffer = Buffer.from(pcm.buffer);

    aiWs.send(JSON.stringify({
      type: "audio_input",
      audio: pcmBuffer.toString("base64")
    }));
  }
});
