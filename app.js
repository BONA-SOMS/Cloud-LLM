const DEFAULT_URL = "https://freellmapi-tk4w.onrender.com/v1";

const $ = id => document.getElementById(id);

const state = {
chats: [],
activeId: null,
models: [],
busy: false,
lastError: ""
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
).replace(/\\/+$/, "");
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
false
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

function addMessage(role, content, scroll = true) {
const row = document.createElement("div");
row.className = "message " + role;

const avatar = document.createElement("div");
avatar.className = "msg-avatar";
avatar.textContent = role === "user" ? "B" : "✳";

const bubble = document.createElement("div");
bubble.className = "bubble";
bubble.textContent = content;

row.append(avatar, bubble);

$("messages").appendChild(row);

if (scroll) {
$("conversation").scrollTop =
$("conversation").scrollHeight;
}

return bubble;
}

function setBusy(value) {
state.busy = value;

$("sendBtn").disabled = value;
$("sendBtn").textContent = value ? "…" : "↑";
}

// API REQUEST

async function api(path, options = {}) {
const headers = {
"Content-Type": "application/json",
...(options.headers || {})
};

if (config.key) {
headers.Authorization = "Bearer " + config.key;
}

const response = await fetch(
config.url + path,
{
...options,
headers
}
);

const raw = await response.text();

let data = {};

try {
data = raw ? JSON.parse(raw) : {};
} catch {
data = { raw };
}

if (!response.ok) {
const message =
data.error?.message ||
data.message ||
data.detail ||
data.raw ||
"HTTP " + response.status;

throw new Error(
  "HTTP " + response.status + ": " + message
);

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

async function sendMessage(text) {
if (state.busy || !text.trim()) return;

if (!activeChat()) {
newChat();
}

const chat = activeChat();
const prompt = text.trim();

chat.messages.push({
role: "user",
content: prompt
});

chat.updated = Date.now();

if (chat.title === "New chat") {
chat.title =
prompt.slice(0, 38) +
(prompt.length > 38 ? "…" : "");
}

persist();
render();

setBusy(true);

const thinking = addMessage(
"assistant",
"Thinking…"
);

try {
const model =
config.model ||
state.models[0]?.id;

if (!model) {
  throw new Error(
    "No model selected. Test your API connection in Settings."
  );
}

const result = await api(
  "/chat/completions",
  {
    method: "POST",

    body: JSON.stringify({
      model,

      messages: chat.messages.map(message => ({
        role: message.role,
        content: message.content
      })),

      stream: false
    })
  }
);

const answer =
  result.choices?.[0]?.message?.content;

if (!answer) {
  throw new Error(
    "The API returned no message. Check the selected model."
  );
}

thinking.textContent =
  typeof answer === "string"
    ? answer
    : JSON.stringify(answer);

chat.messages.push({
  role: "assistant",
  content: thinking.textContent
});

persist();

} catch (error) {
thinking.classList.add("error");

thinking.textContent =
  "Cloud LLM Error:\n\n" +
  error.message +
  "\n\nCheck your API URL, API key, and model in Settings.";

} finally {
setBusy(false);

$("conversation").scrollTop =
  $("conversation").scrollHeight;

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
$("apiUrl").value.trim().replace(/\\/+$/, "")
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

$("attachBtn").onclick = () => {
$("connectionResult").textContent =
"File uploads are planned for a later version.";

openSettings();
};

// INITIALIZE

if (!state.chats.length) {
newChat();
} else {
render();
}

loadModels();
