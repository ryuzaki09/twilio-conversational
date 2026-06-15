//import FormData from "form-data";
import fetch from "node-fetch";
import { Writer } from "wav";
import { PassThrough } from "stream";

export async function transcribe(audioBuffer) {
  const wavBuffer = await pcmToWavBuffer(audioBuffer);

  const base64Audio = wavBuffer.toString("base64");
  console.log('stt base64')
  // const form = new FormData();
  // form.append("audio", audioBuffer, {
  //   filename: "audio.wav",
  //   contentType: "audio/wav",
  // });

  //const res = await fetch("http://localhost:5002/transcribe", {
  const res = await fetch("http://172.16.170.23:5002/transcribe", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      audio: base64Audio,
    })
  });

  if (!res.ok) {
    console.log('whisper Error')
    const text = await res.text();
    console.error("Whisper raw error:", text);
    throw new Error(`Whisper error: ${res.status}`)
  }

  const data = await res.json();
  console.log('result data: ', data)
  return data.text;
}


async function pcmToWavBuffer(pcmBuffer) {
  return new Promise((resolve) => {
    const stream = new PassThrough();
    const chunks = [];

    const writer = new Writer({
      channels: 1,
      sampleRate: 8000, // matches your current pipeline
      bitDepth: 16,
    });

    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));

    writer.pipe(stream);
    writer.write(pcmBuffer);
    writer.end();
  });
}
