const DEFAULT_URL = "https://freellmapi-tk4w.onrender.com/v1";

const $ = id => document.getElementById(id);

const state = {
chats: [],
activeId: null,
models: [],
busy: false,
lastError: "",
pendingFiles: [],
webSearch: false,
recording: null,
recordStream: null
};

let saved = [];
try {
  const parsed = JSON.parse(localStorage.getItem("cloudllm_chats") || "[]");
  saved = Array.isArray(parsed) ? parsed : [];
} catch {
  saved = [];
  localStorage.removeItem("cloudllm_chats");
}

state.chats = Array.isArray(saved) ? saved : [];
state.activeId = state.chats[0]?.id || null;

const config = {
get url() {
return (
localStorage.getItem("cloudllm_url") || DEFAULT_URL
).replace(/\/+$/, "");
},

get key() {
return localStorage.getItem("cloudllm_key") || "";
},

get model() {
return localStorage.getItem("cloudllm_model") || "";
}
};

function persist() {
localStorage.setItem(
"cloudllm_chats",
JSON.stringify(state.chats)
);
}

function activeChat() {
return state.chats.find(
chat => chat.id === state.activeId
);
}

function newChat() {
const chat = {
id: crypto.randomUUID(),
title: "New chat",
messages: [],
updated: Date.now()
};

state.chats.unshift(chat);
state.activeId = chat.id;

persist();
render();

$("prompt").focus();
}

function render() {
const chat = activeChat();

$("welcome").style.display =
chat && chat.messages.length ? "none" : "block";

$("messages").innerHTML = "";

if (chat) {
chat.messages.forEach(message => {
addMessage(
message.role,
message.content,
false,
message.attachments || []
);
});
}

$("history").innerHTML = "";

state.chats.forEach(chat => {
const button = document.createElement("button");

button.className =
  "history-item" +
  (chat.id === state.activeId ? " active" : "");

button.textContent = chat.title;

button.onclick = () => {
  state.activeId = chat.id;
  render();
  closeSidebar();
};

$("history").appendChild(button);

});

$("modelLabel").textContent =
config.model ||
state.models[0]?.id ||
"Select a model";
}

function addMessage(role, content, scroll = true, attachments = []) {
  const row = document.createElement("div");
  row.className = "message " + role;
  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = role === "user" ? "B" : "✳";
  const wrap = document.createElement("div");
  wrap.className = "message-wrap";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = content || "";
  wrap.appendChild(bubble);
  (attachments || []).forEach(file => {
    if (file.type && file.type.startsWith("image/") && file.dataUrl) {
      const img = document.createElement("img");
      img.className = "message-image";
      img.src = file.dataUrl;
      img.alt = file.name || "Attached image";
      wrap.appendChild(img);
    } else {
      const tag = document.createElement("span");
      tag.className = "message-file";
      tag.textContent = "📎 " + (file.name || "Attachment");
      wrap.appendChild(tag);
    }
  });
  row.append(avatar, wrap);
  $("messages").appendChild(row);
  if (role === "assistant") {
    const actions = document.createElement("div");
    actions.className = "message-actions";
    actions.innerHTML = '<button class="message-action" data-action="copy" title="Copy">▢</button><button class="message-action" data-action="share" title="Share">↥</button><button class="message-action" data-action="speak" title="Read aloud">▷</button><button class="message-action" data-action="like" title="Helpful">♧</button><button class="message-action" data-action="dislike" title="Not helpful">♧</button><button class="message-action" data-action="regenerate" title="Regenerate">↻</button>';
    actions.dataset.message = content || "";
    wrap.appendChild(actions);
  }
  if (scroll) $("conversation").scrollTop = $("conversation").scrollHeight;
  return bubble;
}

function setBusy(value) {
state.busy = value;

$("sendBtn").disabled = value;
$("sendBtn").textContent = value ? "…" : "↑";
}

function startThinkingTimer(bubble) {
  const host = bubble.parentElement;
  const timer = document.createElement("div");
  timer.className = "thinking-timer";
  timer.setAttribute("aria-live", "polite");
  timer.textContent = "⏱ 00:00 elapsed";
  host.appendChild(timer);
  const started = Date.now();
  const tick = () => {
    const seconds = Math.floor((Date.now() - started) / 1000);
    timer.textContent = "⏱ " + String(Math.floor(seconds / 60)).padStart(2, "0") +
      ":" + String(seconds % 60).padStart(2, "0") + " elapsed";
  };
  tick();
  const interval = setInterval(tick, 1000);
  return () => { clearInterval(interval); timer.remove(); };
}

