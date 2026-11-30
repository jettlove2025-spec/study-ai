
import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const tools = ["Übersicht","AI Chat","Live Tutor","Lernzettel","Karteikarten","Quiz","Schulaufgaben","Lernplan"];

async function askAI(message, history = []) {
  const r = await fetch("/api/chat", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({message,history})
  });
  const data = await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(data.error || `Serverfehler ${r.status}`);
  const answer = data.reply || data.response || data.text || data.output;
  if (typeof answer !== "string" || !answer.trim())
    throw new Error("Die KI hat eine leere Antwort geliefert.");
  return answer.trim();
}

function formatText(raw) {
  const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  let html = esc(String(raw || ""));
  html = html.replace(/^### (.*)$/gm,"<h3>$1</h3>")
    .replace(/^## (.*)$/gm,"<h2>$1</h2>")
    .replace(/^# (.*)$/gm,"<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
    .replace(/\*(.+?)\*/g,"<em>$1</em>")
    .replace(/`([^`]+)`/g,"<code>$1</code>");
  const lines=html.split("\n");
  let out="",list=false;
  for(const line of lines){
    if(/^\s*[-*]\s+/.test(line)){
      if(!list){out+="<ul>";list=true;}
      out+="<li>"+line.replace(/^\s*[-*]\s+/,"")+"</li>";
    }else{
      if(list){out+="</ul>";list=false;}
      if(line.trim()) out+=/^<h[1-3]>/.test(line)?line:"<p>"+line+"</p>";
    }
  }
  if(list)out+="</ul>";
  return out;
}

function App(){
  const [page,setPage]=useState("Übersicht");
  const [messages,setMessages]=useState([]);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const [topic,setTopic]=useState("Elektrische Grundgrößen");
  const [result,setResult]=useState("");
  const [cards,setCards]=useState([]);
  const [cardIndex,setCardIndex]=useState(0);
  const [showAnswer,setShowAnswer]=useState(false);
  const [boardTopic,setBoardTopic]=useState("Satz des Pythagoras");
  const [voiceOn,setVoiceOn]=useState(false);
  const [error,setError]=useState("");
  const [files,setFiles]=useState([]);
  const fileRef=useRef(null);

  async function addFiles(event){
    const selected=Array.from(event.target.files || []);
    const allowed=["txt","md","csv"];
    const additions=[];
    for(const file of selected){
      const ext=file.name.split(".").pop().toLowerCase();
      if(!allowed.includes(ext)){
        setError(file.name+": Aktuell werden TXT, MD und CSV direkt unterstützt. PDF, DOCX und Bilder kommen im nächsten Ausbau.");
        continue;
      }
      if(file.size>2*1024*1024){
        setError(file.name+": Die Datei ist größer als 2 MB.");
        continue;
      }
      try{
        const content=await file.text();
        additions.push({
          id:Date.now()+"-"+Math.random(),
          name:file.name,
          content:content.slice(0,30000)
        });
      }catch{
        setError(file.name+": Datei konnte nicht gelesen werden.");
      }
    }
    setFiles(old=>[...old,...additions]);
    event.target.value="";
  }

  function removeFile(id){
    setFiles(old=>old.filter(f=>f.id!==id));
  }

  function fileContext(){
    if(!files.length)return "";
    return "\n\nDIESE HOCHGELADENEN LERNMATERIALIEN SOLLST DU BERÜCKSICHTIGEN:\n"+
      files.map(f=>"\n--- Datei: "+f.name+" ---\n"+f.content).join("\n");
  }

  async function send(text=input){
    if(!text.trim() || loading)return;
    const context=fileContext();
    const question=text.trim()+(context?
      "\n\nBitte beantworte meine Frage unter Berücksichtigung dieser Dateien:"+context:"");
    const next=[...messages,{role:"user",text:text.trim()}];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError("");
    try{
      const reply=await askAI(question,next.slice(-10));
      setMessages(v=>[...v,{role:"assistant",text:reply}]);
      if(voiceOn && "speechSynthesis" in window){
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
      }
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  }

  async function generate(kind){
    setLoading(true);
    setError("");
    setResult("");
    try{
      let prompt="";
      if(kind==="Lernzettel")
        prompt=`Erstelle einen übersichtlichen Lernzettel zum Thema "${topic}". Nutze Markdown-Überschriften, Listen und Formeln.`;
      if(kind==="Quiz")
        prompt=`Erstelle ein Quiz mit 8 Fragen zum Thema "${topic}" und gib die Lösungen am Ende an.`;
      if(kind==="Schulaufgaben")
        prompt=`Erstelle eine Übungsschulaufgabe zum Thema "${topic}" mit Punkten und Lösungen.`;
      const answer=await askAI(prompt+fileContext());
      setResult(answer);
      setPage(kind);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  }

  async function makeCards(){
    setLoading(true);
    setError("");
    try{
      const raw=await askAI(
        `Erstelle genau 10 Karteikarten zum Thema "${topic}". Nutze auch meine hochgeladenen Dateien. Antworte ausschließlich als JSON-Array mit "question" und "answer".`+fileContext()
      );
      const match=raw.match(/\[[\s\S]*\]/);
      if(!match)throw new Error("Die KI hat keine gültigen Karteikarten geliefert. Bitte erneut versuchen.");
      const parsed=JSON.parse(match[0]);
      const valid=parsed.filter(x=>x.question&&x.answer);
      if(!valid.length)throw new Error("Keine gültigen Karten gefunden.");
      setCards(valid);
      setCardIndex(0);
      setShowAnswer(false);
      setPage("Karteikarten");
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  }

  function startMic(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){setError("Spracheingabe wird von deinem Browser nicht unterstützt.");return;}
    const rec=new SR();
    rec.lang="de-DE";
    rec.onresult=e=>send(e.results[0][0].transcript);
    rec.onerror=()=>setError("Mikrofon konnte nicht verwendet werden.");
    rec.start();
  }

  const nav=<nav>{tools.map(t=>
    <button key={t} className={page===t?"active":""} onClick={()=>setPage(t)}>{t}</button>
  )}</nav>;

  const board=boardTopic.toLowerCase().includes("pythag")?(
    <svg viewBox="0 0 600 330">
      <path d="M100 260 L100 65 L390 260 Z" fill="rgba(124,92,255,.13)" stroke="#a78bfa" strokeWidth="5"/>
      <text x="75" y="165" fill="white" fontSize="24">a</text>
      <text x="240" y="290" fill="white" fontSize="24">b</text>
      <text x="255" y="145" fill="white" fontSize="24">c</text>
      <text x="420" y="105" fill="#c4b5fd" fontSize="25">a² + b² = c²</text>
    </svg>
  ):(
    <svg viewBox="0 0 600 330">
      <rect x="55" y="40" width="490" height="250" rx="18" fill="#171a25" stroke="#a78bfa" strokeWidth="3"/>
      <text x="300" y="150" textAnchor="middle" fill="white" fontSize="25">Study AI Tafel</text>
      <text x="300" y="190" textAnchor="middle" fill="#c4b5fd" fontSize="18">{boardTopic}</text>
    </svg>
  );

  return <div className="app">
    <header>
      <div className="brand">🎓 Study AI</div>
      <span>Dein persönlicher Lernassistent</span>
    </header>
    {nav}
    <main>
      {page==="Übersicht"&&<section>
        <h1>Willkommen bei Study AI</h1>
        <p>Was möchtest du heute lernen?</p>
        <div className="tiles">{tools.slice(1).map(t=>
          <button className="tile" onClick={()=>setPage(t)} key={t}>{t} ↗</button>
        )}</div>
      </section>}

      {page==="AI Chat"&&<section>
        <h1>AI Chat</h1>

        <div className="upload">
          <div className="upload-title">📎 Deine Lernmaterialien</div>
          <p>Füge mehrere TXT-, MD- oder CSV-Dateien hinzu.</p>
          <input ref={fileRef} type="file" multiple accept=".txt,.md,.csv,text/plain,text/csv" onChange={addFiles}/>
          {files.map(f=><div className="file-item" key={f.id}>
            📄 {f.name}
            <button onClick={()=>removeFile(f.id)}>Entfernen</button>
          </div>)}
          <small>{files.length} Dateien hinzugefügt</small>
        </div>

        <div className="chat">
          {messages.map((m,i)=><article className={m.role} key={i}>
            <b>{m.role==="user"?"Du":"Study AI"}</b>
            <div className="formatted" dangerouslySetInnerHTML={{__html:formatText(m.text)}}/>
          </article>)}
          {loading&&<p className="muted">Study AI denkt nach …</p>}
        </div>
        <div className="composer">
          <input value={input} onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Stelle deine Lernfrage …"/>
          <button disabled={loading} onClick={()=>send()}>Senden</button>
        </div>
      </section>}

      {page==="Live Tutor"&&<section>
        <h1>Live Tutor</h1>
        <p>Stell eine Frage – der Tutor erklärt sie an der Tafel.</p>
        <div className="board">
          <div className="boardtop">✏️ Digitale Tafel</div>
          {board}
          <div className="boardcaption">{boardTopic}</div>
        </div>
        <input value={boardTopic} onChange={e=>setBoardTopic(e.target.value)}/>
        <div className="row">
          <button onClick={startMic}>🎙️ Sprechen</button>
          <button onClick={()=>setVoiceOn(v=>!v)}>🔊 Sprache {voiceOn?"An":"Aus"}</button>
        </div>
        <div className="composer">
          <input value={input} onChange={e=>setInput(e.target.value)} placeholder="Frag deinen Tutor …"/>
          <button onClick={()=>send()}>Fragen</button>
        </div>
        {messages.slice(-4).map((m,i)=><article key={i}>
          <b>{m.role==="user"?"Du":"Tutor"}</b>
          <div className="formatted" dangerouslySetInnerHTML={{__html:formatText(m.text)}}/>
        </article>)}
      </section>}

      {["Lernzettel","Quiz","Schulaufgaben"].includes(page)&&<section>
        <h1>{page}</h1>
        <label>Thema</label>
        <input value={topic} onChange={e=>setTopic(e.target.value)}/>
        <button disabled={loading} onClick={()=>generate(page)}>
          {loading?"Wird erstellt …":page+" erstellen"}
        </button>
        {result&&<div className="result formatted" dangerouslySetInnerHTML={{__html:formatText(result)}}/>}
      </section>}

      {page==="Karteikarten"&&<section>
        <h1>Karteikarten</h1>
        <label>Thema</label>
        <input value={topic} onChange={e=>setTopic(e.target.value)}/>
        <button disabled={loading} onClick={makeCards}>Karteikarten erstellen</button>
        {cards.length>0&&<div className="flash" onClick={()=>setShowAnswer(v=>!v)}>
          <small>{showAnswer?"ANTWORT":"FRAGE"} · {cardIndex+1}/{cards.length}</small>
          <h2>{showAnswer?cards[cardIndex].answer:cards[cardIndex].question}</h2>
          <p>Tippen zum Umdrehen</p>
          <div className="row">
            <button onClick={e=>{e.stopPropagation();setCardIndex(v=>Math.max(0,v-1));setShowAnswer(false)}}>Zurück</button>
            <button onClick={e=>{e.stopPropagation();setCardIndex(v=>(v+1)%cards.length);setShowAnswer(false)}}>Weiter</button>
          </div>
        </div>}
      </section>}

      {page==="Lernplan"&&<section>
        <h1>Lernplan</h1>
        <p>Plane deine nächste Lerneinheit.</p>
        <input placeholder="Was möchtest du lernen?"/>
      </section>}

      {error&&<div className="error">⚠️ {error}<button onClick={()=>setError("")}>Schließen</button></div>}
    </main>
    <footer>Study AI · Lernen verständlich gemacht</footer>
  </div>;
}

createRoot(document.getElementById("root")).render(<App/>);
    
