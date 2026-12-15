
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

  try {
    const r = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_completion_tokens: 1024,
          messages: [
            {
              role: "system",
              content: "Você é a TITAN, um assistente inteligente, prestativo, comunicativo e com personalidade própria. Responda sempre em português. Mantenha o contexto das conversas."
            },
            ...mensagens
          ]
        })
      }
    );

    const data = await r.json();

    if (!r.ok) {
      return res.status(r.status).json({
        texto: "Erro na IA: " + (data.error?.message ?? "Erro desconhecido")
      });
    }

    return res.status(200).json({
      texto: data.choices?.[0]?.message?.content ?? "Não consegui responder."
    });

  } catch (err) {
    return res.status(500).json({
      texto: "Erro no servidor."
    });
  }
}
