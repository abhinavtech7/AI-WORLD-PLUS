const API = "https://ai-world-plus-backend.onrender.com";

const IMAGE_API =
  "https://fancy-haze-f676.abhinavpatelpatel32.workers.dev/";

const toolData = {
  chat: {
    title: "Let's think it through.",
    label: "What would you like to ask?",
    placeholder: "Ask anything...",
    hint: "AI WORLD Chat",
    button: "Ask AI"
  },
  image: {
    title: "Picture your idea.",
    label: "Describe your image",
    placeholder: "A beautiful futuristic 3D city...",
    hint: "AI Image Generator",
    button: "Generate Image"
  },
  video: {
    title: "Bring a story to motion.",
    label: "Describe your video",
    placeholder: "A cinematic city at night...",
    hint: "AI Video Planner",
    button: "Create Video Plan"
  },
  voice: {
    title: "Give your words a voice.",
    label: "Enter your voice text",
    placeholder: "Type something...",
    hint: "Text To Speech",
    button: "Speak"
  },
  writer: {
    title: "Find the right words.",
    label: "What should we write?",
    placeholder: "Write a YouTube description...",
    hint: "AI Writer",
    button: "Write with AI"
  },
  code: {
    title: "Build something amazing.",
    label: "Describe your coding task or paste your code",
    placeholder: "Write a calculator in JavaScript...",
    hint: "AI Code Assistant",
    button: "Generate Code"
  }
};

let active = "chat";
let generatedImageURL = null;

const $ = id => document.getElementById(id);

// =====================================
// MULTIPLE CHAT SESSIONS
// =====================================

const CHAT_STORAGE_KEY = "ai-world-conversation-v1";
const CHAT_SESSIONS_KEY = "ai-world-chat-sessions-v2";

let chatSessions = [];
let activeChatId = null;
let chatHistory = [];

function createChatId() {
  return "chat-" + Date.now() + "-" +
    Math.random().toString(36).slice(2, 8);
}

function saveChatSessions() {
  try {
    localStorage.setItem(
      CHAT_SESSIONS_KEY,
      JSON.stringify(chatSessions)
    );
  } catch (error) {
    console.warn("Could not save chat sessions:", error);
  }
}

function getActiveSession() {
  return chatSessions.find(session =>
    session.id === activeChatId
  );
}

function syncActiveChat() {
  const session = getActiveSession();

  if (session) {
    chatHistory = session.messages;
  } else {
    chatHistory = [];
  }
}

function saveCurrentChat() {
  const session = getActiveSession();
  if (!session) return;

  session.messages = chatHistory.slice(-40);
  session.updatedAt = Date.now();

  const firstUserMessage = session.messages.find(
    message => message.role === "user"
  );

  if (firstUserMessage && session.title === "New Chat") {
    session.title = firstUserMessage.content
      .replace(/\s+/g, " ")
      .slice(0, 35);
  }

  saveChatSessions();
  renderChatHistoryOptions();
}

function loadChatSessions() {
  try {
    const savedSessions = localStorage.getItem(
      CHAT_SESSIONS_KEY
    );

    if (savedSessions) {
      const parsed = JSON.parse(savedSessions);

      if (Array.isArray(parsed)) {
        chatSessions = parsed.filter(session =>
          session &&
          typeof session.id === "string" &&
          Array.isArray(session.messages)
        );
      }
    }

    if (chatSessions.length === 0) {
      const oldSaved = localStorage.getItem(CHAT_STORAGE_KEY);
      const oldMessages = oldSaved
        ? JSON.parse(oldSaved)
        : [];

      const validMessages = Array.isArray(oldMessages)
        ? oldMessages.filter(message =>
            message &&
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string"
          ).slice(-40)
        : [];

      if (validMessages.length > 0) {
        chatSessions.push({
          id: createChatId(),
          title: "Previous Conversation",
          messages: validMessages,
          updatedAt: Date.now()
        });
      }
    }

    if (chatSessions.length > 0) {
      chatSessions.sort(
        (a, b) => b.updatedAt - a.updatedAt
      );

      activeChatId = chatSessions[0].id;
      syncActiveChat();
    } else {
      createNewChat(false);
    }

    saveChatSessions();

  } catch (error) {
    console.warn("Could not load chat sessions:", error);
    createNewChat(false);
  }
}

