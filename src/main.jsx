
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  GraduationCap, LayoutDashboard, MessageCircle, Layers, BookOpen,
  FileText, Brain, AudioLines, Settings, Menu, Plus, Send, Sparkles,
  Paperclip, ChevronRight, Globe2, Copy, Check, ArrowLeft,
  ArrowRight, RotateCw, RefreshCw
} from "lucide-react";
import "./style.css";

function renderInline(text) {
  return text.split(/(\*\*.*?\*\*|`.*?`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`"))
      return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function renderMessage(text) {
  return text.split("\n").map((line, i) => {
    const t = line.trim();
    if (!t) return <div key={i} className="md-space" />;
    if (t.startsWith("### ")) return <h4 key={i}>{renderInline(t.slice(4))}</h4>;
    if (t.startsWith("## ")) return <h3 key={i}>{renderInline(t.slice(3))}</h3>;
    if (t.startsWith("# ")) return <h2 key={i}>{renderInline(t.slice(2))}</h2>;
    if (/^[-*]\s/.test(t))
      return <p key={i} className="md-list-item">• {renderInline(t.slice(2))}</p>;
    return <p key={i}>{renderInline(t)}</p>;
  });
}

const tools = [
  { title: "Lernzettel", desc: "Themen zusammenfassen", icon: BookOpen, tag: "Beliebt" },
  { title: "Karteikarten", desc: "Wissen aktiv wiederholen", icon: Layers, tag: "Lernen" },
  { title: "Übungsschulaufgaben", desc: "Prüfungen trainieren", icon: FileText, tag: "Prüfen" },
  { title: "Quiz", desc: "Teste dein Wissen", icon: Brain, tag: "Training" }
];

function App() {
  const [active, setActive] = useState("Übersicht");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [notesTopic, setNotesTopic] = useState("");
  const [notesLength, setNotesLength] = useState("Mittel");
  const [notesResult, setNotesResult] = useState("");
  const [notesError, setNotesError] = useState("");
  const [copied, setCopied] = useState(false);

  const [cardTopic, setCardTopic] = useState("");
  const [cardSource, setCardSource] = useState("");
  const [flashcards, setFlashcards] = useState([]);
  const [currentCard, setCurrentCard] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [cardsError, setCardsError] = useState("");

  const suggestions = [
    "Erkläre mir die Photosynthese einfach",
    "Erstelle einen Lernzettel über Elektrizität",
    "Teste mich zu quadratischen Funktionen"
  ];

  async function askAI(message, history = []) {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "KI-Anfrage fehlgeschlagen.");
    return data.reply || "";
  }

  async function sendMessage(text = prompt) {
    const clean = text.trim();
    if (!clean || busy) return;

    const next = [...messages, { role: "user", text: clean }];
    setMessages(next);
    setPrompt("");
    setActive("AI Chat");
    setBusy(true);

    try {
      const reply = await askAI(clean, next.slice(-10));
      setMessages([...next, { role: "assistant", text: reply }]);
    } catch (error) {
      setMessages([...next, {
        role: "assistant",
        text: "Fehler: " + error.message
      }]);
    } finally {
      setBusy(false);
    }
  }

  async function createNotes() {
    if (!notesTopic.trim() || busy) return;
    setBusy(true);
    setNotesError("");
    setNotesResult("");

    const lengths = {
      Kurz: "kurz und kompakt",
      Mittel: "ausführlich, aber übersichtlich",
      Ausführlich: "sehr ausführlich mit vielen Beispielen"
    };

    const message = `Erstelle einen hochwertigen Lernzettel zum Thema: ${notesTopic}

Länge: ${lengths[notesLength]}.

Verwende:
- Eine klare Überschrift und Zwischenüberschriften
- Verständliche Schritt-für-Schritt-Erklärungen
- Fett markierte Fachbegriffe und Definitionen
- Aufzählungen und passende Beispiele
- Am Ende eine Zusammenfassung und einen Merksatz

Antworte auf Deutsch und nutze Markdown.`;

    try {
      setNotesResult(await askAI(message));
    } catch (error) {
      setNotesError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function createCards() {
    if ((!cardTopic.trim() && !cardSource.trim()) || busy) return;
    setBusy(true);
    setCardsError("");
    setFlashcards([]);
    setCurrentCard(0);
    setShowAnswer(false);

    const message = `Erstelle genau 10 Karteikarten auf Deutsch.
Thema: ${cardTopic || "Der folgende Lernstoff"}
Lernstoff:
${cardSource}

Jede Karte braucht eine kurze Frage und eine verständliche Antwort.
Gib ausschließlich ein gültiges JSON-Array zurück, ohne Markdown.
Format:
[{"question":"Frage","answer":"Antwort"}]
Erstelle genau 10 Objekte.`;

    try {
      const reply = await askAI(message);
      const clean = reply.replace(/```json|```/gi, "").trim();
      const start = clean.indexOf("[");
      const end = clean.lastIndexOf("]");
      if (start < 0 || end < 0) throw new Error("Kein gültiges Kartenformat erhalten.");

      const parsed = JSON.parse(clean.slice(start, end + 1));
      const valid = parsed.filter(c =>
        c && typeof c.question === "string" &&
        typeof c.answer === "string" &&
        c.question.trim() && c.answer.trim()
      );
      if (!valid.length) throw new Error("Keine gültigen Karten gefunden.");
      setFlashcards(valid);
    } catch (error) {
      setCardsError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyNotes() {
    try {
      await navigator.clipboard.writeText(notesResult);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotesError("Kopieren ist gerade nicht möglich.");
    }
  }

  function chooseTool(title) {
    if (title === "Lernzettel" || title === "Karteikarten") {
      setActive(title);
      return;
    }
    const prompts = {
      Quiz: "Erstelle ein Quiz mit 10 Fragen zum Thema: ",
      Übungsschulaufgaben: "Erstelle eine realistische Übungsschulaufgabe mit Lösungen zum Thema: "
    };
    setActive("AI Chat");
    setPrompt(prompts[title] || "");
  }

  const nav = [
    { label: "Übersicht", icon: LayoutDashboard },
    { label: "AI Chat", icon: MessageCircle },
    { label: "Lernzettel", icon: BookOpen },
    { label: "Karteikarten", icon: Layers },
    { label: "Schulaufgaben", icon: FileText },
    { label: "Quiz & Training", icon: Brain },
    { label: "Live Tutor", icon: AudioLines, soon: true }
  ];

  function nextCard() {
    setShowAnswer(false);
    setCurrentCard(i => Math.min(i + 1, flashcards.length - 1));
  }

  function previousCard() {
    setShowAnswer(false);
    setCurrentCard(i => Math.max(i - 1, 0));
  }

  return (
    
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><GraduationCap size={22} /></div>
          <span>Study <b>AI</b></span>
          <button className="mobile-close icon-btn" onClick={() => setMobileMenu(false)}>×</button>
        </div>

        <button className="new-chat" onClick={() => {
          setMessages([]);
          setPrompt("");
          setActive("AI Chat");
          setMobileMenu(false);
        }}>
          <Plus size={17} /> Neuer Chat
        </button>

        <div className="nav-label">WORKSPACE</div>
        <nav>
          {nav.map(({ label, icon: Icon, soon }) => (
            <button key={label}
              className={`nav-item ${active === label ? "selected" : ""}`}
              onClick={() => {
                setActive(label);
                setMobileMenu(false);
              }}>
              <Icon size={18} />
              <span>{label}</span>
              {soon && <span className="soon">Bald</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <Sparkles size={16} />
            <b>Dein Lernbereich</b>
            <p>Deine Lernwerkzeuge an einem Ort.</p>
          </div>
          <button className="nav-item">
            <Settings size={18} /><span>Einstellungen</span>
          </button>
          <div className="profile">
            <div className="avatar">S</div>
            <div><b>Mein Study AI</b><small>Lokale Vorschau</small></div>
            <Globe2 size={16} />
          </div>
        </div>
      </aside>

      {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="mobile-menu icon-btn" onClick={() => setMobileMenu(true)}>
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            Workspace <ChevronRight size={14} /> <b>{active}</b>
          </div>
          <div className="top-actions">
            <span className="language"><Globe2 size={15} /> DE</span>
            <div className="top-avatar">S</div>
          </div>
        </header>

        {active === "Übersicht" ? (
          <section className="dashboard content-width">
            <div className="welcome-row">
              <div>
                <div className="eyebrow"><span className="pulse" /> DEIN PERSÖNLICHER LERNASSISTENT</div>
                <h1>Lernen. Verstehen.<br /><span>Meistern.</span></h1>
                <p className="hero-copy">
                  Was möchtest du heute erreichen? Study AI hilft dir,
                  schwierige Themen zu verstehen und dich vorzubereiten.
                </p>
              </div>
              <div className="hero-art">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="hero-cap"><GraduationCap size={54} /></div>
                <Sparkles className="sparkle s1" />
                <Sparkles className="sparkle s2" />
              </div>
            </div>

            <div className="quick-prompt">
              <div className="prompt-heading"><Sparkles size={17} /><b>Frag Study AI</b><span>Dein KI-Lerncoach</span></div>
              <textarea id="chat-input" value={prompt}
                onChange={e => setPrompt(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Was möchtest du lernen?" rows={2} />
              <div className="prompt-footer">
                <span><Paperclip size={15} /> Dateien kommen als Nächstes</span>
                <button className="send-btn" onClick={() => sendMessage()} disabled={!prompt.trim() || busy}>
                  <Send size={16} />
                </button>
              </div>
            </div>

            <div className="section-heading">
              <div><h2>Deine Lernwerkzeuge</h2><p>Starte mit deinem nächsten Lernziel.</p></div>
              <span className="view-all">ALLE TOOLS <ChevronRight size={14} /></span>
            </div>

            <div className="tools-grid">
              {tools.map(({ title, desc, icon: Icon, tag }) => (
                <button className="tool-card" key={title} onClick={() => chooseTool(title)}>
                  <div className="tool-top">
                    <div className="tool-icon"><Icon size={21} /></div>
                    <span>{tag}</span>
                  </div>
                  <b>{title}</b>
                  <p>{desc}</p>
                  <div className="tool-arrow"><ChevronRight size={17} /></div>
                </button>
              ))}
            </div>

            <div className="section-heading">
              <div><h2>Beliebte Einstiege</h2><p>Ein Klick genügt.</p></div>
            </div>
            <div className="suggestions">
              {suggestions.map((s, i) => (
                <button key={s} onClick={() => sendMessage(s)}>
                  <span>{["✦", "⌁", "◎"][i]}</span>{s}<ChevronRight size={15} />
                </button>
              ))}
            </div>
            <div className="footer-note">
              <Sparkles size={14} /> Study AI wird laufend erweitert.
            </div>
          </section>

        ) : active === "AI Chat" ? (
          <section className="chat-page content-width">
            <div className="chat-title">
              <div className="tool-icon large"><MessageCircle size={23} /></div>
              <div><h1>AI Chat</h1><p>Dein persönlicher Lerncoach.</p></div>
            </div>

            <div className="chat-messages">
              {messages.length === 0 ? (
                <div className="empty-chat">
                  <div className="empty-orb"><Sparkles size={28} /></div>
                  <h2>Womit kann ich dir helfen?</h2>
                  <p>Ich erkläre Themen und helfe dir beim Lernen.</p>
                </div>
              ) : messages.map((m, i) => (
                <div className={`message ${m.role}`} key={i}>
                  <div className="message-avatar">
                    {m.role === "user" ? "S" : <Sparkles size={16} />}
                  </div>
                  <div className="message-body">
                    <b>{m.role === "user" ? "Du" : "Study AI"}</b>
                    <div className="message-content">
                      {m.role === "assistant" ? renderMessage(m.text) : <p>{m.text}</p>}
                    </div>
                  </div>
                </div>
              ))}
              {busy && <div className="message assistant">
                <div className="message-avatar"><Sparkles size={16} /></div>
                <div className="message-body"><b>Study AI</b><p>Study AI denkt nach ...</p></div>
              </div>}
            </div>

            <div className="chat-composer">
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Schreibe deine Nachricht ..." rows={2} />
              <div className="composer-bottom">
                <span>Enter zum Senden · Shift + Enter für neue Zeile</span>
                <button className="send-btn" onClick={() => sendMessage()} disabled={!prompt.trim() || busy}>
                  <Send size={16} />
                </button>
              </div>
            </div>
          </section>

        ) : active === "Lernzettel" ? (
          <section className="content-width" style={{ padding: "32px 24px" }}>
            <div className="chat-title">
              <div className="tool-icon large"><BookOpen size={23} /></div>
              <div><h1>KI-Lernzettel</h1><p>Erstelle deinen persönlichen Lernzettel.</p></div>
            </div>

            <div className="quick-prompt" style={{ marginTop: 28 }}>
              <div className="prompt-heading"><Sparkles size={17} /><b>Dein Lernzettel</b></div>
              <label htmlFor="notes-topic">Welches Thema möchtest du lernen?</label>
              <textarea id="notes-topic" value={notesTopic}
                onChange={e => setNotesTopic(e.target.value)}
                placeholder="Zum Beispiel: Elektrische Spannung, Photosynthese ..."
                rows={3} />
              <label htmlFor="notes-length">Wie ausführlich?</label>
              <select id="notes-length" value={notesLength}
                onChange={e => setNotesLength(e.target.value)}>
                <option value="Kurz">Kurz</option>
                <option value="Mittel">Mittel</option>
                <option value="Ausführlich">Ausführlich</option>
              </select>
              <div className="prompt-footer">
                <span><BookOpen size={15} /> Automatisch erstellt</span>
                <button className="send-btn" onClick={createNotes}
                  disabled={!notesTopic.trim() || busy}>
                  {busy ? "Erstelle ..." : "Lernzettel erstellen"} <Sparkles size={16} />
                </button>
              </div>
            </div>

            {notesError && <p style={{ color: "#ff7777" }}>{notesError}</p>}
            {busy && <p>Study AI erstellt deinen Lernzettel ...</p>}
            {notesResult && (
              <div className="quick-prompt" style={{ marginTop: 24 }}>
                <div className="prompt-heading"><BookOpen size={18} /><b>Dein Lernzettel</b></div>
                <div className="message-content" style={{ marginTop: 20 }}>
                  {renderMessage(notesResult)}
                </div>
                <div className="prompt-footer">
                  <span>Erstellt mit Study AI</span>
                  <button className="send-btn" onClick={copyNotes}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? "Kopiert!" : "Kopieren"}
                  </button>
                </div>
              </div>
            )}
          </section>

        ) : active === "Karteikarten" ? (
          <section className="content-width" style={{ padding: "32px 24px" }}>
            <div className="chat-title">
              <div className="tool-icon large"><Layers size={23} /></div>
              <div><h1>KI-Karteikarten</h1><p>Lerne mit Fragen und Antworten.</p></div>
            </div>

            <div className="quick-prompt" style={{ marginTop: 28 }}>
              <div className="prompt-heading"><Sparkles size={17} /><b>Karten erstellen</b></div>
              <label htmlFor="card-topic">Thema</label>
              <input id="card-topic" value={cardTopic}
                onChange={e => setCardTopic(e.target.value)}
                placeholder="Zum Beispiel: Elektrische Grundgrößen" />
              <label htmlFor="card-source">Lernzettel oder Unterrichtsstoff (optional)</label>
              <textarea id="card-source" value={cardSource}
                onChange={e => setCardSource(e.target.value)}
                placeholder="Füge hier deinen Lernstoff ein ..." rows={5} />
              <div className="prompt-footer">
                <span>10 Fragen und Antworten</span>
                <button className="send-btn" onClick={createCards}
                  disabled={(!cardTopic.trim() && !cardSource.trim()) || busy}>
                  {busy ? "Erstelle ..." : "Karten erstellen"} <Sparkles size={16} />
                </button>
              </div>
            </div>

            {cardsError && <p style={{ color: "#ff7777" }}>{cardsError}</p>}
            {busy && <p>Study AI erstellt deine Karten ...</p>}

            {flashcards.length > 0 && (
              <div style={{ marginTop: 28 }}>
                <div className="section-heading">
                  <div><h2>Dein Kartensatz</h2><p>{flashcards.length} Karten</p></div>
                  <button className="send-btn" onClick={() => {
                    setCurrentCard(0);
                    setShowAnswer(false);
                  }}>
                    <RefreshCw size={15} /> Neu starten
                  </button>
                </div>

                <p style={{ color: "#aaa" }}>
                  Karte {currentCard + 1} von {flashcards.length}
                </p>
                <div style={{ height: 7, background: "#292d3a", borderRadius: 10 }}>
                  <div style={{
                    height: "100%",
                    width: `${((currentCard + 1) / flashcards.length) * 100}%`,
                    background: "#9b8cff", borderRadius: 10
                  }} />
                </div>

                <button onClick={() => setShowAnswer(!showAnswer)}
                  style={{
                    width: "100%", minHeight: 250, marginTop: 20,
                    padding: 28, borderRadius: 18,
                    border: "1px solid #393d50",
                    background: "linear-gradient(145deg,#202333,#151824)",
                    color: "white", cursor: "pointer",
                    display: "flex", flexDirection: "column",
                    justifyContent: "center", alignItems: "center", gap: 20
                  }}>
                  <span style={{ color: "#a99aff", letterSpacing: 2 }}>
                    {showAnswer ? "ANTWORT" : "FRAGE"}
                  </span>
                  <span style={{ fontSize: 21, fontWeight: 600, lineHeight: 1.5 }}>
                    {showAnswer
                      ? flashcards[currentCard].answer
                      : flashcards[currentCard].question}
                  </span>
                  <span style={{ color: "#aaa", fontSize: 13 }}>
                    <RotateCw size={14} /> Tippe zum Umdrehen
                  </span>
                </button>

                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18 }}>
                  <button className="primary-btn" onClick={previousCard}
                    disabled={currentCard === 0}>
                    <ArrowLeft size={16} /> Zurück
                  </button>
                  <button className="primary-btn" onClick={nextCard}
                    disabled={currentCard === flashcards.length - 1}>
                    Weiter <ArrowRight size={16} />
                  </button>
                </div>

                {currentCard === flashcards.length - 1 && (
                  <div className="quick-prompt" style={{ marginTop: 20 }}>
                    <h3>Geschafft!</h3>
                    <p>Du hast alle Karten durchgesehen.</p>
                  </div>
                )}
              </div>
            )}
          </section>

        ) : (
          <section className="placeholder-page content-width">
            <div className="tool-icon large"><AudioLines size={24} /></div>
            <div className="eyebrow">IN ENTWICKLUNG</div>
            <h1>{active}</h1>
            <p>Dieser Bereich wird als Nächstes entwickelt.</p>
            <button className="primary-btn" onClick={() => setActive("AI Chat")}>
              Zum AI Chat <ChevronRight size={16} />
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
            
