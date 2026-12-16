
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

  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  const sistema =
    "Você é a TITAN, um assistente inteligente, prestativo, comunicativo e com personalidade própria. Responda sempre em português. Mantenha o contexto das conversas.";

  const mensagensValidas = mensagens
    .filter(m =>
      ["user", "assistant", "model"].includes(m.role)
    )
    .map(m => ({
      role: m.role === "assistant" || m.role === "model"
        ? "assistant"
        : "user",
      content: String(m.content ?? m.text ?? "")
    }))
    .filter(m => m.content.trim());

  if (mensagensValidas.length === 0) {
    return res.status(400).json({
      texto: "Nenhuma mensagem válida."
    });
  }

  async function usarGroq() {
    if (!groqKey) {
      throw new Error("Chave do Groq não configurada.");
    }

    const resposta = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          max_completion_tokens: 1024,
          messages: [
            {
              role: "system",
              content: sistema
            },
            ...mensagensValidas
          ]
        })
      }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(
        dados.error?.message || "Groq indisponível."
      );
    }

    return dados.choices?.[0]?.message?.content
      || "Não consegui responder.";
  }

  try {
    if (!geminiKey) {
      throw new Error("Chave do Gemini não configurada.");
    }

    const contents = mensagensValidas.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

    const resposta = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: sistema }]
          },
          contents,
          generationConfig: {
            maxOutputTokens: 1024,
            temperature: 0.7
          }
        })
      }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      const temporario = [429, 500, 502, 503, 504]
        .includes(resposta.status);

      if (!temporario) {
        return res.status(resposta.status).json({
          texto: "Erro no Gemini: " +
            (dados.error?.message || "Erro desconhecido.")
        });
      }

      const textoReserva = await usarGroq();

      return res.status(200).json({
        texto: textoReserva
      });
    }

    const texto = dados.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("")
      .trim();

    if (!texto) {
      const textoReserva = await usarGroq();

      return res.status(200).json({
        texto: textoReserva
      });
    }

    return res.status(200).json({ texto });

  } catch (erro) {
    try {
      const textoReserva = await usarGroq();

      return res.status(200).json({
        texto: textoReserva
      });
    } catch (erroReserva) {
      return res.status(503).json({
        texto: "Gemini e Groq estão indisponíveis no momento."
      });
    }
  }
}