function createNewChat(savePrevious = true) {
  if (savePrevious) {
    saveCurrentChat();
  }

  const session = {
    id: createChatId(),
    title: "New Chat",
    messages: [],
    updatedAt: Date.now()
  };

  chatSessions.unshift(session);
  activeChatId = session.id;
  chatHistory = session.messages;

  saveChatSessions();
  renderChatHistoryOptions();
  renderChat();
  updateNewChatVisibility();

  const prompt = $("prompt");

  if (prompt) {
    prompt.value = "";
    prompt.placeholder = toolData.chat.placeholder;
  }
}

function openChatSession(id) {
  const session = chatSessions.find(item =>
    item.id === id
  );

  if (!session) return;

  activeChatId = session.id;
  syncActiveChat();

  renderChat();
  updateNewChatVisibility();
}

function renderChatHistoryOptions() {
  const area = $("chat-history-area");
  const select = $("chat-history-select");

  if (!area || !select) return;

  const previousValue = activeChatId;

  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select a previous chat";
  select.appendChild(placeholder);

  chatSessions.forEach(session => {
    const option = document.createElement("option");
    option.value = session.id;
    option.textContent = session.title || "New Chat";
    select.appendChild(option);
  });

  select.value = previousValue || "";

  area.hidden = chatSessions.length === 0;
}

function updateNewChatVisibility() {
  const button = $("new-chat-btn");

  if (button) {
    button.hidden = active !== "chat";
  }

  const historyArea = $("chat-history-area");

  if (historyArea) {
    historyArea.hidden =
      active !== "chat" || chatSessions.length === 0;
  }
}

loadChatSessions();

// =====================================
// SAFE MARKDOWN
// =====================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatInline(value) {
  return escapeHTML(value)
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function renderMarkdown(value) {
  const lines = String(value).split("\n");
  let html = "";
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();

    if (!line) {
      index++;
      continue;
    }

    if (line.startsWith("```")) {
      const codeLines = [];
      index++;

      while (
        index < lines.length &&
        !lines[index].trim().startsWith("```")
      ) {
        codeLines.push(lines[index]);
        index++;
      }

      if (index < lines.length) index++;

      html += "<pre><code>" +
        escapeHTML(codeLines.join("\n")) +
        "</code></pre>";

      continue;
    }

    if (
      line.startsWith("|") &&
      index + 1 < lines.length &&
      /^\|?[\s:|-]+\|?$/.test(lines[index + 1].trim())
    ) {
      const tableRows = [];

      while (
        index < lines.length &&
        lines[index].trim().startsWith("|")
      ) {
        tableRows.push(
          lines[index].trim()
            .split("|")
            .slice(1, -1)
            .map(cell => cell.trim())
        );

        index++;
      }

      const rows = tableRows.filter(row =>
        !row.every(cell => /^:?-+:?$/.test(cell))
      );

      if (rows.length) {
        html += "<div class='ai-table-wrap'><table class='ai-table'>";

        rows.forEach((row, rowIndex) => {
          const tag = rowIndex === 0 ? "th" : "td";
          html += "<tr>";

          row.forEach(cell => {
            html += `<${tag}>${formatInline(cell)}</${tag}>`;
          });

          html += "</tr>";
        });

        html += "</table></div>";
      }

      continue;
    }

    if (line.startsWith("### ")) {
      html += `<h4>${formatInline(line.slice(4))}</h4>`;
      index++;
      continue;
    }

    if (line.startsWith("## ")) {
      html += `<h3>${formatInline(line.slice(3))}</h3>`;
      index++;
      continue;
    }

    if (line.startsWith("# ")) {
      html += `<h2>${formatInline(line.slice(2))}</h2>`;
      index++;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      html += "<ul>";

      while (
        index < lines.length &&
        /^[-*]\s+/.test(lines[index].trim())
      ) {
        const item = lines[index].trim().replace(/^[-*]\s+/, "");
        html += `<li>${formatInline(item)}</li>`;
        index++;
      }

      html += "</ul>";
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      html += "<ol>";

      while (
        index < lines.length &&
        /^\d+[.)]\s+/.test(lines[index].trim())
      ) {
        const item = lines[index].trim().replace(/^\d+[.)]\s+/, "");
        html += `<li>${formatInline(item)}</li>`;
        index++;
      }

      html += "</ol>";
      continue;
    }

    html += `<p>${formatInline(line)}</p>`;
    index++;
  }

  return html;
}

// =====================================
// CHAT RENDERING
// =====================================

