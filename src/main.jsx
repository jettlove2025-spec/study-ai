
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const tools = ["Übersicht","AI Chat","Live Tutor","Lernzettel","Karteikarten","Quiz","Schulaufgaben","Lernplan"];

const clean = s => String(s || "").replace(/```(?:json|markdown)?/gi,"").replace(/```/g,"").trim();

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
    throw new Error("Die KI hat eine leere Antwort geliefert. Bitte erneut versuchen.");
  return answer.trim();
}

function formatText(raw) {
  const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  let html = esc(clean(raw));
  html = html.replace(/^### (.*)$/gm,"<h3>$1</h3>")
    .replace(/^## (.*)$/gm,"<h2>$1</h2>")
    .replace(/^# (.*)$/gm,"<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
    .replace(/\*(.+?)\*/g,"<em>$1</em>")
    .replace(/`([^`]+)`/g,"<code>$1</code>");

  const lines = html.split("\n");
  let out = "", inList = false;
  for (const line of lines) {
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) { out += "<ul>"; inList = true; }
      out += "<li>" + line.replace(/^\s*[-*]\s+/,"") + "</li>";
    } else {
      if (inList) { out += "</ul>"; inList = false; }
      if (/^\s*\d+\.\s+/.test(line))
        out += "<p>• " + line.replace(/^\s*\d+\.\s+/,"") + "</p>";
      else if (line.trim())
        out += /^<h[1-3]>/.test(line) ? line : "<p>" + line + "</p>";
    }
  }
  if (inList) out += "</ul>";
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

  async function send(text=input){
    if(!text.trim() || loading) return;
    const next=[...messages,{role:"user",text:text.trim()}];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError("");
    try{
      const reply=await askAI(text,next.slice(-10));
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
        prompt=`Erstelle einen fachlich korrekten, übersichtlichen Lernzettel auf Deutsch zum Thema "${topic}". Nutze Markdown-Überschriften (#, ##), kurze Absätze, Listen und korrekt erklärte Formeln.`;
      if(kind==="Quiz")
        prompt=`Erstelle ein Quiz mit 8 Fragen zum Thema "${topic}". Nummeriere die Fragen und gib die Lösungen gesammelt am Ende an.`;
      if(kind==="Schulaufgaben")
        prompt=`Erstelle eine realistische Übungsschulaufgabe zum Thema "${topic}" mit Aufgaben, Punkten und vollständigen Lösungen am Ende.`;
      const answer=await askAI(prompt);
      setResult(answer);
      setPage(kind);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  }

  async function makeCards(){
    setLoading(true);
    setError("");
    try{
      const raw=await askAI(`Erstelle genau 10 Karteikarten zum Thema "${topic}". Antworte ausschließlich als JSON-Array. Jede Karte hat die Felder "question" und "answer". Beispiel: [{"question":"Frage","answer":"Antwort"}]`);
      let parsed;
      try{
        const match=clean(raw).match(/\[[\s\S]*\]/);
        if(!match) throw new Error("Kein JSON-Array gefunden");
        parsed=JSON.parse(match[0]);
      }catch{
        const lines=clean(raw).split("\n").filter(x=>x.trim());
        parsed=lines.slice(0,10).map((x,i)=>({question:`Karte ${i+1}`,answer:x}));
      }
      const valid=Array.isArray(parsed)
        ?parsed.filter(x=>x&&(x.question||x.front)&&(x.answer||x.back))
          .map(x=>({question:x.question||x.front,answer:x.answer||x.back}))
        :[];
      if(!valid.length) throw new Error("Die KI-Antwort enthielt keine verwendbaren Karteikarten.");
      setCards(valid);
      setCardIndex(0);
      setShowAnswer(false);
      setPage("Karteikarten");
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  }

  function startMic(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){
      setError("Dein Browser unterstützt keine Spracheingabe. Bitte Chrome verwenden oder tippen.");
      return;
    }
    const rec=new SR();
    rec.lang="de-DE";
    rec.interimResults=false;
    rec.onresult=e=>send(e.results[0][0].transcript);
    rec.onerror=()=>setError("Mikrofon konnte nicht verwendet werden. Bitte Berechtigung prüfen.");
    rec.start();
  }

  const nav=<nav>{tools.map(t=>
    <button key={t} className={page===t?"active":""} onClick={()=>setPage(t)}>{t}</button>
  )}</nav>;

  const board = boardTopic.toLowerCase().includes("pythag") ? (
    <svg viewBox="0 0 600 330" role="img" aria-label="Rechtwinkliges Dreieck">
      <path d="M100 260 L100 65 L390 260 Z" fill="rgba(124,92,255,.13)" stroke="#a78bfa" strokeWidth="5"/>
      <path d="M100 230 L130 230 L130 260" fill="none" stroke="white" strokeWidth="3"/>
      <text x="75" y="165" fill="white" fontSize="24">a</text>
      <text x="240" y="290" fill="white" fontSize="24">b</text>
      <text x="255" y="145" fill="white" fontSize="24">c</text>
      <text x="420" y="105" fill="#c4b5fd" fontSize="25">a² + b² = c²</text>
      <text x="420" y="145" fill="white" fontSize="17">Kathete² + Kathete²</text>
      <text x="420" y="170" fill="white" fontSize="17">= Hypotenuse²</text>
    </svg>
  ) : boardTopic.toLowerCase().includes("strom") || boardTopic.toLowerCase().includes("elektr") ? (
    <svg viewBox="0 0 600 330" role="img" aria-label="Einfacher Stromkreis">
      <path d="M100 85 H480 V250 H100 Z" fill="none" stroke="#a78bfa" strokeWidth="5"/>
      <path d="M100 145 H155 M190 145 H250" stroke="white" strokeWidth="4"/>
      <path d="M155 115 V175 M190 125 V165" stroke="#fbbf24" strokeWidth="5"/>
      <circle cx="350" cy="85" r="30" fill="none" stroke="#fbbf24" strokeWidth="4"/>
      <path d="M330 65 L370 105 M370 65 L330 105" stroke="#fbbf24" strokeWidth="3"/>
      <text x="115" y="215" fill="white" fontSize="20">Batterie</text>
      <text x="320" y="145" fill="white" fontSize="20">Lampe</text>
      <text x="100" y="300" fill="#c4b5fd" fontSize="22">Geschlossener Stromkreis</text>
    </svg>
  ) : (
    <svg viewBox="0 0 600 330">
      <rect x="55" y="40" width="490" height="250" rx="18" fill="#171a25" stroke="#a78bfa" strokeWidth="3"/>
      <text x="300" y="150" textAnchor="middle" fill="white" fontSize="25">Deine Tafel</text>
      <text x="300" y="190" textAnchor="middle" fill="#c4b5fd" fontSize="18">Wähle Pythagoras oder Elektrizität</text>
    </svg>
  );

  return <div className="app">
    <header>
      <div className="brand">🎓 Study AI</div>
      <span>Dein persönlicher Lernassistent</span>
    </header>
    {nav}
    <main>
      {page==="Übersicht" && <section>
        <h1>Willkommen bei Study AI</h1>
        <p>Was möchtest du heute lernen?</p>
        <div className="tiles">{tools.slice(1).map(t=>
          <button className="tile" onClick={()=>setPage(t)} key={t}>{t} ↗</button>
        )}</div>
      </section>}

      {page==="AI Chat" && <section>
        <h1>AI Chat</h1>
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
          <button onClick={()=>send()}>Senden</button>
        </div>
      </section>}

      {page==="Live Tutor" && <section>
        <h1>Live Tutor</h1>
        <p>Stell eine Frage – der Tutor erklärt und veranschaulicht sie an der Tafel.</p>
        <div className="board">
          <div className="boardtop">✏️ Digitale Tafel <span>Study AI</span></div>
          {board}
          <div className="boardcaption">Skizze zum Thema: {boardTopic}</div>
        </div>
        <label>Thema für die Tafel</label>
        <input value={boardTopic} onChange={e=>setBoardTopic(e.target.value)} placeholder="z. B. Satz des Pythagoras"/>
        <div className="row">
          <button onClick={startMic}>🎙️ Sprechen</button>
          <button className={voiceOn?"active":""} onClick={()=>setVoiceOn(v=>!v)}>
            🔊 Sprachausgabe {voiceOn?"An":"Aus"}
          </button>
        </div>
        <div className="composer">
          <input value={input} onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Frag deinen Tutor …"/>
          <button onClick={()=>send()}>Fragen</button>
        </div>
        {messages.slice(-4).map((m,i)=><article className={m.role} key={i}>
          <b>{m.role==="user"?"Du":"Tutor"}</b>
          <div className="formatted" dangerouslySetInnerHTML={{__html:formatText(m.text)}}/>
        </article>)}
      </section>}

      {["Lernzettel","Quiz","Schulaufgaben"].includes(page) && <section>
        <h1>{page}</h1>
        <label>Thema</label>
        <input value={topic} onChange={e=>setTopic(e.target.value)}/>
        <button disabled={loading} onClick={()=>generate(page)}>
          {loading?"Wird erstellt …":`${page} erstellen`}
        </button>
        {result&&<div className="result formatted" dangerouslySetInnerHTML={{__html:formatText(result)}}/>}
      </section>}

      {page==="Karteikarten" && <section>
        <h1>Karteikarten</h1>
        <label>Thema</label>
        <input value={topic} onChange={e=>setTopic(e.target.value)}/>
        <button disabled={loading} onClick={makeCards}>
          {loading?"Erstelle …":"Karteikarten erstellen"}
        </button>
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

      {page==="Lernplan" && <section>
        <h1>Lernplan</h1>
        <p>Plane deine nächste Lerneinheit.</p>
        <input placeholder="Was möchtest du lernen?"/>
        <p>Teile dein Thema in kleine Lerneinheiten und hake sie nach und nach ab.</p>
      </section>}

      {error&&<div className="error">⚠️ {error}<button onClick={()=>setError("")}>Schließen</button></div>}
    </main>
    <footer>Study AI · Lernen verständlich gemacht</footer>
  </div>;
}

createRoot(document.getElementById("root")).render(<App/>);
    
