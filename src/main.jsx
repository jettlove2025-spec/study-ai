
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  GraduationCap, LayoutDashboard, MessageCircle, Layers,
  BookOpen, FileText, Brain, AudioLines, Settings, Send,
  Plus, Check, X, Mic, Volume2, Trash2, CalendarDays,
  BarChart3, Sparkles, Menu, RotateCcw
} from "lucide-react";
import "./style.css";

const nav = [
  ["home", "Übersicht", LayoutDashboard],
  ["chat", "AI Chat", MessageCircle],
  ["tutor", "Live Tutor", AudioLines],
  ["notes", "Lernzettel", FileText],
  ["cards", "Karteikarten", Layers],
  ["quiz", "Quiz", Brain],
  ["exam", "Schulaufgaben", BookOpen],
  ["plan", "Lernplan", CalendarDays],
  ["stats", "Statistik", BarChart3],
  ["settings", "Einstellungen", Settings]
];

const saved = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

function App() {
  const [page, setPage] = useState("home");
  const [subject, setSubject] = useState("Allgemein");
  const [subjects, setSubjects] = useState(() =>
    saved("subjects", ["Mathematik", "Deutsch", "Englisch", "Physik"])
  );
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState("");
  const [topic, setTopic] = useState("");
  const [length, setLength] = useState("mittel");
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState([]);
  const [unknown, setUnknown] = useState([]);
  const [round, setRound] = useState(1);
  const [finished, setFinished] = useState(false);
  const [quiz, setQuiz] = useState([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState(null);
  const [quizFinished, setQuizFinished] = useState(false);
  const [tasks, setTasks] = useState(() => saved("tasks", []));
  const [taskInput, setTaskInput] = useState("");
  const [language, setLanguage] = useState("Deutsch");
  const [voiceText, setVoiceText] = useState("");
  const [listening, setListening] = useState(false);
  const [studyMinutes, setStudyMinutes] = useState(() => saved("minutes", 0));

  useEffect(() => {
    localStorage.setItem("subjects", JSON.stringify(subjects));
    localStorage.setItem("tasks", JSON.stringify(tasks));
    localStorage.setItem("minutes", JSON.stringify(studyMinutes));
  }, [subjects, tasks, studyMinutes]);

  async function askAI(message, history = []) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        history: history.map(m => ({ role: m.role, text: m.text }))
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "KI-Fehler");
    return data.reply;
  }

  async function generate(prompt) {
    setLoading(true);
    try {
      return await askAI(prompt);
    } catch (e) {
      alert("Fehler: " + e.message);
      return "";
    } finally {
      setLoading(false);
    }
  }

  async function send(text = input) {
    if (!text.trim() || loading) return;
    const updated = [...messages, { role: "user", text }];
    setMessages(updated);
    setInput("");
    setPage("chat");
    setLoading(true);
    try {
      const reply = await askAI(text, updated.slice(0, -1));
      setMessages([...updated, { role: "assistant", text: reply }]);
      setStudyMinutes(v => v + 1);
    } catch (e) {
      setMessages([...updated, { role: "assistant", text: "Fehler: " + e.message }]);
    }
    setLoading(false);
  }

  async function makeNotes() {
    if (!topic.trim()) return;
    const result = await generate(
      `Erstelle einen Lernzettel für ${subject} zum Thema ${topic}. Länge: ${length}. Nutze Überschriften, Erklärungen, Beispiele und Merksätze. Antworte auf ${language}.`
    );
    setNotes(result);
  }

  async function makeCards() {
    if (!topic.trim()) return;
    const result = await generate(
      `Erstelle 10 Karteikarten zu ${topic} im Fach ${subject}. Antworte ausschließlich als JSON-Array mit Objekten {"question":"Frage","answer":"Antwort"}. Kein Markdown.`
    );
    if (!result) return;
    try {
      const parsed = JSON.parse(result.replace(/```json|```/g, "").trim());
      if (!Array.isArray(parsed) || !parsed.length) throw Error();
      setCards(parsed.filter(c => c.question && c.answer));
      setIndex(0);
      setFlipped(false);
      setKnown([]);
      setUnknown([]);
      setRound(1);
      setFinished(false);
    } catch {
      alert("Die KI hat keine gültigen Karteikarten erstellt. Bitte versuche es erneut.");
    }
  }

  function markCard(correct) {
    const id = index;
    const nextKnown = correct ? [...known, id] : known;
    const nextUnknown = correct ? unknown : [...unknown, id];
    setKnown(nextKnown);
    setUnknown(nextUnknown);
    setFlipped(false);

    if (id + 1 < cards.length) {
      setIndex(id + 1);
    } else if (round === 1 && nextUnknown.length) {
      setCards(old => old);
      setIndex(nextUnknown[0]);
      setUnknown([]);
      setRound(2);
      setCards(old => old);
      setRetryQueue(nextUnknown);
    } else {
      setUnknown(nextUnknown);
      setFinished(true);
    }
  }

  const [retryQueue, setRetryQueue] = useState([]);

  function nextCard() {
    const next = retryQueue.filter(id => id > index);
    if (next.length) {
      setIndex(next[0]);
    } else if (retryQueue.length && index !== retryQueue[0]) {
      setIndex(retryQueue[0]);
    } else {
      setFinished(true);
    }
  }

  async function makeQuiz() {
    const result = await generate(
      `Erstelle 10 Multiple-Choice-Fragen zum Thema ${topic || subject}. Antworte ausschließlich als JSON-Array. Format: [{"question":"Frage","options":["A","B","C","D"],"correct":0,"explanation":"Erklärung"}]. correct ist der Index der richtigen Antwort.`
    );
    if (!result) return;
    try {
      const data = JSON.parse(result.replace(/```json|```/g, "").trim());
      setQuiz(data);
      setQuizIndex(0);
      setQuizScore(0);
      setQuizAnswer(null);
      setQuizFinished(false);
    } catch {
      alert("Quiz konnte nicht gelesen werden. Bitte erneut versuchen.");
    }
  }

  function answerQuiz(i) {
    if (quizAnswer !== null) return;
    setQuizAnswer(i);
    if (i === quiz[quizIndex].correct) setQuizScore(v => v + 1);
  }

  function nextQuestion() {
    if (quizIndex + 1 < quiz.length) {
      setQuizIndex(v => v + 1);
      setQuizAnswer(null);
    } else {
      setQuizFinished(true);
    }
  }

  async function makeExam() {
    const result = await generate(
      `Erstelle eine realistische Schulaufgabe im Fach ${subject} zum Thema ${topic || "wichtige Grundlagen"}. Mit Aufgaben, Punkten, Bearbeitungszeit und anschließendem Lösungsteil.`
    );
    if (result) {
      setNotes(result);
      setPage("exam");
    }
  }

  function startVoice() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      alert("Spracherkennung wird von diesem Browser nicht unterstützt. Nutze bitte Chrome oder den Textmodus.");
      return;
    }
    const recognition = new Speech();
    recognition.lang = language === "Deutsch" ? "de-DE" : "en-US";
    recognition.onresult = e => {
      const text = e.results[0][0].transcript;
      setVoiceText(text);
      send(text);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) {
      alert("Sprachausgabe wird nicht unterstützt.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "Deutsch" ? "de-DE" : "en-US";
    window.speechSynthesis.speak(utterance);
  }

  function addTask() {
    if (!taskInput.trim()) return;
    setTasks([...tasks, { text: taskInput, done: false }]);
    setTaskInput("");
  }

  const button = (text, fn, Icon) => (
    <button onClick={fn} disabled={loading}>
      {Icon && <Icon size={17} />} {text}
    </button>
  );

  const field = (value, setter, placeholder) => (
    <input value={value} onChange={e => setter(e.target.value)}
      placeholder={placeholder} />
  );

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
        <small>Dein persönlicher KI-Lernassistent</small>
      </aside>

      <main className="main-content">
        <header>
          <h2>{nav.find(n => n[0] === page)?.[1] || "Study AI"}</h2>
          <span>✨ Study AI 2.0</span>
        </header>

        {page === "home" && <section>
          <h1>Willkommen bei Study AI 👋</h1>
          <p>Was möchtest du heute lernen?</p>
          <div className="tool-grid">
            {nav.slice(1, 8).map(([id, name, Icon]) => (
              <button key={id} onClick={() => setPage(id)}>
                <Icon /> {name}
              </button>
            ))}
          </div>
          <h2>Dein Lernfortschritt</h2>
          <div className="stats">
            <div><strong>{cards.length}</strong><small>Karteikarten</small></div>
            <div><strong>{tasks.filter(t => t.done).length}</strong><small>Erledigte Ziele</small></div>
            <div><strong>{studyMinutes}</strong><small>Lernminuten</small></div>
          </div>
        </section>}

        {page === "chat" && <section>
          <h1><MessageCircle /> AI Chat</h1>
          <div className="messages">
            {messages.map((m, i) => <article key={i} className={"message " + m.role}>
              <b>{m.role === "user" ? "Du" : "Study AI"}</b>
              <p>{m.text}</p>
              {m.role === "assistant" && button("Vorlesen", () => speak(m.text), Volume2)}
            </article>)}
            {loading && <p>Study AI denkt nach ...</p>}
          </div>
          <div className="chat-input">
            {field(input, setInput, "Stelle deine Lernfrage...")}
            {button("Senden", () => send(), Send)}
          </div>
        </section>}

        {page === "tutor" && <section>
          <h1><AudioLines /> Dein persönlicher Live Tutor</h1>
          <p>Sprich mit Study AI oder schreibe deine Frage.</p>
          <div className="tutor-panel">
            <div className="tutor-icon"><Brain size={48} /></div>
            <h2>{listening ? "Ich höre dir zu ..." : "Bereit für deine Nachhilfestunde?"}</h2>
            <p>Stelle Fragen und lass dir Themen Schritt für Schritt erklären.</p>
            {button(listening ? "Mikrofon wird verwendet" : "Mit Tutor sprechen", startVoice, Mic)}
            {field(input, setInput, "Oder schreibe deine Frage ...")}
            {button("Frage senden", () => send(), Send)}
          </div>
          {messages.slice(-4).map((m, i) => <article className="message" key={i}>
            <b>{m.role === "user" ? "Du" : "Tutor"}</b>
            <p>{m.text}</p>
            {m.role === "assistant" && button("Antwort vorlesen", () => speak(m.text), Volume2)}
          </article>)}
        </section>}

        {page === "notes" && <section>
          <h1><FileText /> Lernzettel erstellen</h1>
          {field(topic, setTopic, "Thema eingeben ...")}
          <select value={subject} onChange={e => setSubject(e.target.value)}>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select>
          <select value={length} onChange={e => setLength(e.target.value)}>
            <option value="kurz">Kurz</option>
            <option value="mittel">Mittel</option>
            <option value="ausführlich">Ausführlich</option>
          </select>
          {button("Lernzettel erstellen", makeNotes, Sparkles)}
          {notes && <article className="output">
            <pre>{notes}</pre>
            {button("Lernzettel kopieren", () => navigator.clipboard.writeText(notes))}
          </article>}
        </section>}

        {page === "cards" && <section>
          <h1><Layers /> Karteikarten</h1>
          {field(topic, setTopic, "Thema eingeben ...")}
          {button("10 Karteikarten erstellen", makeCards, Sparkles)}
          {cards.length > 0 && !finished && <div className="study-area">
            <p>Karte {index + 1} von {cards.length} · Runde {round}</p>
            <div className="progress"><div style={{width: `${((index + 1) / cards.length) * 100}%`}} /></div>
            <div className="flashcard" onClick={() => setFlipped(!flipped)}>
              <small>{flipped ? "ANTWORT" : "FRAGE · ANTIPPEN"}</small>
              <h2>{flipped ? cards[index]?.answer : cards[index]?.question}</h2>
            </div>
            {flipped && <div className="answer-buttons">
              {button("Nicht gewusst", () => markCard(false), X)}
              {button("Gewusst", () => markCard(true), Check)}
            </div>}
          </div>}
          {finished && <article className="output">
            <h2>Einheit abgeschlossen!</h2>
            <h1>{Math.round(known.length / Math.max(cards.length, 1) * 100)}%</h1>
            <p>{known.length} von {cards.length} Karten gewusst.</p>
            <p>Noch unsicher: {unknown.length}</p>
            {button("Alle Karten erneut lernen", () => {
              setIndex(0); setKnown([]); setUnknown([]);
              setRound(1); setFinished(false);
            }, RotateCcw)}
          </article>}
        </section>}

        {page === "quiz" && <section>
          <h1><Brain /> Quiz & Training</h1>
          {field(topic, setTopic, "Thema für dein Quiz ...")}
          {button("Quiz mit 10 Fragen erstellen", makeQuiz, Sparkles)}
          {quiz.length > 0 && !quizFinished && <article className="output">
            <p>Frage {quizIndex + 1} von {quiz.length}</p>
            <h2>{quiz[quizIndex].question}</h2>
            {quiz[quizIndex].options.map((option, i) => (
              <button key={i} disabled={quizAnswer !== null}
                className={quizAnswer === i ? "active" : ""}
                onClick={() => answerQuiz(i)}>{option}</button>
            ))}
            {quizAnswer !== null && <>
              <p>{quizAnswer === quiz[quizIndex].correct ? "Richtig! ✓" : "Leider falsch."}</p>
              <p>{quiz[quizIndex].explanation}</p>
              {button("Nächste Frage", nextQuestion, Plus)}
            </>}
          </article>}
          {quizFinished && <h2>Ergebnis: {quizScore} von {quiz.length} richtig!</h2>}
        </section>}

        {page === "exam" && <section>
          <h1><BookOpen /> Schulaufgaben</h1>
          {field(topic, setTopic, "Thema für die Schulaufgabe ...")}
          <select value={subject} onChange={e => setSubject(e.target.value)}>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select>
          {button("Probeklausur erstellen", makeExam, Sparkles)}
          {notes && <article className="output"><pre>{notes}</pre></article>}
        </section>}

        {page === "plan" && <section>
          <h1><CalendarDays /> Dein Lernplan</h1>
          <p>Lege deine Lernziele fest und hake sie ab.</p>
          <div className="chat-input">
            {field(taskInput, setTaskInput, "Neues Lernziel ...")}
            {button("Hinzufügen", addTask, Plus)}
          </div>
          {tasks.map((t, i) => <article className="task" key={i}>
            <label>
              <input type="checkbox" checked={t.done}
                onChange={() => setTasks(tasks.map((x, j) =>
                  j === i ? {...x, done: !x.done} : x
                ))} />
              <span>{t.text}</span>
            </label>
            <button onClick={() => setTasks(tasks.filter((_, j) => j !== i))}>
              <Trash2 size={16}/>
            </button>
          </article>)}
          <p>{tasks.filter(t => t.done).length} von {tasks.length} Zielen erledigt</p>
        </section>}

        {page === "stats" && <section>
          <h1><BarChart3 /> Deine Statistik</h1>
          <div className="stats">
            <div><strong>{studyMinutes}</strong><small>Lernminuten</small></div>
            <div><strong>{cards.length}</strong><small>Karteikarten erstellt</small></div>
            <div><strong>{tasks.filter(t => t.done).length}</strong><small>Ziele geschafft</small></div>
          </div>
          <h2>Aufgabenfortschritt</h2>
          <p>{tasks.length ? Math.round(tasks.filter(t => t.done).length / tasks.length * 100) : 0}% deiner Lernziele erledigt</p>
        </section>}

        {page === "settings" && <section>
          <h1><Settings /> Einstellungen</h1>
          <h3>Sprache</h3>
          <select value={language} onChange={e => setLanguage(e.target.value)}>
            <option>Deutsch</option>
            <option>English</option>
          </select>
          <h3>Fächer verwalten</h3>
          {field(topic, setTopic, "Neues Fach ...")}
          {button("Fach hinzufügen", () => {
            if (topic.trim() && !subjects.includes(topic.trim())) {
              setSubjects([...subjects, topic.trim()]);
              setTopic("");
            }
          }, Plus)}
          {subjects.map(s => <article className="task" key={s}>
            {s}
            <button onClick={() => setSubjects(subjects.filter(x => x !== s))}>
              <Trash2 size={16}/>
            </button>
          </article>)}
        </section>}

        {loading && <p className="loading">Study AI arbeitet ...</p>}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
                     
