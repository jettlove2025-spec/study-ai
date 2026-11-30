
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  GraduationCap, LayoutDashboard, MessageCircle, Layers, BookOpen,
  FileText, Brain, AudioLines, Settings, Menu, Plus, Send, Sparkles,
  Paperclip, Mic, ChevronRight, PanelLeftClose, Zap, Globe2
} from "lucide-react";
import "./style.css";

// Markdown-Formatierung für KI-Antworten
function renderInline(text) {
  return text.split(/(\*\*.*?\*\*|`.*?`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }

    return part;
  });
}

function renderMessage(text) {
  return text.split("\n").map((line, index) => {
    const trimmed = line.trim();

    if (!trimmed) {
      return <div key={index} className="md-space" />;
    }

    if (trimmed.startsWith("### ")) {
      return <h4 key={index}>{renderInline(trimmed.slice(4))}</h4>;
    }

    if (trimmed.startsWith("## ")) {
      return <h3 key={index}>{renderInline(trimmed.slice(3))}</h3>;
    }

    if (trimmed.startsWith("# ")) {
      return <h2 key={index}>{renderInline(trimmed.slice(2))}</h2>;
    }

    if (/^[-*]\s/.test(trimmed)) {
      return (
        <p key={index} className="md-list-item">
          <span>•</span> {renderInline(trimmed.slice(2))}
        </p>
      );
    }

    if (/^\d+[.)]\s/.test(trimmed)) {
      return (
        <p key={index} className="md-list-item">
          {renderInline(trimmed)}
        </p>
      );
    }

    return <p key={index}>{renderInline(trimmed)}</p>;
  });
}

const tools = [
  {
    title: "Lernzettel",
    desc: "Themen verständlich zusammenfassen",
    icon: BookOpen,
    tag: "Beliebt"
  },
  {
    title: "Karteikarten",
    desc: "Wissen aktiv wiederholen",
    icon: Layers,
    tag: "Lernen"
  },
  {
    title: "Übungsschulaufgaben",
    desc: "Prüfungen realistisch trainieren",
    icon: FileText,
    tag: "Prüfen"
  },
  {
    title: "Quiz",
    desc: "Teste, was du schon kannst",
    icon: Brain,
    tag: "Training"
  }
];

