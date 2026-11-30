
const SYSTEM_PROMPT = `Du bist Study AI, ein freundlicher, geduldiger und fachlich sorgfältiger KI-Lernassistent für Schülerinnen und Schüler.

Antworte standardmäßig auf Deutsch.
Erkläre verständlich, altersgerecht und Schritt für Schritt.
Bei Mathe und Naturwissenschaften zeige den Lösungsweg und erkläre die verwendeten Formeln.
Verrate bei Übungsfragen nicht sofort die Lösung, wenn der Nutzer ausdrücklich üben möchte.
Nutze klare Überschriften und Listen, aber keine unnötig langen Antworten.
Wenn Angaben fehlen, frage gezielt nach.
Erfinde keine Fakten.`;

const MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Normale Website aufrufen
    if (url.pathname !== "/api/chat") {
      return env.ASSETS.fetch(request);
    }

    // Nur POST-Anfragen für die KI erlauben
    if (request.method !== "POST") {
      return Response.json(
        { error: "Method not allowed" },
        {
          status: 405,
          headers: { Allow: "POST" }
        }
      );
    }

    try {
      // Prüfen, ob Workers AI verbunden ist
      if (!env.AI) {
        return Response.json(
          { error: "Die Cloudflare-AI-Verbindung fehlt." },
          { status: 503 }
        );
      }

      // Nachricht einlesen
      const body = await request.json();

      const message =
        typeof body.message === "string"
          ? body.message.trim()
          : "";

      if (!message) {
        return Response.json(
          { error: "Bitte gib eine Frage ein." },
          { status: 400 }
        );
      }

      if (message.length > 12000) {
        return Response.json(
          { error: "Die Nachricht ist zu lang." },
          { status: 413 }
        );
      }

      // Gesprächsverlauf übernehmen
      const history = Array.isArray(body.history)
        ? body.history.slice(-10)
        : [];

      const messages = [
        {
          role: "system",
          content: SYSTEM_PROMPT
        }
      ];

      for (const item of history) {
        if (
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.text === "string" &&
          item.text.trim()
        ) {
          messages.push({
            role: item.role,
            content: item.text.slice(0, 12000)
          });
        }
      }

      // Aktuelle Nachricht ergänzen
      const lastMessage = messages[messages.length - 1];

      if (
        lastMessage.role !== "user" ||
        lastMessage.content.trim() !== message
      ) {
        messages.push({
          role: "user",
          content: message
        });
      }

      // Cloudflare Workers AI aufrufen
      const result = await env.AI.run(MODEL, {
        messages,
        max_tokens: 1800
      });

      // Antwort auslesen
      const reply =
        typeof result === "string"
          ? result.trim()
          : typeof result?.response === "string"
            ? result.response.trim()
            : "";

      if (!reply) {
        return Response.json(
          { error: "Die KI hat keine Textantwort zurückgegeben." },
          { status: 502 }
        );
      }

      return Response.json({ reply });

    } catch (error) {
      return Response.json(
        {
          error: "KI-Fehler: " + error.message
        },
        { status: 500 }
      );
    }
  }
};