function explainProviderError(error) {
  if (error.category === "rate_limit" || error.status === 429)
    return "Provider rate limit: wait for the provider reset time or add another provider key in FreeLLMAPI.";
  if (error.category === "bad_request")
    return "Request format rejected: check model compatibility and attachment format. Repeating the same request may fail again.";
  if (error.category === "provider_error" || [502, 503, 504].includes(error.status))
    return "Provider/upstream failure: the gateway could not get a successful response. This is usually outside BONA Cloud AI.";
  return "Request failed. Check the API URL, key, selected model, and connection.";
}

// API REQUEST

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (config.key) headers.Authorization = "Bearer " + config.key;

  let response;
  try {
    response = await fetch(config.url + path, { ...options, headers });
  } catch (cause) {
    const error = new Error("Network request failed. Check your connection and API URL.");
    error.status = 0;
    error.retryable = true;
    throw error;
  }

  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }

  if (!response.ok) {
    const message = data.error?.message || data.message || data.detail || data.raw || "HTTP " + response.status;
    const error = new Error("HTTP " + response.status + ": " + message);
    error.status = response.status;
    error.body = raw;
    error.retryable = [408, 425, 429, 500, 502, 503, 504].includes(response.status) ||
      /rate.?limit|rate_limited|upstream_error|temporarily unavailable/i.test(message + " " + raw);

    const retryHeaderValue = response.headers.get("Retry-After");
    const retryHeader = Number(retryHeaderValue);
    const retryText = message + " " + raw;
    const durationMatch = retryText.match(/(?:comes back|available|reset|retry|cooldown|in about)\\s*(?:in\\s*)?(\d+)\\s*(seconds?|secs?|minutes?|mins?|hours?)/i);
    const parsedDuration = durationMatch
      ? Number(durationMatch[1]) * (/hour/i.test(durationMatch[2]) ? 3600 : /min/i.test(durationMatch[2]) ? 60 : 1)
      : 0;
    error.retryAfterSeconds = Number.isFinite(retryHeader) && retryHeader > 0
      ? retryHeader
      : parsedDuration || 0;
    const combined = (message + " " + raw).toLowerCase();
    error.category = response.status === 429 || /rate.?limit|rate_limited|quota|credits exhausted/.test(combined)
      ? "rate_limit"
      : /bad_request|invalid request|unsupported.*format|request shape/.test(combined)
        ? "bad_request"
        : response.status >= 500 || /upstream_error|provider.*error/.test(combined)
          ? "provider_error"
          : "request_error";
    throw error;
  }
  return data;
}

// LOAD MODELS

async function loadModels() {
try {
if (!config.key) {
throw new Error("API key is missing.");
}

const data = await api("/models");

state.models =
  data.data ||
  data.models ||
  [];

const select = $("modelSelect");

select.innerHTML = "";

state.models.forEach(model => {
  const option = document.createElement("option");

  option.value = model.id;
  option.textContent = model.id;

  select.appendChild(option);
});

if (!state.models.length) {
  select.innerHTML =
    '<option value="">No models returned</option>';
}

const chosen = state.models.some(
  model => model.id === config.model
)
  ? config.model
  : state.models[0]?.id || "";

if (chosen) {
  select.value = chosen;

  localStorage.setItem(
    "cloudllm_model",
    chosen
  );
}

$("modelLabel").textContent =
  chosen || "Connected";

$("statusDot").classList.add("online");

state.lastError = "";

return true;

} catch (error) {
state.lastError =
error.message || "Unknown connection error";

state.models = [];

$("modelLabel").textContent = "Not connected";

$("statusDot").classList.remove("online");

$("modelSelect").innerHTML =
  '<option value="">Connection unavailable</option>';

return false;

}
}

// SEND MESSAGE

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function modelHasVision(model) {
  if (!model) return false;
  if (model.vision === true || model.supports_vision === true ||
      model.capabilities?.vision === true ||
      model.modalities?.input?.includes?.("image") ||
      model.input_modalities?.includes?.("image")) return true;
  const id = String(model.id || "").toLowerCase();
  return /vision|\bvl\b|llava|gpt-4o|gpt-4\.1|gemini|pixtral|qwen.*vl|internvl|molmo|claude-3|claude-4/.test(id);
}