function renderChat() {
  const result = $("result");
  if (!result) return;

  result.replaceChildren();

  const container = document.createElement("div");
  container.className = "ai-chat-history";

  if (chatHistory.length === 0) {
    const welcome = document.createElement("p");

    welcome.textContent =
      "✧ Hello! I'm AI WORLD. Start a new conversation by asking me anything.";

    welcome.style.opacity = "0.75";
    container.appendChild(welcome);
  }

  chatHistory.forEach(message => {
    const bubble = document.createElement("div");

    bubble.className =
      "ai-chat-message " +
      (message.role === "user"
        ? "ai-chat-user"
        : "ai-chat-assistant");

    const role = document.createElement("div");
    role.className = "ai-chat-role";

    role.textContent =
      message.role === "user" ? "YOU" : "✧ AI WORLD";

    const content = document.createElement("div");
    content.className = "ai-chat-content";
    content.innerHTML = renderMarkdown(message.content);

    bubble.append(role, content);
    container.appendChild(bubble);
  });

  result.appendChild(container);

  if (chatHistory.length > 0) {
    const actions = document.createElement("div");
    actions.style.marginTop = "18px";

    const copy = document.createElement("button");
    copy.textContent = "📋 Copy Conversation";

    copy.onclick = async () => {
      const text = chatHistory.map(message =>
        (message.role === "user" ? "You: " : "AI WORLD: ") +
        message.content
      ).join("\n\n");

      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = "✓ Copied";
      } catch {
        copy.textContent = "Copy unavailable";
      }
    };

    actions.appendChild(copy);
    result.appendChild(actions);
  }

  result.scrollTop = result.scrollHeight;
}

// =====================================
// GENERAL OUTPUT
// =====================================

function showText(text) {
  const result = $("result");
  if (!result) return;

  result.replaceChildren();

  const output = document.createElement("pre");
  output.textContent = text;
  output.style.whiteSpace = "pre-wrap";
  output.style.overflowWrap = "anywhere";
  output.style.fontFamily = "inherit";

  result.appendChild(output);
  addActionButtons(text);
}

function addActionButtons(text) {
  const result = $("result");
  const actions = document.createElement("div");

  actions.style.display = "flex";
  actions.style.gap = "10px";
  actions.style.flexWrap = "wrap";
  actions.style.marginTop = "15px";

  const copy = document.createElement("button");
  copy.textContent = "📋 Copy";

  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = "✓ Copied";
    } catch {
      copy.textContent = "Copy unavailable";
    }
  };

  const download = document.createElement("button");
  download.textContent = "⬇ Download";

  download.onclick = () => {
    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "AI-WORLD-Result.txt";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  actions.append(copy, download);
  result.appendChild(actions);
}

// =====================================
// CODE ASSISTANT OUTPUT
// =====================================

function showCodeResult(text) {
  const result = $("result");
  result.replaceChildren();

  const match = text.match(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/);

  if (!match) {
    showText(text);
    return;
  }

  const explanation = text.replace(match[0], "").trim();

  if (explanation) {
    const description = document.createElement("div");
    description.textContent = explanation;
    description.style.whiteSpace = "pre-wrap";
    result.appendChild(description);
  }

  const wrapper = document.createElement("div");
  wrapper.className = "code-output";

  const toolbar = document.createElement("div");
  toolbar.className = "code-toolbar";

  const language = document.createElement("span");
  language.textContent = match[1] || "Code";

  const copy = document.createElement("button");
  copy.textContent = "📋 Copy Code";

  const code = document.createElement("code");
  code.textContent = match[2];

  const pre = document.createElement("pre");
  pre.appendChild(code);

  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(match[2]);
      copy.textContent = "✓ Copied";
    } catch {
      copy.textContent = "Copy unavailable";
    }
  };

  toolbar.append(language, copy);
  wrapper.append(toolbar, pre);
  result.appendChild(wrapper);

  addActionButtons(text);
}

// =====================================
// TOOL SELECTION
// =====================================

function chooseTool(key) {

  // PDF ASSISTANT CARD
  if (key === "pdf") {
    const pdfSection = $("ai-pdf-assistant");

    if (pdfSection) {
      pdfSection.scrollIntoView({
        behavior: "smooth"
      });
    }

    return;
  }

  if (!toolData[key]) return;

  active = key;

  const data = toolData[key];

  $("workspace-title").textContent = data.title;
  $("prompt-label").textContent = data.label;
  $("prompt").placeholder = data.placeholder;
  $("tool-hint").textContent = data.hint;
  $("run-btn").textContent = data.button + " →";

  const codeOptions = $("code-options");

  if (codeOptions) {
    codeOptions.hidden = key !== "code";
  }

  updateNewChatVisibility();

  if (key === "chat") {
    renderChat();
  } else {
    showText("✧ Your creative result will appear here.");
  }

  $("studio").scrollIntoView({
    behavior: "smooth"
  });
}

