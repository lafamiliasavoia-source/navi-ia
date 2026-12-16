(() => {
  const cfg = window.NAVI_CONFIG;
  const $ = id => document.getElementById(id);
  const authBox = $("auth"), appBox = $("app");
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  let user = null, currentId = null, history = [], conversations = [];

  function status(s) { $("status").textContent = s; }
  function authMessage(s, bad=false) { $("authMsg").textContent=s; $("authMsg").style.color=bad?"#c0392b":"#26734d"; }
  function showBubble(role, content) {
    const empty = $("messages").querySelector(".welcome"); if (empty) empty.remove();
    const el = document.createElement("div"); el.className = "bubble " + role; el.textContent = content;
    $("messages").appendChild(el); $("messages").scrollTop = $("messages").scrollHeight; return el;
  }
  function resetChat() {
    currentId=null; history=[]; $("chatTitle").textContent="Nouvelle discussion";
    $("messages").innerHTML='<div class="welcome"><div class="welcomeIcon">✦</div><h2>Que veux-tu faire aujourd’hui ?</h2><p>Pose une question à Navi-IA.</p></div>';
    document.querySelectorAll(".conversation").forEach(x=>x.classList.remove("active"));
  }
  async function loadConversations() {
    const {data,error}=await client.from("conversations").select("id,title,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(100);
    if(error){console.error(error);return}
    conversations=data||[]; const list=$("conversationList"); list.innerHTML="";
    conversations.forEach(c=>{const el=document.createElement("div");el.className="conversation"+(c.id===currentId?" active":"");el.textContent=c.title||"Discussion";el.title=c.title||"Discussion";el.onclick=()=>openConversation(c.id);list.appendChild(el)});
  }
  async function openConversation(id) {
    const {data,error}=await client.from("conversations").select("*").eq("id",id).eq("user_id",user.id).single();
    if(error){alert("Impossible de charger cette conversation.");return}
    currentId=id;history=Array.isArray(data.messages)?data.messages:[];
    $("chatTitle").textContent=data.title||"Discussion";$("messages").innerHTML="";
    history.forEach(m=>showBubble(m.role==="user"?"user":"assistant",m.content));
    await loadConversations();
  }
  async function saveConversation() {
    if(!currentId) {
      const title=(history.find(m=>m.role==="user")?.content||"Nouvelle discussion").slice(0,60);
      const {data,error}=await client.from("conversations").insert({user_id:user.id,title,messages:history}).select("id").single();
      if(error) throw error; currentId=data.id; $("chatTitle").textContent=title;
    } else {
      const {error}=await client.from("conversations").update({messages:history,updated_at:new Date().toISOString()}).eq("id",currentId).eq("user_id",user.id);
      if(error) throw error;
    }
    await loadConversations();
  }
  async function enter(session) {
    user=session.user; authBox.classList.add("hidden");appBox.classList.remove("hidden");
    status("Connecté : "+user.email); await loadConversations();
    try {const r=await fetch("/api/status");const d=await r.json();if(d.ok){$("modelInfo").textContent="Ollama connecté · "+d.models.join(", ");}else $("modelInfo").textContent="Ollama non disponible";}catch{$("modelInfo").textContent="Serveur IA indisponible";}
  }
  $("signup").onclick=async()=>{const email=$("email").value.trim(),password=$("password").value;if(!email||password.length<6)return authMessage("Saisis un e-mail et un mot de passe d’au moins 6 caractères.",true);const {data,error}=await client.auth.signUp({email,password});if(error)return authMessage(error.message,true);if(data.session)enter(data.session);else authMessage("Compte créé. Si la confirmation e-mail est désactivée dans Supabase, connecte-toi maintenant.");};
  $("login").onclick=async()=>{const {data,error}=await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)return authMessage(error.message,true);authMessage("");enter(data.session);};
  $("logout").onclick=async()=>{await client.auth.signOut();user=null;appBox.classList.add("hidden");authBox.classList.remove("hidden");status("Déconnecté");resetChat();};
  $("newChat").onclick=resetChat;
  $("chatForm").onsubmit=async e=>{
    e.preventDefault();const prompt=$("prompt").value.trim();if(!prompt||!user)return;
    $("prompt").value="";history.push({role:"user",content:prompt});showBubble("user",prompt);
    const loading=showBubble("assistant","Navi-IA réfléchit…");$("send").disabled=true;
    try{
      const {data:{session}}=await client.auth.getSession();
      const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token},body:JSON.stringify({model:$("model").value,messages:[{role:"system",content:"Tu es Navi-IA, une IA logique, analytique et honnête. Ne flatte pas l’utilisateur. Réponds en français, clairement et étape par étape lorsque c’est utile."},...history]})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Erreur serveur");
      loading.textContent=result.reply||"(Réponse vide)";history.push({role:"assistant",content:result.reply||""});await saveConversation();
    }catch(err){loading.textContent="Erreur : "+err.message;}
    finally{$("send").disabled=false;$("prompt").focus();}
  };
  client.auth.getSession().then(({data})=>{if(data.session)enter(data.session);else status("Non connecté")});
  client.auth.onAuthStateChange((_event,session)=>{if(session&&!user)enter(session)});
})();