async function requestAssistantReply(chat, bubble) {
  const selectedModel = config.model || state.models[0]?.id;
  if (!selectedModel) throw new Error("No model selected. Test your API connection in Settings.");

  const hasImages = chat.messages.some(message =>
    message.role === "user" && message.attachments?.some(file =>
      file.type?.startsWith("image/") && file.dataUrl
    )
  );

  const messages = chat.messages
    .filter(message => message.role === "user" || message.role === "assistant")
    .map(message => {
      if (message.role === "user" && message.attachments?.length) {
        const parts = [{ type: "text", text: message.content || "Please inspect these attachments." }];
        message.attachments.forEach(file => {
          if (file.type?.startsWith("image/") && file.dataUrl) {
            parts.push({ type: "image_url", image_url: { url: file.dataUrl } });
          } else if (file.textContent) {
            parts[0].text += "\\n\\nFile: " + file.name + "\\n" + file.textContent;
          }
        });
        return { role: message.role, content: parts };
      }
      return { role: message.role, content: message.content || "" };
    });

  const alternatives = hasImages
    ? state.models.filter(item => item.id !== selectedModel && modelHasVision(item))
    : [];
  const candidates = [selectedModel, ...alternatives.map(item => item.id)].slice(0, 4);
  let result;
  let lastError;

  for (let index = 0; index < candidates.length; index++) {
    const model = candidates[index];
    try {
      if (index > 0) {
        bubble.textContent = "Selected model unavailable for this image. Trying another vision model (" +
          (index + 1) + "/" + candidates.length + ")…";
      }
      result = await api("/chat/completions", {
        method: "POST",
        body: JSON.stringify({ model, messages, stream: false })
      });
      if (model !== selectedModel) {
        localStorage.setItem("cloudllm_model", model);
        $("modelSelect").value = model;
        $("modelLabel").textContent = model;
      }
      break;
    } catch (error) {
      lastError = error;
      const canTryNext = hasImages && error.status !== 429 && error.category !== "bad_request" && index < candidates.length - 1 &&
        (error.retryable || /vision|image|rate.?limit|upstream|provider/i.test(error.message));
      if (!canTryNext) throw error;
    }
  }

  if (!result) {
    throw new Error("Automatic vision fallback tried the available vision models, but none succeeded. " +
      (lastError?.message || "No available model succeeded.") +
      (alternatives.length === 0
        ? "\\n\\nNo alternative vision-capable model was identified in /models. The API must expose or configure another vision model, or the provider cooldown must expire."
        : ""));
  }

  const answer = result.choices?.[0]?.message?.content;
  if (!answer) throw new Error("The API returned no message. Check the selected model.");

  const answerText = typeof answer === "string" ? answer : JSON.stringify(answer);
  bubble.textContent = answerText;
  chat.messages.push({ role: "assistant", content: answerText });
  chat.updated = Date.now();
  persist();
}

function addRetryButton(bubble, chat, waitSeconds = 0, userRow = null) {
  // Keep the retry action directly beneath the original user message.
  const wrap = userRow?.querySelector(".message-wrap") || bubble.parentElement;
  if (!wrap) return;
  const existing = wrap.querySelector(".retry-request");
  if (existing) existing.remove();

  const button = document.createElement("button");
  button.className = "retry-request";
  button.type = "button";
  button.style.cssText = "display:block;margin-top:10px;padding:9px 14px;border:1px solid currentColor;border-radius:18px;background:transparent;font:inherit;cursor:pointer";
  let remaining = Math.max(0, Math.ceil(Number(waitSeconds) || 0));
  const formatTime = seconds => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return minutes ? minutes + "m " + String(secs).padStart(2, "0") + "s" : secs + "s";
  };
  const updateCountdown = () => {
    button.disabled = remaining > 0;
    button.style.opacity = remaining > 0 ? "0.6" : "1";
    button.style.cursor = remaining > 0 ? "not-allowed" : "pointer";
    button.textContent = remaining > 0 ? "Retry available in " + formatTime(remaining) : "↻ Retry";
  };
  updateCountdown();
  if (remaining > 0) {
    const timer = setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      updateCountdown();
      if (remaining === 0) clearInterval(timer);
    }, 1000);
  }
  button.onclick = async () => {
    if (state.busy || remaining > 0) return;
    button.remove();
    bubble.textContent = "Retrying…";
    setBusy(true);
    const stopTimer = startThinkingTimer(bubble);
    try {
      await requestAssistantReply(chat, bubble);
    } catch (error) {
      bubble.classList.add("error");
      bubble.textContent = "Cloud LLM Error:\n\n" + error.message + "\n\n" + explainProviderError(error);
      addRetryButton(bubble, chat, error.retryAfterSeconds, userRow);
    } finally {
      stopTimer();
      setBusy(false);
      $("conversation").scrollTop = $("conversation").scrollHeight;
    }
  };
  wrap.appendChild(button);
}

