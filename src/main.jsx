
import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

function App() {
  const [page, setPage] = useState("Start");
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hey! Ich bin Study AI. Was möchtest du heute lernen?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState("");
  const [result, setResult] = useState("");
  const [files, setFiles] = useState([]);
  const [cards, setCards] = useState([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const fileRef = useRef(null);

  async function askAI(message) {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });

    if (!response.ok) throw new Error("KI-Anfrage fehlgeschlagen.");

    const data = await response.json();
    return data.reply || data.response || data.text || "Keine Antwort erhalten.";
  }

  function fileContext() {
    return files.map(f =>
      f.content
        ? `Datei ${f.name}:\n${f.content}`
        : `[Bilddatei ${f.name} wurde hochgeladen. Das aktuelle KI-Modell kann den Bildinhalt noch nicht lesen.]`
    ).join("\n\n");
  }

  async function send() {
    if (!input.trim() || loading) return;

    const question = input.trim();
    const context = fileContext();
    const fullQuestion = context
      ? `Material:\n${context}\n\nFrage: ${question}`
      : question;

    setMessages(old => [...old, { role: "user", content: question }]);
    setInput("");
    setLoading(true);

    try {
      const answer = await askAI(fullQuestion);
      setMessages(old => [...old, { role: "assistant", content: answer }]);
    } catch (e) {
      setMessages(old => [...old, {
        role: "assistant",
        content: "Fehler: " + e.message
      }]);
    }

    setLoading(false);
  }

  async function generate(type) {
    if (!topic.trim() || loading) return;

    setLoading(true);
    setResult("");

    const prompts = {
      "Lernzettel": `Erstelle einen ausführlichen, übersichtlichen Lernzettel zum Thema: ${topic}. Erkläre alle wichtigen Begriffe und Zusammenhänge verständlich mit Beispielen.`,
      "Quiz": `Erstelle ein Quiz mit 10 Fragen zum Thema ${topic}. Gib die Lösungen erst am Ende aus.`,
      "Schulaufgaben": `Erstelle eine realistische Schulaufgabe zum Thema ${topic}, mit verschiedenen Schwierigkeitsstufen und einer Musterlösung am Ende.`,
      "Erklärung": `Erkläre mir ${topic} Schritt für Schritt, anschaulich und leicht verständlich.`
    };

    try {
      const context = fileContext();
      const answer = await askAI(
        (context ? `Material:\n${context}\n\n` : "") + prompts[type]
      );
      setResult(answer);
    } catch (e) {
      setResult("Fehler: " + e.message);
    }

    setLoading(false);
  }

  async function makeCards() {
    if (!topic.trim() || loading) return;

    setLoading(true);

    try {
      const answer = await askAI(
        `Erstelle 10 Karteikarten zum Thema ${topic}. Antworte ausschließlich als JSON-Array mit Objekten im Format {"question":"Frage","answer":"Antwort"}.`
      );

      const match = answer.match(/\[[\s\S]*\]/);
      if (!match) throw new Error("Karteikarten konnten nicht gelesen werden.");

      setCards(JSON.parse(match[0]));
      setCardIndex(0);
      setShowAnswer(false);
    } catch (e) {
      setResult("Fehler: " + e.message);
    }

    setLoading(false);
  }

  function addFiles(event) {
    const selected = Array.from(event.target.files || []);

    selected.forEach(file => {
      // Upload-Limit: 20 MB pro Datei
      if (file.size > 20 * 1024 * 1024) {
        alert(file.name + " ist größer als 20 MB.");
        return;
      }

      const isText = /\.(txt|md|csv)$/i.test(file.name);
      const isImage = /\.(jpg|jpeg)$/i.test(file.name) || file.type === "image/jpeg";

      if (!isText && !isImage) {
        alert("Nur TXT, MD, CSV und JPG/JPEG werden unterstützt.");
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        setFiles(old => [
          ...old,
          {
            id: Date.now() + Math.random(),
            name: file.name,
            content: isText ? String(reader.result).slice(0, 30000) : "",
            image: isImage ? reader.result : null
          }
        ]);
      };

      if (isText) {
        reader.readAsText(file);
      } else {
        reader.readAsDataURL(file);
      }
    });

    event.target.value = "";
  }

  function removeFile(id) {
    setFiles(old => old.filter(f => f.id !== id));
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) {
      alert("Sprachausgabe wird nicht unterstützt.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "de-DE";
    window.speechSynthesis.speak(utterance);
  }

  function renderText(text) {
    return text.split("\n").map((line, i) => {
      if (line.startsWith("### ")) return <h3 key={i}>{line.slice(4)}</h3>;
      if (line.startsWith("## ")) return <h2 key={i}>{line.slice(3)}</h2>;
      if (line.startsWith("# ")) return <h1 key={i}>{line.slice(2)}</h1>;
      if (line.startsWith("- ") || line.startsWith("* "))
        return <p key={i}>• {line.slice(2)}</p>;

      return <p key={i}>{line.replace(/\*\*/g, "")}</p>;
    });
  }

  const pages = [
    "Start",
    "AI Chat",
    "Lernzettel",
    "Quiz",
    "Schulaufgaben",
    "Karteikarten",
    "Live Tutor"
  ];

  return (
    <div className="app">
      <header>
        <div className="brand">✦ Study AI</div>
        <span className="status">● Dein KI-Lernassistent</span>
      </header>

      <nav>
        {pages.map(p => (
          <button
            key={p}
            className={page === p ? "active" : ""}
            onClick={() => setPage(p)}
          >
            {p}
          </button>
        ))}
      </nav>

      <main>
        {page === "Start" && (
          <section>
            <p className="eyebrow">DEIN PERSÖNLICHER LERNASSISTENT</p>
            <h1>Lernen. Verstehen. <span>Durchstarten.</span></h1>
            <p>Alles, was du für deinen Schulerfolg brauchst – an einem Ort.</p>

            <div className="tiles">
              {pages.slice(1).map(p => (
                <button className="tile" key={p} onClick={() => setPage(p)}>
                  ✦<br /><br />{p}
                </button>
              ))}
            </div>
          </section>
        )}

        {page === "AI Chat" && (
          <section>
            <h1>AI Chat</h1>
            <p>Stelle Fragen und lade dein Lernmaterial hoch.</p>

            <div className="upload">
              <div className="upload-title">📎 Lernmaterial hochladen</div>

              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.csv,.jpg,.jpeg,image/jpeg"
                multiple
                onChange={addFiles}
              />

              <small>
                Unterstützt: TXT, MD, CSV, JPG und JPEG · Max. 20 MB pro Datei
              </small>

              {files.map(f => (
                <div className="file-item" key={f.id}>
                  <span>{f.image ? "🖼️ " : "📄 "}{f.name}</span>
                  <button onClick={() => removeFile(f.id)}>Entfernen</button>
                </div>
              ))}

              {files.filter(f => f.image).map(f => (
                <img
                  className="uploaded-image"
                  key={f.id}
                  src={f.image}
                  alt={f.name}
                />
              ))}
            </div>

            <div className="chat">
              {messages.map((m, i) => (
                <article className={m.role === "user" ? "user" : "assistant"} key={i}>
                  <b>{m.role === "user" ? "Du" : "Study AI"}</b>

                  <div className="formatted">
                    {renderText(m.content)}
                  </div>

                  {m.role === "assistant" && (
                    <button className="small-button" onClick={() => speak(m.content)}>
                      🔊 Vorlesen
                    </button>
                  )}
                </article>
              ))}

              {loading && (
                <article className="assistant">
                  Study AI denkt nach ...
                </article>
              )}
            </div>

            <div className="composer">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && send()}
                placeholder="Stelle deine Lernfrage ..."
              />

              <button onClick={send} disabled={loading}>
                Senden ➤
              </button>
            </div>
          </section>
        )}

        {["Lernzettel", "Quiz", "Schulaufgaben", "Live Tutor"].includes(page) && (
          <section>
            <h1>{page}</h1>

            <p>
              {page === "Live Tutor"
                ? "Lass dir ein Thema Schritt für Schritt erklären."
                : "Erstelle mit Study AI dein persönliches Lernmaterial."}
            </p>

            <label>Was möchtest du lernen?</label>

            <input
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="z. B. Elektrische Spannung"
            />

            <button
              onClick={() => generate(page === "Live Tutor" ? "Erklärung" : page)}
              disabled={loading}
            >
              {loading ? "Wird erstellt ..." : "✦ Jetzt erstellen"}
            </button>

            {result && (
              <div className="result">
                <div className="formatted">{renderText(result)}</div>
                <button onClick={() => speak(result)}>🔊 Vorlesen</button>
              </div>
            )}
          </section>
        )}

        {page === "Karteikarten" && (
          <section>
            <h1>Karteikarten</h1>
            <p>Erstelle automatisch Karteikarten mit KI.</p>

            <input
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="Thema eingeben ..."
            />

            <button onClick={makeCards} disabled={loading}>
              {loading ? "Erstelle ..." : "Karteikarten erstellen"}
            </button>

            {cards.length > 0 && (
              <div className="flash">
                <small>{cardIndex + 1} / {cards.length}</small>

                <h2>
                  {showAnswer
                    ? cards[cardIndex].answer
                    : cards[cardIndex].question}
                </h2>

                <button onClick={() => setShowAnswer(!showAnswer)}>
                  {showAnswer ? "Frage anzeigen" : "Antwort anzeigen"}
                </button>

                <div className="row">
                  <button onClick={() => {
                    setCardIndex((cardIndex - 1 + cards.length) % cards.length);
                    setShowAnswer(false);
                  }}>
                    ← Zurück
                  </button>

                  <button onClick={() => {
                    setCardIndex((cardIndex + 1) % cards.length);
                    setShowAnswer(false);
                  }}>
                    Weiter →
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <footer>Study AI · Lernen mit künstlicher Intelligenz</footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
            
