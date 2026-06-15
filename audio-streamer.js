import fs from "fs";
import WebSocket from "ws";

const ws = new WebSocket("ws://localhost:3000/media"); // your Twilio WS endpoint

const CHUNK_SIZE = 160; // 20ms @ 8kHz μ-law

ws.on("open", () => {
  console.log("Connected to WS");

  // Send start event
  ws.send(JSON.stringify({
    event: "start",
    start: { callSid: "SIMULATED_CALL" }
  }));

  const audio = fs.readFileSync("./output.raw");
  console.log('audio length: ', audio.length)

  let offset = 0;

  const interval = setInterval(() => {
    if (offset >= audio.length) {
      clearInterval(interval);

      ws.send(JSON.stringify({ event: "stop" }));
      ws.close();
      return;
    }

    const chunk = audio.slice(offset, offset + CHUNK_SIZE);
    offset += CHUNK_SIZE;

    ws.send(JSON.stringify({
      event: "media",
      media: {
        payload: chunk.toString("base64")
      }
    }));
  }, 20); // 20ms timing
});
