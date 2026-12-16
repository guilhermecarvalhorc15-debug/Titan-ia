
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  const mensagens = Array.isArray(req.body?.mensagens)
    ? req.body.mensagens.slice(-20)
    : [];

  if (mensagens.length === 0) {
    return res.status(400).json({
      texto: "Mensagem vazia."
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      texto: "Chave do Gemini não configurada."
    });
  }

  try {
    const contents = mensagens
      .filter(m => m.role !== "system")
      .map(m => ({
        role:
          m.role === "assistant" || m.role === "model"
            ? "model"
            : "user",
        parts: [
          {
            text: String(m.content ?? m.text ?? "")
          }
        ]
      }))
      .filter(m => m.parts[0].text.trim());

    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "Você é a TITAN, um assistente inteligente, prestativo, comunicativo e com personalidade própria. Responda sempre em português. Mantenha o contexto das conversas."
            }]
          },
          contents,
          generationConfig: {
            maxOutputTokens: 1024,
            temperature: 0.7
          }
        })
      }
    );

    const data = await r.json();

    if (!r.ok) {
      return res.status(r.status).json({
        texto: "Erro no Gemini: " +
          (data.error?.message || "Erro desconhecido.")
      });
    }

    const texto = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("")
      .trim();

    return res.status(200).json({
      texto: texto || "Não consegui responder."
    });

  } catch (err) {
    return res.status(500).json({
      texto: "Erro ao conectar ao Gemini."
    });
  }
}
