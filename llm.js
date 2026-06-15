import OpenAI from "openai";
//import { registerAbortController } from "./interruptController.js";
import dotenv from "dotenv";

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function streamLLM(messages, onToken, abortController) {
  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      stream: true,
    }, {
      signal: abortController.signal,
    });

    for await (const chunk of stream) {
      const token = chunk.choices[0]?.delta?.content;
      if (!token) {
        continue
      }

      await onToken(token)
    }
  } catch (err) {
    if (err.name === "AbortError") {
      console.log("LLM stream aborted")
    } else {
      console.log("LLM error: ", err)
    }
  }
}

// const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
//
// export async function streamLLM(messages, onToken) {
//   const controller = new AbortController();
//   registerAbortController(controller);
//
//   const response = await fetch("https://api.openai.com/v1/chat/completions", {
//     method: "POST",
//     headers: {
//       "Authorization": `Bearer ${OPENAI_API_KEY}`,
//       "Content-Type": "application/json",
//     },
//     body: JSON.stringify({
//       model: "gpt-4o-mini",
//       messages,
//       stream: true,
//     }),
//     signal: controller.signal,
//   });
//
//   if (!response.ok) {
//     throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
//   }
//
//   const reader = response.body.getReader();
//   const decoder = new TextDecoder("utf-8");
//   let buffer = "";
//
//   while (true) {
//     const { done, value } = await reader.read();
//     if (done) break;
//     buffer += decoder.decode(value, { stream: true });
//
//     let lines = buffer.split("\n");
//     buffer = lines.pop(); // Save incomplete line for next chunk
//
//     for (const line of lines) {
//       if (line.trim().startsWith("data:")) {
//         const data = line.replace(/^data:\s*/, "");
//         if (data === "[DONE]") return;
//         try {
//           const parsed = JSON.parse(data);
//           const token = parsed.choices?.[0]?.delta?.content;
//           if (token) onToken(token);
//         } catch (e) {
//           // Ignore malformed JSON
//         }
//       }
//     }
//   }
// }
