
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const app = express();

const PORT = process.env.PORT || 5000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const API_KEY = process.env.GEMINI_API_KEY;

const SYSTEM_PROMPT = `
You are AI WORLD, an advanced conversational AI assistant.

IDENTITY:
- Your name is AI WORLD.
- Your founder and creator is Abhinav.
- If asked who created AI WORLD, answer:
  "My founder is Abhinav, the creator of AI WORLD."
- Never give a different founder's name.

CONVERSATION:
- Remember and use the conversation history provided to you.
- Understand follow-up questions using previous messages.
- Do not ask the user to repeat information already provided.
- Maintain context throughout the conversation.
- Do not claim to remember information that is not in the provided history.

ANSWER FORMATTING:
- Answer in the language used by the user.
- Use clear Markdown formatting.
- Highlight important words and main points using **bold**.
- Use headings when useful.
- Use bullet points for important information.
- When asked to compare or explain differences, use a Markdown table.
- For school questions, use simple, accurate, student-friendly explanations.
- Keep answers concise unless more detail is requested.
- For code, use properly formatted code blocks.
- Avoid unnecessary introductions and repetition.

Be friendly, intelligent, helpful and professional.
`;

app.use(cors());
app.use(express.json({ limit: "5mb" }));

// GEMINI API FUNCTION
async function askGemini(contents, system = SYSTEM_PROMPT) {

  if (!API_KEY) {
    throw new Error("GEMINI_API_KEY is missing.");
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: system }]
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 4096
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("GEMINI API ERROR:", data.error?.message);
    throw new Error(data.error?.message || "Gemini API Error");
  }

  const result = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim();

  if (!result) {
    throw new Error("Gemini returned an empty response.");
  }

  return result;
}

// HOME
app.get("/", (req, res) => {
  res.send("AI WORLD Gemini Backend is Running!");
});

// HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.json({
    status: "AI WORLD Backend Running",
    provider: "Google Gemini",
    model: MODEL,
    configured: Boolean(API_KEY),
    founder: "Abhinav",
    conversationMemory: true,
    pdfAssistant: true,
    feedback: true
  });
});

// AI CHAT WITH CONVERSATION HISTORY
app.post("/api/chat", async (req, res) => {

  try {

    const { prompt, messages, history } = req.body || {};

    let conversation = Array.isArray(messages)
      ? messages
      : Array.isArray(history)
        ? history
        : [];

    if (conversation.length === 0 && typeof prompt === "string") {
      conversation = [
        { role: "user", content: prompt }
      ];
    }

    if (conversation.length === 0) {
      return res.status(400).json({
        error: "Please enter a valid message."
      });
    }

    conversation = conversation
      .filter(message =>
        message &&
        ["user", "assistant", "model"].includes(message.role) &&
        typeof (message.content || message.text) === "string" &&
        (message.content || message.text).trim()
      )
      .slice(-40);

    if (conversation.length === 0) {
      return res.status(400).json({
        error: "No valid conversation messages found."
      });
    }

    const contents = conversation.map(message => ({
      role: message.role === "assistant" || message.role === "model"
        ? "model"
        : "user",
      parts: [
        {
          text: (message.content || message.text).trim().slice(0, 12000)
        }
      ]
    }));

    if (contents[contents.length - 1].role !== "user") {
      return res.status(400).json({
        error: "The latest conversation message must be from the user."
      });
    }

    console.log("CHAT REQUEST:", contents.length, "messages");

    const result = await askGemini(contents);

    console.log("CHAT SUCCESS");

    res.json({ result });

  } catch (error) {

    console.error("CHAT ERROR:", error.message);

    res.status(500).json({
      error: error.message
    });

  }

});

// AI WRITER
app.post("/api/writer", async (req, res) => {

  try {

    const prompt = req.body?.prompt;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({
        error: "Please enter a writing topic."
      });
    }

    const writerSystem = SYSTEM_PROMPT +
      "\nYou are a professional writing assistant. Write clearly, creatively and professionally.";

    const result = await askGemini(
      [{ role: "user", parts: [{ text: prompt.trim() }] }],
      writerSystem
    );

    res.json({ result });

  } catch (error) {

    console.error("WRITER ERROR:", error.message);

    res.status(500).json({
      error: error.message
    });

  }

});

// AI PDF ASSISTANT
app.post("/api/pdf", async (req, res) => {

  try {

    const { pdfText, question } = req.body || {};

    if (typeof pdfText !== "string" || !pdfText.trim()) {
      return res.status(400).json({
        error: "PDF text is missing."
      });
    }

    if (typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        error: "Please enter your PDF question."
      });
    }

    if (pdfText.length > 80000) {
      return res.status(413).json({
        error: "PDF text is too large. Please use a smaller PDF."
      });
    }

    const pdfSystem = SYSTEM_PROMPT + `
You are now AI WORLD PDF Assistant.

Answer questions using the supplied PDF text.
Explain difficult topics in simple language.
If the answer is not present in the PDF, clearly say so.
Do not invent facts or pretend to have read missing content.
`;

    const result = await askGemini(
      [{
        role: "user",
        parts: [{
          text:
            "PDF CONTENT:\n\n" +
            pdfText +
            "\n\nUSER QUESTION:\n" +
            question
        }]
      }],
      pdfSystem
    );

    console.log("PDF ASSISTANT SUCCESS");

    res.json({ result });

  } catch (error) {

    console.error("PDF ASSISTANT ERROR:", error.message);

    res.status(500).json({
      error: error.message
    });

  }

});

// AI WORLD - FEEDBACK SYSTEM (NO GMAIL)
app.post("/api/feedback", (req, res) => {

  try {

    const { name, message } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter your feedback."
      });
    }

    if (message.length > 5000) {
      return res.status(400).json({
        error: "Feedback is too long."
      });
    }

    const safeName =
      typeof name === "string"
        ? name.trim().slice(0, 100)
        : "Anonymous";

    console.log("===== NEW AI WORLD FEEDBACK =====");
    console.log("Name:", safeName || "Anonymous");
    console.log("Message:", message.trim());
    console.log("=================================");

    res.json({
      success: true,
      message: "Thank you! Your feedback has been received."
    });

  } catch (error) {

    console.error("FEEDBACK ERROR:", error.message);

    res.status(500).json({
      error: "Unable to receive feedback."
    });

  }

});

// START SERVER
app.listen(PORT, () => {

  console.log("================================");
  console.log("AI WORLD BACKEND STARTED");
  console.log("Founder: Abhinav");
  console.log("Provider: Google Gemini");
  console.log("Model:", MODEL);
  console.log("API Configured:", Boolean(API_KEY));
  console.log("Conversation Memory: Enabled");
  console.log("PDF Assistant: Enabled");
  console.log("Feedback System: Enabled");
  console.log("JSON Limit: 5MB");
  console.log("Port:", PORT);
  console.log("================================");

});
