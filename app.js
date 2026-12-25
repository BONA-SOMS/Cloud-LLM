const DEFAULT_URL = "https://freellmapi-tk4w.onrender.com/v1";
const $ = (id) => document.getElementById(id);
const state = { chats: [], activeId: null, models: [], busy: false };
const saved = JSON.parse(localStorage.getItem("cloudllm_chats") || "[]");
state.chats = Array.isArray(saved) ? saved : [];
state.activeId = state.chats[0]?.id || null;
const config = {
  get url(){ return (localStorage.getItem("cloudllm_url") || DEFAULT_URL).replace(/\/+$/, ""); },
  get key(){ return localStorage.getItem("cloudllm_key") || ""; },
  get model(){ return localStorage.getItem("cloudllm_model") || ""; }
};
function persist(){ localStorage.setItem("cloudllm_chats", JSON.stringify(state.chats)); }
function activeChat(){ return state.chats.find(c => c.id === state.activeId); }
function newChat(){
  const chat={id:crypto.randomUUID(),title:"New chat",messages:[],updated:Date.now()};
  state.chats.unshift(chat);state.activeId=chat.id;persist();render();
  $("prompt").focus();
}
function render(){
  const chat=activeChat();
  $("welcome").style.display=chat && chat.messages.length ? "none" : "block";
  $("messages").innerHTML="";
  if(chat) chat.messages.forEach(m=>addMessage(m.role,m.content,false));
  $("history").innerHTML="";
  state.chats.forEach(c=>{
    const b=document.createElement("button");b.className="history-item"+(c.id===state.activeId?" active":"");
    b.textContent=c.title;b.onclick=()=>{state.activeId=c.id;render();closeSidebar();};$("history").appendChild(b);
  });
  $("modelLabel").textContent=config.model || (state.models[0]?.id || "Select a model");
}
function addMessage(role,content,scroll=true){
  const row=document.createElement("div");row.className="message "+role;
  const avatar=document.createElement("div");avatar.className="msg-avatar";avatar.textContent=role==="user"?"B":"✳";
  const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=content;
  row.append(avatar,bubble);$("messages").appendChild(row);
  if(scroll)$("conversation").scrollTop=$("conversation").scrollHeight;
  return bubble;
}
function setBusy(value){state.busy=value;$("sendBtn").disabled=value;$("sendBtn").textContent=value?"…":"↑";}
async function api(path,options={}){
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(config.key)headers.Authorization="Bearer "+config.key;
  const response=await fetch(config.url+path,{...options,headers});
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch{data={raw};}
  if(!response.ok)throw new Error(data.error?.message||data.message||data.detail||("HTTP "+response.status));
  return data;
}
async function loadModels(){
  try{
    const data=await api("/models");
    state.models=data.data||data.models||[];
    const select=$("modelSelect");select.innerHTML="";
    state.models.forEach(m=>{const o=document.createElement("option");o.value=m.id;o.textContent=m.id;select.appendChild(o);});
    if(!state.models.length){select.innerHTML='<option value="">No models returned</option>';}
    const chosen=state.models.some(m=>m.id===config.model)?config.model:state.models[0]?.id||"";
    if(chosen)select.value=chosen;
    $("modelLabel").textContent=chosen||"Connected";
    $("statusDot").classList.add("online");
  }catch(error){
    $("modelLabel").textContent="Not connected";
    $("statusDot").classList.remove("online");
    $("modelSelect").innerHTML='<option value="">Connection unavailable</option>';
  }
}
async function sendMessage(text){
  if(state.busy||!text.trim())return;
  if(!activeChat())newChat();
  const chat=activeChat();const prompt=text.trim();
  chat.messages.push({role:"user",content:prompt});chat.updated=Date.now();
  if(chat.title==="New chat")chat.title=prompt.slice(0,38)+(prompt.length>38?"…":"");
  persist();render();setBusy(true);
  const thinking=addMessage("assistant","Thinking…");
  try{
    const model=config.model||state.models[0]?.id;
    if(!model)throw new Error("No model is available. Open Settings and test your API connection.");
    const result=await api("/chat/completions",{method:"POST",body:JSON.stringify({
      model,
      messages:chat.messages.map(m=>({role:m.role,content:m.content})),
      stream:false
    })});
    const answer=result.choices?.[0]?.message?.content;
    if(!answer)throw new Error("The API returned no message. Check the selected model.");
    thinking.textContent=typeof answer==="string"?answer:JSON.stringify(answer);
    chat.messages.push({role:"assistant",content:thinking.textContent});
    persist();
  }catch(error){
    thinking.classList.add("error");thinking.textContent="I couldn't reach the model: "+error.message+"\n\nOpen Settings to check the API URL, API key, and model.";
  }finally{setBusy(false);$("conversation").scrollTop=$("conversation").scrollHeight;}
}
$("chatForm").addEventListener("submit",e=>{e.preventDefault();const value=$("prompt").value;$("prompt").value="";$("prompt").style.height="auto";sendMessage(value);});
$("prompt").addEventListener("input",e=>{e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,180)+"px";});
$("prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("chatForm").requestSubmit();}});
$("newChat").onclick=newChat;
document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>sendMessage(b.dataset.prompt));
function openSidebar(){$("sidebar").classList.add("open");$("scrim").classList.add("show");}
function closeSidebar(){$("sidebar").classList.remove("open");$("scrim").classList.remove("show");}
$("openSidebar").onclick=openSidebar;$("closeSidebar").onclick=closeSidebar;$("scrim").onclick=closeSidebar;
function openSettings(){
  $("apiUrl").value=config.url;$("apiKey").value=config.key;
  $("settingsModal").classList.add("open");$("connectionResult").textContent="";
  if(state.models.length){$("modelSelect").innerHTML="";state.models.forEach(m=>{const o=document.createElement("option");o.value=m.id;o.textContent=m.id;$("modelSelect").appendChild(o);});}
  if(config.model)$("modelSelect").value=config.model;
}
function closeSettings(){$("settingsModal").classList.remove("open");}
$("settingsTop").onclick=openSettings;$("settingsSide").onclick=openSettings;$("closeSettings").onclick=closeSettings;
$("settingsModal").addEventListener("click",e=>{if(e.target===$("settingsModal"))closeSettings();});
function saveConfig(){
  localStorage.setItem("cloudllm_url",$("apiUrl").value.trim().replace(/\/+$/,""));
  localStorage.setItem("cloudllm_key",$("apiKey").value.trim());
  localStorage.setItem("cloudllm_model",$("modelSelect").value);
}
$("saveSettings").onclick=async()=>{saveConfig();await loadModels();$("connectionResult").textContent="Settings saved in this browser.";};
$("testConnection").onclick=async()=>{saveConfig();$("connectionResult").textContent="Checking…";await loadModels();$("connectionResult").textContent=state.models.length?"Connected — "+state.models.length+" model(s) found.":"Could not load models. Check the URL, key, and server CORS settings.";};
$("attachBtn").onclick=()=>{$("connectionResult").textContent="File uploads are planned for a later version.";openSettings();};
if(!state.chats.length)newChat();else render();
loadModels();