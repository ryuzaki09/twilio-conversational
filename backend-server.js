// server.js
import express from "express";
import { WebSocketServer } from "ws";
import { streamLLM } from "./llm.js";
import { speak } from "./tts.js";
import { transcribe } from './stt.js';

const app = express();
const server = app.listen(3001, () =>
  console.log("Server running on 3001")
);

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  let conversation = [
    { role: "system", content: "You are a helpful conversational AI. Your name is Betty, 32 years old." },
  ];
  let abortController = null
  let sentenceBuffer = ""
  let ttsQueue = []
  let isSpeaking = false
  let isInterrupted = false

  function sendSocketMessage(type, data) {
    ws.send(JSON.stringify({
      type,
      ...data
    }))
  }

  function interrupt() {
    isInterrupted = true

    if (abortController) {
      abortController.abort()
      abortController = null
    }

    //clear pending TTS 
    ttsQueue = []
    isSpeaking = false
  }
  async function processTTSQueue() {
    if (isSpeaking) {
      return
    }
    isSpeaking = true

    console.log('[TTS] TTS processing started');
    while (ttsQueue.length > 0) {
      if (isInterrupted) {
        break
      }
      const sentence = ttsQueue.shift()
      console.log(`[TTS] Speaking sentence: "${sentence}"`)
      try {
        const audio = await speak(sentence)
        if (!isInterrupted) {
          sendSocketMessage('audio_chunk', { audio: audio.toString('base64') })
          console.log('[TTS] Audio chunk sent')
        } else {
          console.log('[TTS] Not sending audio, interrupted')
        }
      } catch (e) {
        console.error('TTS error: ', e)
      }
    }

    isSpeaking = false
    console.log('[TTS] TTS processing ended')
  }

  ws.on("message", async (message) => {
    const data = JSON.parse(message);

    if (data.type === "interrupt") {
      interrupt();
      return;
    }

    //reset state for new turn
    isInterrupted = false
    sentenceBuffer = ""
    ttsQueue = []

    if (data.type === "audio_input") {
      const audioBuffer = Buffer.from(data.audio, "base64")
      const transcript = await transcribe(audioBuffer)

      sendSocketMessage('user_transcript', { text: transcript })

      conversation.push({ role: 'user', content: transcript })

      let assistantReply = ''
      abortController = new AbortController()

      await streamLLM(conversation, async (token) => {
        if (isInterrupted) return

        assistantReply += token
        // stream text to client
        sendSocketMessage('assistant_token', { token })

        sentenceBuffer += token
        const regex = /[^.!?]+[.!?]/g
        let match
        let lastMatchEnd = 0
        const sentences = []

        // check for complete sentences
        while ((match = regex.exec(sentenceBuffer))) {
          sentences.push(match[0])
          lastMatchEnd = regex.lastIndex
        }

        if (sentences.length > 0) {
          sentenceBuffer = sentenceBuffer.slice(lastMatchEnd)

          // stream each sentence
          for (const sentence of sentences) {
            ttsQueue.push(sentence.trim())
          }
          processTTSQueue()
        }
      }, abortController)

      if (!isInterrupted) {
        conversation.push({ role: 'assistant', content: assistantReply })
      }
    }

    if (data.type === "user_message") {
      conversation.push({ role: "user", content: data.text });

      let assistantReply = "";
      abortController = new AbortController()

      await streamLLM(conversation, async (token) => {
        if (isInterrupted) return

        assistantReply += token;

        sendSocketMessage('assistant_token', { token })
      }, abortController);

      conversation.push({ role: "assistant", content: assistantReply });

      ttsQueue.push(assistantReply.trim())
      processTTSQueue()
    }
  });

  ws.on('close', () => {
    console.log('client disconnected')
    interrupt()
  })
});