document.querySelectorAll(".tool-card").forEach(card => {
  card.addEventListener("click", () => {
    chooseTool(card.dataset.tool);
  });
});

// =====================================
// BACKEND REQUEST
// =====================================

async function callAI(endpoint, prompt, messages = null) {
  const body = messages
    ? { messages }
    : { prompt };

  const response = await fetch(API + endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Backend returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(
      data.error || "Request failed. HTTP " + response.status
    );
  }

  return data;
}

// =====================================
// AI CHAT
// =====================================

async function sendChatMessage(prompt) {
  const session = getActiveSession();

  if (!session) {
    createNewChat(false);
  }

  chatHistory.push({
    role: "user",
    content: prompt
  });

  chatHistory = chatHistory.slice(-40);
  saveCurrentChat();
  renderChat();

  const messagesToSend = chatHistory.map(message => ({
    role: message.role,
    content: message.content
  }));

  try {
    const data = await callAI(
      "/api/chat",
      null,
      messagesToSend
    );

    const answer = data.result ||
      data.response ||
      data.message ||
      "No response received.";

    chatHistory.push({
      role: "assistant",
      content: answer
    });

    chatHistory = chatHistory.slice(-40);
    saveCurrentChat();
    renderChat();

  } catch (error) {
    chatHistory.push({
      role: "assistant",
      content: "Sorry, an error occurred: " + error.message
    });

    chatHistory = chatHistory.slice(-40);
    saveCurrentChat();
    renderChat();

    console.error("AI CHAT ERROR:", error);
  }
}

// =====================================
// IMAGE GENERATION
// =====================================

async function createImage(prompt, result) {
  result.textContent =
    "✨ AI WORLD is creating your image. Please wait...";

  const response = await fetch(IMAGE_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ prompt })
  });

  if (!response.ok) {
    let message = "Image generation failed.";

    try {
      const error = await response.json();
      message = error.error || message;
    } catch {}

    throw new Error(message);
  }

  const blob = await response.blob();

  if (!blob.type.startsWith("image/")) {
    throw new Error("The API did not return an image.");
  }

  if (generatedImageURL) {
    URL.revokeObjectURL(generatedImageURL);
  }

  generatedImageURL = URL.createObjectURL(blob);

  result.replaceChildren();

  const image = document.createElement("img");
  image.src = generatedImageURL;
  image.alt = "AI WORLD Generated Image";
  image.style.width = "100%";
  image.style.maxWidth = "650px";
  image.style.borderRadius = "16px";
  image.style.display = "block";
  image.style.margin = "auto";

  const download = document.createElement("a");
  download.href = generatedImageURL;
  download.download = "AI-WORLD-Image.png";
  download.textContent = "⬇ Download Image";
  download.style.display = "inline-block";
  download.style.marginTop = "18px";
  download.style.color = "#62c5ff";
  download.style.fontWeight = "bold";

  result.append(image, download);
}

// =====================================
// AI CODE ASSISTANT
// =====================================

async function runCodeAssistant(userInput) {
  const language = $("code-language")?.value || "JavaScript";
  const mode = $("code-mode")?.value || "generate";

  const modeInstructions = {
    generate:
      "Create working, readable code for the user's request. Include a short explanation and one complete code block.",

    explain:
      "Explain the supplied code clearly, step by step. Describe what it does and explain important sections. Include a corrected code block only if useful.",

    fix:
      "Review the supplied code, identify errors, and provide a corrected complete version. Explain the changes and include one corrected code block."
  };

  const instruction = `
You are AI WORLD Code Assistant.

Programming language: ${language}
Task mode: ${mode}

Instructions:
${modeInstructions[mode]}

User request or supplied code:
${userInput}

Requirements:
- Use clear and beginner-friendly explanations.
- Give complete code when code is requested.
- Use a fenced code block with the correct language name.
- Do not claim that code was tested unless it was actually tested.
- Never invent API keys, passwords, or private credentials.
`;

  const data = await callAI("/api/chat", instruction);

  const answer = data.result ||
    data.response ||
    data.message;

  if (!answer) {
    throw new Error("No code response received from AI.");
  }

  showCodeResult(answer);
}

// =====================================
// MAIN TOOL RUNNER
// =====================================