async function sendMessage(text) {
  if (state.busy || (!text.trim() && !state.pendingFiles.length)) return;
  if (!activeChat()) newChat();

  const chat = activeChat();
  const prompt = text.trim();
  const filesForMessage = state.pendingFiles.slice();
  state.pendingFiles = [];
  renderPendingFiles();

  chat.messages.push({ role: "user", content: prompt, attachments: filesForMessage });
  chat.updated = Date.now();
  if (chat.title === "New chat") {
    chat.title = (prompt || filesForMessage[0]?.name || "Attachment").slice(0, 38);
  }
  persist();
  render();
  const userRows = $("messages").querySelectorAll(".message.user");
  const originalUserRow = userRows[userRows.length - 1] || null;
  setBusy(true);

  const thinking = addMessage("assistant", "Thinking…");
  const stopTimer = startThinkingTimer(thinking);
  try {
    await requestAssistantReply(chat, thinking);
  } catch (error) {
    thinking.classList.add("error");
    thinking.textContent = "Cloud LLM Error:\n\n" + error.message +
      "\n\n" + explainProviderError(error) +
      "\n\nYour message and attachments are still saved in this chat. You can retry without uploading them again.";
    addRetryButton(thinking, chat, error.retryAfterSeconds, originalUserRow);
  } finally {
    stopTimer();
    setBusy(false);
    $("conversation").scrollTop = $("conversation").scrollHeight;
  }
}

// CHAT FORM

$("chatForm").addEventListener(
"submit",
event => {
event.preventDefault();

const value = $("prompt").value;

$("prompt").value = "";
$("prompt").style.height = "auto";

sendMessage(value);

}
);

$("prompt").addEventListener(
"input",
event => {
event.target.style.height = "auto";

event.target.style.height =
  Math.min(
    event.target.scrollHeight,
    180
  ) + "px";

}
);

$("prompt").addEventListener(
"keydown",
event => {
if (
event.key === "Enter" &&
!event.shiftKey
) {
event.preventDefault();

  $("chatForm").requestSubmit();
}

}
);

// BUTTONS

$("newChat").onclick = newChat;

document.querySelectorAll(".suggestion").forEach(
button => {
button.onclick = () => {
sendMessage(button.dataset.prompt);
};
}
);

// SIDEBAR

function openSidebar() {
$("sidebar").classList.add("open");
$("scrim").classList.add("show");
}

function closeSidebar() {
$("sidebar").classList.remove("open");
$("scrim").classList.remove("show");
}

$("openSidebar").onclick = openSidebar;
$("closeSidebar").onclick = closeSidebar;
$("scrim").onclick = closeSidebar;

// SETTINGS

function openSettings() {
$("apiUrl").value = config.url;
$("apiKey").value = config.key;

$("settingsModal").classList.add("open");

$("connectionResult").textContent = "";

if (state.models.length) {
$("modelSelect").innerHTML = "";

state.models.forEach(model => {
  const option = document.createElement("option");

  option.value = model.id;
  option.textContent = model.id;

  $("modelSelect").appendChild(option);
});

}

if (config.model) {
$("modelSelect").value = config.model;
}
}

function closeSettings() {
$("settingsModal").classList.remove("open");
}

$("settingsTop").onclick = openSettings;
$("settingsSide").onclick = openSettings;
$("closeSettings").onclick = closeSettings;

$("settingsModal").addEventListener(
"click",
event => {
if (event.target === $("settingsModal")) {
closeSettings();
}
}
);

// SAVE CONFIGURATION

function saveConfig() {
localStorage.setItem(
"cloudllm_url",
$("apiUrl").value.trim().replace(/\/+$/, "")
);

localStorage.setItem(
"cloudllm_key",
$("apiKey").value.trim()
);

localStorage.setItem(
"cloudllm_model",
$("modelSelect").value
);
}

$("saveSettings").onclick = async () => {
saveConfig();

$("connectionResult").textContent =
"Settings saved in this browser.";

await loadModels();
};

// TEST CONNECTION

$("testConnection").onclick = async () => {
saveConfig();

$("connectionResult").textContent =
"Checking API connection...";

const connected = await loadModels();

$("connectionResult").textContent = connected
? "Connected! " +
state.models.length +
" model(s) found."
: "Connection failed: " +
state.lastError;
};

// ATTACHMENT BUTTON

