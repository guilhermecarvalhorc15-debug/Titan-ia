
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ texto: "Método não permitido." });
  }

  const mensagens = Array.isArray(req.body?.mensagens)
    ? req.body.mensagens.slice(-20)
    : [];

  if (mensagens.length === 0) {
    return res.status(400).json({ texto: "Mensagem vazia." });
  }

  const personalidade =
    "Você é a TITAN, uma assistente inteligente, prestativa e comunicativa. Responda sempre em português. Mantenha o contexto da conversa e seja clara e natural.";

  async function buscar(url, options, tempo = 4500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), tempo);

    try {
      return await fetch(url, {
        ...options,
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }
  }

  // PRIMEIRA TENTATIVA: GEMINI
  if (process.env.GEMINI_API_KEY) {
    try {
      const contents = mensagens
        .filter(m => m && typeof (m.content ?? m.text) === "string")
        .map(m => ({
          role: m.role === "assistant" || m.role === "model"
            ? "model"
            : "user",
          parts: [{ text: m.content ?? m.text }]
        }));

      const resposta = await buscar(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": process.env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: personalidade }]
            },
            contents,
            generationConfig: {
              maxOutputTokens: 1024
            }
          })
        }
      );

      const dados = await resposta.json();
      if (!resposta.ok) {
  console.error("GEMINI HTTP:", resposta.status, dados);
      }

      const texto = dados.candidates?.[0]?.content?.parts
        ?.map(p => p.text || "")
        .join("")
        .trim();

      if (resposta.ok && texto) {
        return res.status(200).json({ texto });
      }
      } catch (erro) {
  console.error("ERRO GEMINI:", erro);
    }
      }
    }
  }

  // SEGUNDA TENTATIVA: GROQ
  if (process.env.GROQ_API_KEY) {
    try {
      const mensagensGroq = mensagens
        .filter(m => m && typeof (m.content ?? m.text) === "string")
        .map(m => ({
          role: ["user", "assistant", "system"].includes(m.role)
            ? m.role
            : "user",
          content: m.content ?? m.text
        }));

      const resposta = await buscar(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-120b",
            max_completion_tokens: 1024,
            messages: [
              { role: "system", content: personalidade },
              ...mensagensGroq
            ]
          })
        },
        4500
      );

      const dados = await resposta.json();
      const texto = dados.choices?.[0]?.message?.content;

      if (resposta.ok && texto) {
        return res.status(200).json({ texto });
      }
    } catch (erro) {
      // As duas tentativas falharam.
    }
  }

  return res.status(503).json({
    texto: "A TITAN não conseguiu se conectar às IAs. Tente novamente."
  });
}