async function runTool() {
  const prompt = $("prompt").value.trim();

  if (!prompt) {
    $("prompt").focus();
    return;
  }

  const button = $("run-btn");

  button.disabled = true;
  button.textContent = "Processing...";

  try {
    if (active === "chat") {
      $("prompt").value = "";
      await sendChatMessage(prompt);
    }

    else if (active === "writer") {
      const data = await callAI("/api/writer", prompt);
      showText(data.result || "No writing received.");
    }

    else if (active === "image") {
      await createImage(prompt, $("result"));
    }

    else if (active === "video") {
      const data = await callAI(
        "/api/chat",
        "Create a detailed video storyboard for this idea: " + prompt
      );

      showText(
        "VIDEO STORYBOARD\n\n" +
        (data.result || "No storyboard received.") +
        "\n\nThis is a storyboard, not a rendered video."
      );
    }

    else if (active === "voice") {
      if (!window.speechSynthesis) {
        throw new Error("Speech is not supported in this browser.");
      }

      speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(prompt);
      speech.lang = "hi-IN";
      speech.rate = 1;

      speechSynthesis.speak(speech);
      showText("🔊 Speaking:\n\n" + prompt);
    }

    else if (active === "code") {
      await runCodeAssistant(prompt);
    }

  } catch (error) {
    showText("ERROR:\n" + error.message);
    console.error("AI WORLD ERROR:", error);
  }

  finally {
    button.disabled = false;

    if (toolData[active]) {
      button.textContent = toolData[active].button + " →";
    }
  }
}

// =====================================
// SEPARATE IMAGE GENERATOR
// =====================================

async function generateAIImage() {
  const prompt = $("imagePrompt")?.value.trim();
  const result = $("imageResult");

  if (!prompt || !result) {
    if (result) {
      result.textContent = "Please enter an image description!";
    }
    return;
  }

  try {
    await createImage(prompt, result);
  } catch (error) {
    result.textContent = "ERROR: " + error.message;
    console.error(error);
  }
}

// =====================================
// VIDEO STUDIO
// =====================================

async function generateVideoPlan() {
  const prompt = $("videoPrompt").value.trim();
  const style = $("videoStyle").value;
  const ratio = $("videoRatio").value;
  const result = $("videoResult");

  if (!prompt) {
    result.textContent = "Please describe your video first!";
    return;
  }

  result.textContent = "✨ AI WORLD is creating your storyboard...";

  try {
    const instruction = `
Create a detailed video storyboard.

Video Idea: ${prompt}
Video Style: ${style}
Aspect Ratio: ${ratio}

Include:
1. Video Title
2. Scene-by-scene descriptions
3. Camera movements
4. Lighting and visual effects
5. Background music suggestions
6. Voiceover and dialogues

Make it detailed and creative.
Remember: Create a storyboard, not an actual MP4 video.
`;

    const data = await callAI("/api/chat", instruction);

    result.textContent =
      data.result || "No storyboard received.";

    result.style.whiteSpace = "pre-wrap";

  } catch (error) {
    result.textContent = "ERROR: " + error.message;
  }
}

// =====================================
// AI PDF ASSISTANT - OCR ENABLED
// =====================================

let pdfAssistantText = "";
let pdfAssistantFileName = "";

const PDF_TEXT_LIMIT = 80000;

// Configure PDF.js worker
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// Render scanned PDF page and read it using OCR
async function extractScannedPDF(pdf, pageNumber, worker) {
  const page = await pdf.getPage(pageNumber);

  const viewport = page.getViewport({ scale: 1.7 });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  await page.render({
    canvasContext: context,
    viewport
  }).promise;

  const ocrResult = await worker.recognize(canvas);

  canvas.width = 0;
  canvas.height = 0;

  return ocrResult.data.text || "";
}

