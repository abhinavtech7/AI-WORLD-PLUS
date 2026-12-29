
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
  }
};

let active = "chat";
let generatedImageURL = null;

// Conversation history
const CHAT_STORAGE_KEY = "ai-world-conversation-v1";

let chatHistory = [];

try {
  const saved = localStorage.getItem(CHAT_STORAGE_KEY);
  const parsed = saved ? JSON.parse(saved) : [];

  if (Array.isArray(parsed)) {
    chatHistory = parsed.filter(item =>
      item &&
      ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string"
    ).slice(-40);
  }
} catch (error) {
  console.warn("Could not load saved chat history:", error);
}

const $ = id => document.getElementById(id);

function saveChatHistory() {
  try {
    localStorage.setItem(
      CHAT_STORAGE_KEY,
      JSON.stringify(chatHistory.slice(-40))
    );
  } catch (error) {
    console.warn("Could not save chat history:", error);
  }
}

// Safe Markdown formatting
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

    // Markdown tables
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

    // Headings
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

    // Bullet points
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

    // Numbered lists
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

    // Normal paragraph
    html += `<p>${formatInline(line)}</p>`;
    index++;
  }

  return html;
}

function renderChat() {
  const result = $("result");
  if (!result) return;

  result.replaceChildren();

  const style = document.createElement("style");
  style.textContent = `
    .ai-chat-history {
      display: flex;
      flex-direction: column;
      gap: 18px;
      width: 100%;
    }

    .ai-chat-message {
      padding: 15px 18px;
      border-radius: 15px;
      max-width: 95%;
      line-height: 1.7;
      overflow-wrap: anywhere;
    }

    .ai-chat-user {
      align-self: flex-end;
      background: rgba(98, 197, 255, 0.13);
      border: 1px solid rgba(98, 197, 255, 0.25);
    }

    .ai-chat-assistant {
      align-self: flex-start;
      background: rgba(255, 255, 255, 0.045);
      border: 1px solid rgba(255, 255, 255, 0.09);
      width: 100%;
    }

    .ai-chat-role {
      font-size: 12px;
      font-weight: 800;
      color: #62c5ff;
      margin-bottom: 8px;
    }

    .ai-chat-content p {
      margin: 8px 0;
      white-space: pre-wrap;
    }

    .ai-chat-content h2,
    .ai-chat-content h3,
    .ai-chat-content h4 {
      margin: 15px 0 8px;
      color: #62c5ff;
    }

    .ai-chat-content strong {
      color: #ffffff;
      font-weight: 800;
    }

    .ai-chat-content li {
      margin: 7px 0;
    }

    .ai-chat-content ul,
    .ai-chat-content ol {
      padding-left: 23px;
    }

    .ai-table-wrap {
      width: 100%;
      overflow-x: auto;
      margin: 12px 0;
    }

    .ai-table {
      width: 100%;
      border-collapse: collapse;
      min-width: 260px;
    }

    .ai-table th,
    .ai-table td {
      padding: 10px;
      border: 1px solid rgba(255,255,255,0.15);
      text-align: left;
    }

    .ai-table th {
      color: #62c5ff;
      background: rgba(98,197,255,0.08);
    }

    .ai-chat-content code {
      background: rgba(255,255,255,0.1);
      padding: 2px 5px;
      border-radius: 4px;
    }
  `;

  result.appendChild(style);

  const container = document.createElement("div");
  container.className = "ai-chat-history";

  if (chatHistory.length === 0) {
    const welcome = document.createElement("p");
    welcome.textContent =
      "✧ Hello! I'm AI WORLD. Ask me anything to get started.";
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

function showText(text) {
  const result = $("result");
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

function chooseTool(key) {
  if (!toolData[key]) return;

  active = key;
  const data = toolData[key];

  $("workspace-title").textContent = data.title;
  $("prompt-label").textContent = data.label;
  $("prompt").placeholder = data.placeholder;
  $("tool-hint").textContent = data.hint;
  $("run-btn").textContent = data.button + " →";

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

// Continuous AI conversation
async function sendChatMessage(prompt) {
  const newMessage = {
    role: "user",
    content: prompt
  };

  chatHistory.push(newMessage);
  chatHistory = chatHistory.slice(-40);

  saveChatHistory();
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

    const answer = data.result || "No response received.";

    chatHistory.push({
      role: "assistant",
      content: answer
    });

    chatHistory = chatHistory.slice(-40);
    saveChatHistory();
    renderChat();

  } catch (error) {
    chatHistory.push({
      role: "assistant",
      content: "Sorry, an error occurred: " + error.message
    });

    chatHistory = chatHistory.slice(-40);
    saveChatHistory();
    renderChat();

    console.error("AI CHAT ERROR:", error);
  }
}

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

async function runTool() {
  const prompt = $("prompt").value.trim();

  if (!prompt) {
    if (active === "chat") {
      $("prompt").focus();
    } else {
      showText("Please enter something first.");
    }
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
        data.result +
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

  } catch (error) {
    showText("ERROR:\n" + error.message);
    console.error("AI WORLD ERROR:", error);
  }

  finally {
    button.disabled = false;
    button.textContent = toolData[active].button + " →";
  }
}

// Separate Image Generator section
async function generateAIImage() {
  const prompt = $("imagePrompt")?.value.trim();
  const result = $("imageResult");

  if (!prompt || !result) {
    if (result) result.textContent = "Please enter an image description!";
    return;
  }

  try {
    await createImage(prompt, result);
  } catch (error) {
    result.textContent = "ERROR: " + error.message;
    console.error(error);
  }
}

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
  });
});

$("prompt").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    runTool();
  }
});

console.log("AI WORLD frontend loaded successfully.");

async function generateVideoPlan() {
  const prompt = document.getElementById("videoPrompt").value.trim();
  const style = document.getElementById("videoStyle").value;
  const ratio = document.getElementById("videoRatio").value;
  const result = document.getElementById("videoResult");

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

    result.textContent = data.result || "No storyboard received.";
    result.style.whiteSpace = "pre-wrap";

  } catch (error) {
    result.textContent = "ERROR: " + error.message;
  }
}

// Show saved conversation when the page opens
if (active === "chat") {
  renderChat();
}