// ADD-TO-CHAT SHEET
function openAddSheet() {
  $("addSheet").classList.add("open");
  $("addSheet").setAttribute("aria-hidden", "false");
}
function closeAddSheet() {
  $("addSheet").classList.remove("open");
  $("addSheet").setAttribute("aria-hidden", "true");
}
$("attachBtn").onclick = openAddSheet;
$("closeAddSheet").onclick = closeAddSheet;
$("addSheet").addEventListener("click", event => {
  if (event.target === $("addSheet")) closeAddSheet();
});
$("takePhoto").onclick = () => { closeAddSheet(); $("cameraInput").click(); };
$("choosePhoto").onclick = () => { closeAddSheet(); $("photoInput").click(); };
$("chooseFiles").onclick = () => { closeAddSheet(); $("fileInput").click(); };
$("projectButton").onclick = () => {
  $("projectLabel").textContent = "Projects aren't configured yet";
  $("sheetNotice").textContent = "Project organization will be added in a future update.";
};
$("connectorsButton").onclick = () => {
  $("sheetNotice").textContent = "Browser connectors are not automatically inherited from Claude. Connectors need their own supported API integration in BONA Cloud AI.";
};
$("webSearchToggle").onchange = event => {
  state.webSearch = event.target.checked;
  $("sheetNotice").textContent = state.webSearch
    ? "Web search is selected, but a search provider/API must be configured before live results can be used."
    : "Web search is off.";
};
["photoInput","cameraInput","fileInput"].forEach(id => {
  $(id).addEventListener("change", event => {
    addPickedFiles(Array.from(event.target.files || []));
    event.target.value = "";
  });
});
async function addPickedFiles(files) {
  for (const file of files) {
    const item = { name: file.name, type: file.type || "application/octet-stream", size: file.size };
    if (file.type.startsWith("image/")) {
      item.dataUrl = await readAsDataURL(file);
    } else if (file.type.startsWith("text/") || /\.(txt|md|json|csv|js|html|css|xml)$/i.test(file.name)) {
      item.textContent = await file.text();
    } else if (file.type === "application/pdf") {
      item.textContent = "";
    }
    state.pendingFiles.push(item);
  }
  renderPendingFiles();
  closeAddSheet();
}
function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function renderPendingFiles() {
  const host = $("attachmentList");
  host.innerHTML = "";
  state.pendingFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "attachment-chip";
    const name = document.createElement("span");
    name.textContent = file.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove " + file.name);
    remove.onclick = () => { state.pendingFiles.splice(index, 1); renderPendingFiles(); };
    chip.append(name, remove);
    host.appendChild(chip);
  });
}
async function beginVideoRecording() {
  closeAddSheet();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    $("sheetNotice").textContent = "Video recording isn't supported by this browser.";
    openAddSheet();
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      const videoFile = new File([blob], "recording-" + Date.now() + ".webm", { type: blob.type });
      state.pendingFiles.push({ name: videoFile.name, type: videoFile.type, size: videoFile.size, textContent: "[Video attached. This chat API may not support video understanding yet.]" });
      renderPendingFiles();
    };
    state.recording = recorder;
    state.recordStream = stream;
    recorder.start();
    $("sheetNotice").textContent = "Recording… tap Stop recording when finished.";
    $("recordVideo").textContent = "■ Stop recording";
    $("recordVideo").onclick = () => {
      if (state.recording?.state === "recording") state.recording.stop();
      state.recording = null;
      $("recordVideo").textContent = "▣ Record video";
      $("recordVideo").onclick = beginVideoRecording;
      openAddSheet();
    };
  } catch (error) {
    $("sheetNotice").textContent = "Camera permission failed: " + error.message;
    openAddSheet();
  }
}
$("recordVideo").onclick = beginVideoRecording;
$("messages").addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const row = button.closest(".message");
  const text = row?.querySelector(".bubble")?.textContent || "";
  if (action === "copy") {
    try { await navigator.clipboard.writeText(text); button.textContent = "✓"; } catch { button.textContent = "Copy unavailable"; }
  } else if (action === "share") {
    if (navigator.share) await navigator.share({ text }).catch(() => {});
    else { await navigator.clipboard.writeText(text).catch(() => {}); button.textContent = "Copied"; }
  } else if (action === "speak") {
    if ("speechSynthesis" in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }
  } else if (action === "like" || action === "dislike") {
    button.classList.toggle("active");
  } else if (action === "regenerate") {
    const chat = activeChat();
    if (!chat || state.busy) return;
    const lastUser = [...chat.messages].reverse().find(message => message.role === "user");
    if (lastUser) {
      while (chat.messages.length && chat.messages[chat.messages.length - 1].role === "assistant") chat.messages.pop();
      persist();
      render();
      sendMessage(lastUser.content);
    }
  }
});

// INITIALIZE

if (!state.chats.length) {
newChat();
} else {
render();
}

loadModels();