function App() {
  const [active, setActive] = useState("Übersicht");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const suggestions = [
    "Erkläre mir die Photosynthese einfach",
    "Erstelle einen Lernzettel über Elektrizität",
    "Teste mich zu quadratischen Funktionen"
  ];

  async function sendMessage(text = prompt) {
    const clean = text.trim();
    if (!clean || busy) return;

    const next = [...messages, { role: "user", text: clean }];

    setMessages(next);
    setPrompt("");
    setActive("AI Chat");
    setBusy(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: clean,
          history: next.slice(-10)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Die Anfrage ist fehlgeschlagen.");
      }

      setMessages([
        ...next,
        { role: "assistant", text: data.reply }
      ]);

    } catch (error) {
      setMessages([
        ...next,
        {
          role: "assistant",
          text: `Ich konnte gerade keine Verbindung zur KI herstellen. ${error.message}`
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function chooseTool(title) {
    const prompts = {
      "Lernzettel": "Erstelle mir einen übersichtlichen Lernzettel zu: ",
      "Karteikarten": "Erstelle 10 Frage-Antwort-Karteikarten zu: ",
      "Übungsschulaufgaben": "Erstelle eine realistische Übungsschulaufgabe mit Lösungen zum Thema: ",
      "Quiz": "Erstelle ein Quiz mit 10 Fragen zum Thema: "
    };

    setActive("AI Chat");
    setPrompt(prompts[title] || "");
    setTimeout(() => {
      document.getElementById("chat-input")?.focus();
    }, 0);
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

  return (
    <div className="app-shell">

      <aside className={`sidebar ${mobileMenu ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={22} />
          </div>

          <span>Study <b>AI</b></span>

          <button
            className="mobile-close icon-btn"
            onClick={() => setMobileMenu(false)}
            aria-label="Menü schließen"
          >
            ×
          </button>
        </div>

        <button
          className="new-chat"
          onClick={() => {
            setMessages([]);
            setActive("AI Chat");
            setMobileMenu(false);
          }}
        >
          <Plus size={17} /> Neuer Chat
        </button>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {nav.map(({ label, icon: Icon, soon }) => (
            <button
              key={label}
              className={`nav-item ${active === label ? "selected" : ""}`}
              onClick={() => {
                setActive(label);
                setMobileMenu(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {soon && <span className="soon">Bald</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon">
              <Sparkles size={16} />
            </div>
            <b>Dein Lernbereich</b>
            <p>Deine persönlichen Lernwerkzeuge an einem Ort.</p>
          </div>

          <button className="nav-item">
            <Settings size={18} />
            <span>Einstellungen</span>
          </button>

          <div className="profile">
            <div className="avatar">S</div>
            <div>
              <b>Mein Study AI</b>
              <small>Lokale Vorschau</small>
            </div>
            <Globe2 size={16} className="profile-globe" />
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <div
          className="scrim"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <main className="main">

        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            onClick={() => setMobileMenu(true)}
            aria-label="Menü öffnen"
          >
            <Menu size={21} />
          </button>

          <div className="breadcrumb">
            Workspace <ChevronRight size={14} /> <b>{active}</b>
          </div>

          <div className="top-actions">
            <span className="language">
              <Globe2 size={15} /> DE
            </span>
            <div className="top-avatar">S</div>
          </div>
        </header>

        {active === "Übersicht" ? (

          <section className="dashboard content-width">

            <div className="welcome-row">
              <div>
                <div className="eyebrow">
                  <span className="pulse" />
                  DEIN PERSÖNLICHER LERNASSISTENT
                </div>

                <h1>
                  Lernen. Verstehen.
                  <br />
                  <span>Meistern.</span>
                </h1>

                <p className="hero-copy">
                  Was möchtest du heute erreichen? Study AI hilft dir,
                  schwierige Themen zu verstehen und dich gezielt vorzubereiten.
                </p>
              </div>

              <div className="hero-art">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="hero-cap">
                  <GraduationCap size={54} />
                </div>
                <Sparkles className="sparkle s1" />
                <Sparkles className="sparkle s2" />
              </div>
            </div>

            <div className="quick-prompt">
              <div className="prompt-heading">
                <Sparkles size={17} />
                <b>Frag Study AI</b>
                <span>Dein KI-Lerncoach</span>
              </div>

              <textarea
                id="chat-input"
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Stelle eine Frage oder beschreibe, was du lernen möchtest ..."
                rows={2}
              />

              <div className="prompt-footer">
                <span>
                  <Paperclip size={15} /> Dateien & Bilder kommen als Nächstes
                </span>

                <button
                  className="send-btn"
                  onClick={() => sendMessage()}
                  disabled={!prompt.trim() || busy}
                >
                  <Send size={16} />
                </button>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Deine Lernwerkzeuge</h2>
                <p>Starte direkt mit deinem nächsten Lernziel.</p>
              </div>
              <span className="view-all">
                ALLE TOOLS <ChevronRight size={14} />
              </span>
            </div>

            <div className="tools-grid">
              {tools.map(({ title, desc, icon: Icon, tag }) => (
                <button
                  className="tool-card"
                  key={title}
                  onClick={() => chooseTool(title)}
                >
                  <div className="tool-top">
                    <div className="tool-icon">
                      <Icon size={21} />
                    </div>
                    <span>{tag}</span>
                  </div>

                  <b>{title}</b>
                  <p>{desc}</p>

                  <div className="tool-arrow">
                    <ChevronRight size={17} />
                  </div>
                </button>
              ))}
            </div>

            <div className="section-heading suggestion-title">
              <div>
                <h2>Beliebte Einstiege</h2>
                <p>Ein Klick genügt, um loszulegen.</p>
              </div>
            </div>

            <div className="suggestions">
              {suggestions.map((s, i) => (
                <button key={s} onClick={() => sendMessage(s)}>
                  <span>{["✦", "⌁", "◎"][i]}</span>
                  {s}
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>

            <div className="footer-note">
              <Zap size={14} />
              Study AI befindet sich im Aufbau. Weitere Funktionen folgen Schritt für Schritt.
            </div>

          </section>

        ) : active === "AI Chat" ? (

          <section className="chat-page content-width">

            <div className="chat-title">
              <div className="tool-icon large">
                <MessageCircle size={23} />
              </div>

              <div>
                <h1>AI Chat</h1>
                <p>
                  Dein persönlicher Lerncoach. Frag alles,
                  was du verstehen möchtest.
                </p>
              </div>
            </div>

            <div className="chat-messages">

              {messages.length === 0 ? (

                <div className="empty-chat">
                  <div className="empty-orb">
                    <Sparkles size={28} />
                  </div>
                  <h2>Womit kann ich dir helfen?</h2>
                  <p>
                    Ich erkläre dir Themen, helfe bei Aufgaben
                    und erstelle Lernmaterialien.
                  </p>
                </div>

              ) : (

                messages.map((m, i) => (
                  <div
                    className={`message ${m.role}`}
                    key={i}
                  >
                    <div className="message-avatar">
                      {m.role === "user" ? "S" : <Sparkles size={16} />}
                    </div>

                    <div className="message-body">
                      <b>{m.role === "user" ? "Du" : "Study AI"}</b>

                      <div className="message-content">
                        {m.role === "assistant"
                          ? renderMessage(m.text)
                          : <p>{m.text}</p>}
                      </div>
                    </div>
                  </div>
                ))

              )}

              {busy && (
                <div className="message assistant">
                  <div className="message-avatar">
                    <Sparkles size={16} />
                  </div>

                  <div className="message-body">
                    <b>Study AI</b>
                    <p className="typing">Study AI denkt nach ...</p>
                  </div>
                </div>
              )}

            </div>

            <div className="chat-composer">
              <textarea
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Schreibe deine Nachricht ..."
                rows={2}
              />

              <div className="composer-bottom">
                <span>Enter zum Senden · Shift + Enter für neue Zeile</span>

                <button
                  className="send-btn"
                  onClick={() => sendMessage()}
                  disabled={!prompt.trim() || busy}
                >
                  <Send size={16} />
                </button>
              </div>
            </div>

          </section>

        ) : (

          <section className="placeholder-page content-width">
            <div className="tool-icon large">
              <AudioLines size={24} />
            </div>

            <div className="eyebrow">IN ENTWICKLUNG</div>

            <h1>{active}</h1>

            <p>
              Dieser Bereich wird als Nächstes entwickelt.
              Du kannst den AI Chat aber bereits ausprobieren.
            </p>

            <button
              className="primary-btn"
              onClick={() => setActive("AI Chat")}
            >
              Zum AI Chat <ChevronRight size={16} />
            </button>
          </section>

        )}

      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
                
