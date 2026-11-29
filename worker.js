
const SYSTEM_PROMPT = `Du bist Study AI, ein freundlicher, geduldiger und fachlich sorgfältiger KI-Lernassistent für Schülerinnen und Schüler.
Antworte standardmäßig auf Deutsch. Erkläre verständlich, altersgerecht und Schritt für Schritt.
Bei Mathe und Naturwissenschaften zeige den Lösungsweg und erkläre die verwendeten Formeln.
Verrate bei Übungsfragen nicht sofort die Lösung, wenn der Nutzer ausdrücklich üben möchte.
Nutze klare Überschriften und Listen, aber keine unnötig langen Antworten.
Wenn Angaben fehlen, frage gezielt nach. Erfinde keine Fakten.`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname !== "/api/chat") {
      return new Response("Not found", { status: 404 });
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "POST" }
      });
    }

    try {
      if (!env.GEMINI_API_KEY) {
        return Response.json(
          { error: "Der Gemini API-Schlüssel fehlt." },
          { status: 503 }
        );
      }

      const body = await request.json();
      const message = typeof body.message === "string" ? body.message.trim() : "";

      if (!message) {
        return Response.json({ error: "Bitte gib eine Frage ein." }, { status: 400 });
      }

      if (message.length > 12000) {
        return Response.json({ error: "Die Nachricht ist zu lang." }, { status: 413 });
      }

      const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

      const contents = history
        .filter(item => item && ["user", "assistant"].includes(item.role) && typeof item.text === "string")
        .map(item => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: item.text.slice(0, 12000) }]
        }));

      if (!contents.length || contents[contents.length - 1].role !== "user") {
        contents.push({ role: "user", parts: [{ text: message }] });
      }

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents,
            generationConfig: { temperature: 0.6, maxOutputTokens: 1800 }
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return Response.json(
          { error: result?.error?.message || "Der KI-Dienst hat die Anfrage abgelehnt." },
          { status: response.status }
        );
      }

      const reply = result?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (!reply) {
        return Response.json(
          { error: "Die KI hat keine Textantwort zurückgegeben." },
          { status: 502 }
        );
      }

      return Response.json({ reply });
    } catch (error) {
      return Response.json(
        { error: "Serverfehler: " + error.message },
        { status: 500 }
      );
    }
  }
};