// PDF file selection
$("pdfFile")?.addEventListener("change", async event => {
  const file = event.target.files?.[0];
  const fileName = $("pdfFileName");
  const result = $("pdfResult");

  pdfAssistantText = "";
  pdfAssistantFileName = "";

  if (!file) return;

  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    result.textContent = "Please select a valid PDF file.";
    return;
  }

  if (!window.pdfjsLib) {
    result.textContent = "PDF.js library could not load.";
    return;
  }

  if (!window.Tesseract) {
    result.textContent =
      "OCR library could not load. Please refresh the page.";
    return;
  }

  fileName.textContent = "Selected: " + file.name;
  result.textContent = "📄 Opening your PDF...";

  let worker = null;

  try {
    const buffer = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    let extractedText = "";
    let reachedLimit = false;

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      result.textContent =
        "📖 Reading page " + pageNumber +
        " of " + pdf.numPages + "...";

      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      let pageText = content.items
        .map(item => item.str || "")
        .join(" ")
        .trim();

      // Use OCR for scanned pages
      if (pageText.length < 40) {
        result.textContent =
          "🔍 Scanning page " + pageNumber + " with OCR...";

        if (!worker) {
          worker = await Tesseract.createWorker("eng");
        }

        pageText = await extractScannedPDF(
          pdf,
          pageNumber,
          worker
        );

        pageText = pageText.trim();
      }

      const remaining =
        PDF_TEXT_LIMIT - extractedText.length;

      if (remaining <= 0) {
        reachedLimit = true;
        break;
      }

      extractedText +=
        "\n\nPAGE " + pageNumber + "\n" +
        pageText.slice(0, remaining);

      if (pageText.length > remaining) {
        reachedLimit = true;
        break;
      }
    }

    extractedText = extractedText.trim();

    if (!extractedText) {
      throw new Error(
        "No readable text found in this PDF, even after OCR."
      );
    }

    pdfAssistantText = extractedText;
    pdfAssistantFileName = file.name;

    result.textContent =
      "✓ PDF loaded successfully!\n" +
      "File: " + file.name + "\n" +
      "Pages: " + pdf.numPages + "\n" +
      "Extracted characters: " +
      pdfAssistantText.length +
      (reachedLimit
        ? "\nOnly the first 80,000 characters were extracted."
        : "") +
      "\n\nYou can now ask questions about your PDF.";

  } catch (error) {
    console.error("PDF READING ERROR:", error);

    pdfAssistantText = "";
    pdfAssistantFileName = "";

    result.textContent =
      "PDF reading failed: " + error.message;

  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
});

// Ask AI about PDF
$("pdfAskBtn")?.addEventListener("click", async () => {
  const question = $("pdfQuestion")?.value.trim();
  const result = $("pdfResult");
  const button = $("pdfAskBtn");

  if (!pdfAssistantText) {
    result.textContent =
      "Please upload and read a PDF first.";
    return;
  }

  if (!question) {
    result.textContent =
      "Please enter your question about the PDF.";
    $("pdfQuestion")?.focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Thinking...";

  result.textContent =
    "✨ AI WORLD is preparing your answer...";

  try {
    const response = await fetch(API + "/api/pdf", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        pdfText: pdfAssistantText,
        question: question
      })
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error(
        "Backend returned an invalid response."
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error ||
        "PDF request failed. HTTP " + response.status
      );
    }

    if (!data.result) {
      throw new Error("AI did not return an answer.");
    }

    result.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "✧ AI WORLD PDF Answer";

    const fileInfo = document.createElement("p");
    fileInfo.textContent =
      "Document: " + pdfAssistantFileName;

    const answer = document.createElement("div");
    answer.className = "pdf-ai-answer";
    answer.innerHTML = renderMarkdown(data.result);

    result.append(heading, fileInfo, answer);

  } catch (error) {
    console.error("PDF ASSISTANT ERROR:", error);

    result.textContent =
      "PDF Assistant Error: " + error.message;

  } finally {
    button.disabled = false;
    button.textContent = "Ask AI About PDF ✨";
  }
});

// =====================================
// EVENT LISTENERS
// =====================================

$("run-btn").addEventListener("click", runTool);

$("year").textContent = new Date().getFullYear();

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav-wrap");

if (menu && nav) {
  menu.addEventListener("click", () => {
    nav.classList.toggle("menu-open");
  });
}

document.querySelectorAll(".nav-wrap nav a").forEach(link => {
  link.addEventListener("click", () => {
    nav?.classList.remove("menu-open");
    nav?.querySelector("nav")?.classList.remove("open");
  });
});

$("prompt").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    runTool();
  }
});

// NEW CHAT BUTTON
$("new-chat-btn")?.addEventListener("click", () => {
  createNewChat(true);
  chooseTool("chat");
});

// PREVIOUS CHAT SELECTOR
$("chat-history-select")?.addEventListener("change", event => {
  if (event.target.value) {
    openChatSession(event.target.value);
  }
});

// =====================================
// INITIALIZE
// =====================================

if (active === "chat") {
  renderChat();
}

renderChatHistoryOptions();
updateNewChatVisibility();

console.log("AI WORLD frontend loaded successfully.");
console.log("AI WORLD PDF Assistant loaded successfully.");