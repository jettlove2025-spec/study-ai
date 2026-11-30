
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  GraduationCap, LayoutDashboard, MessageCircle, Layers,
  BookOpen, FileText, Brain, Send, Plus, ChevronRight,
  ChevronLeft, RotateCcw, Check, X, Copy, Sparkles
} from "lucide-react";
import "./style.css";

function App() {
  const [page, setPage] = useState("home");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [length, setLength] = useState("mittel");

  const [cards, setCards] = useState([]);
  const [queue, setQueue] = useState([]);
  const [position, setPosition] = useState(0);
  const [answer, setAnswer] = useState(false);
  const [known, setKnown] = useState([]);
  const [unknown, setUnknown] = useState([]);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(1);

  async function askAI(message, history = []) {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "KI-Fehler");
    return data.reply;
  }

  async function sendMessage(text = input) {
    if (!text.trim() || loading) return;
    const updated = [...messages, { role: "user", text }];
    setMessages(updated);
    setInput("");
    setPage("chat");
    setLoading(true);
    try {
      const reply = await askAI(text, updated.slice(0, -1));
      setMessages([...updated, { role: "assistant", text: reply }]);
    } catch (e) {
      setMessages([...updated, { role: "assistant", text: "Fehler: " + e.message }]);
    }
    setLoading(false);
  }

  async function createNotes() {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const result = await askAI(
        `Erstelle einen übersichtlichen Lernzettel zum Thema "${topic}". Länge: ${length}. Mit Überschriften, Erklärungen und wichtigen Merksätzen.`
      );
      setNotes(result);
    } catch (e) {
      setNotes("Fehler: " + e.message);
    }
    setLoading(false);
  }

  async function createCards() {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const result = await askAI(
        `Erstelle 10 Karteikarten zum Thema "${topic}". Antworte ausschließlich als JSON-Array mit Objekten im Format {"question":"Frage","answer":"Antwort"}. Kein Markdown.`
      );
      const clean = result.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const valid = parsed.filter(c => c.question && c.answer);
      if (!valid.length) throw new Error("Keine Karten gefunden.");
      setCards(valid);
      setQueue(valid.map((_, i) => i));
      setPosition(0);
      setKnown([]);
      setUnknown([]);
      setAnswer(false);
      setFinished(false);
      setRound(1);
    } catch (e) {
      alert("Karten konnten nicht erstellt werden: " + e.message);
    }
    setLoading(false);
  }
  
  function markCard(correct) {
    const id = queue[position];
    const nextKnown = correct ? [...known, id] : known;
    const nextUnknown = correct ? unknown : [...unknown, id];
    setKnown(nextKnown);
    setUnknown(nextUnknown);
    setAnswer(false);

    if (position + 1 < queue.length) {
      setPosition(position + 1);
    } else if (round === 1 && nextUnknown.length > 0) {
      setQueue(nextUnknown);
      setPosition(0);
      setUnknown([]);
      setRound(2);
    } else {
      setUnknown(nextUnknown);
      setFinished(true);
    }
  }

  function restartDifficult() {
    if (!unknown.length) return;
    setQueue(unknown);
    setPosition(0);
    setKnown([]);
    setUnknown([]);
    setAnswer(false);
    setFinished(false);
    setRound(2);
  }

  const current = cards[queue[position]];
  const progress = queue.length
    ? Math.round((position / queue.length) * 100)
    : 0;

  const nav = [
    ["home", "Übersicht", LayoutDashboard],
    ["chat", "AI Chat", MessageCircle],
    ["notes", "Lernzettel", FileText],
    ["cards", "Karteikarten", Layers]
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h2><GraduationCap /> Study AI</h2>
        <nav>
          {nav.map(([id, name, Icon]) => (
            <button key={id} onClick={() => setPage(id)}
              className={page === id ? "active" : ""}>
              <Icon size={18} /> {name}
            </button>
          ))}
        </nav>
        <p>Dein KI-Lernassistent</p>
      </aside>

      <main className="main-content">
        <header>
          <h2>
            {nav.find(n => n[0] === page)?.[1] || "Study AI"}
          </h2>
          <span>✨ Study AI</span>
        </header>

        {page === "home" && (
          <section>
            <h1>Willkommen bei Study AI 👋</h1>
            <p>Was möchtest du heute lernen?</p>
            <div className="tool-grid">
              <button onClick={() => setPage("chat")}>
                <MessageCircle /> KI Chat
                <small>Fragen stellen und lernen</small>
              </button>
              <button onClick={() => setPage("notes")}>
                <FileText /> Lernzettel
                <small>Zusammenfassungen erstellen</small>
              </button>
              <button onClick={() => setPage("cards")}>
                <Layers /> Karteikarten
                <small>Wissen aktiv trainieren</small>
              </button>
            </div>
          </section>
        )}

        {page === "chat" && (
          <section className="chat-section">
            <div className="messages">
              {messages.map((m, i) => (
                <div key={i} className={"message " + m.role}>
                  <b>{m.role === "user" ? "Du" : "Study AI"}</b>
                  <p>{m.text}</p>
                </div>
              ))}
              {loading && <p>Study AI denkt nach ...</p>}
            </div>
            <div className="chat-input">
              <input value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && sendMessage()}
                placeholder="Stelle deine Lernfrage..." />
              <button onClick={() => sendMessage()}><Send /></button>
            </div>
          </section>
        )}

        {page === "notes" && (
          <section>
            <h1><BookOpen /> Lernzettel erstellen</h1>
            <input value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="Thema, z. B. Elektrizitätslehre" />
            <select value={length} onChange={e => setLength(e.target.value)}>
              <option value="kurz">Kurz</option>
              <option value="mittel">Mittel</option>
              <option value="ausführlich">Ausführlich</option>
            </select>
            <button onClick={createNotes} disabled={loading}>
              <Sparkles /> {loading ? "Erstelle..." : "Lernzettel erstellen"}
            </button>
            {notes && <article>
              <pre>{notes}</pre>
              <button onClick={() => navigator.clipboard.writeText(notes)}>
                <Copy /> Kopieren
              </button>
            </article>}
          </section>
        )}

        {page === "cards" && (
          <section>
            <h1><Layers /> Karteikarten</h1>
            <input value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="Thema eingeben..." />
            <button onClick={createCards} disabled={loading}>
              <Plus /> {loading ? "Erstelle..." : "Karten erstellen"}
            </button>

            {cards.length > 0 && !finished && current && (
              <div className="study-area">
                <p>Runde {round} · Karte {position + 1} von {queue.length}</p>
                <div className="progress">
                  <div style={{ width: progress + "%" }} />
                </div>
                <div className="flashcard" onClick={() => setAnswer(!answer)}>
                  <small>{answer ? "ANTWORT" : "FRAGE · ANTIPPEN"}</small>
                  <h2>{answer ? current.answer : current.question}</h2>
                  <p>{answer ? "Antippen zum Zurückdrehen" : "Tippe, um die Antwort zu sehen"}</p>
                </div>

                {answer && (
                  <div className="answer-buttons">
                    <button className="wrong" onClick={() => markCard(false)}>
                      <X /> Nicht gewusst
                    </button>
                    <button className="right" onClick={() => markCard(true)}>
                      <Check /> Gewusst
                    </button>
                  </div>
                )}
              </div>
            )}

            {finished && (
              <div className="results">
                <h2>🎉 Lerneinheit abgeschlossen!</h2>
                <h1>{Math.round((known.length / cards.length) * 100)}%</h1>
                <p>{known.length} Karten gewusst von {cards.length}</p>
                <p>Noch unsicher: {unknown.length}</p>
                {unknown.length > 0 && (
                  <button onClick={restartDifficult}>
                    <RotateCcw /> Schwierige Karten erneut üben
                  </button>
                )}
                <button onClick={() => {
                  setFinished(false);
                  setPosition(0);
                  setQueue(cards.map((_, i) => i));
                  setKnown([]);
                  setUnknown([]);
                  setRound(1);
                }}>
                  Alle Karten erneut lernen
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
              
