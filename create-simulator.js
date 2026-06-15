const WebSocket = require('ws');
const fs = require('fs');

const ws = new WebSocket('ws://localhost:3000/media');

ws.on('open', () => {
  console.log('Connected to local WS');

  // Simulate "start" event
  ws.send(JSON.stringify({
    event: 'start',
    start: { callSid: 'TEST_CALL' }
  }));

  // Load raw PCM or fake data for now
  const fakeAudio = Buffer.alloc(160).toString('base64');

  const interval = setInterval(() => {
    ws.send(JSON.stringify({
      event: 'media',
      media: { payload: fakeAudio }
    }));
  }, 20); // simulate 20ms chunks

  setTimeout(() => {
    clearInterval(interval);
    ws.send(JSON.stringify({ event: 'stop' }));
    ws.close();
  }, 5000);
});
