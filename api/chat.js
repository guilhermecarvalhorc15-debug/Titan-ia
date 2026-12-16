
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      texto: "Método não permitido."
    });
  }

  const mensagens = Array.isArray(req.body?.mensagens)
    ? req.body.mensagens.slice(-20)
    : [];

  if (mensagens.length === 0) {
    return res.status(400).json({
      texto: "Mensagem vazia."
    });
  }

  const personalidade =
    "Você é a TITAN, uma assistente inteligente, prestativa e comunicativa. Responda sempre em português. Mantenha o contexto da conversa e seja clara e natural.";

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      texto: "A chave do Groq não está configurada."
    });
  }

  try {
    const mensagensGroq = mensagens
      .filter(m =>
        m &&
        typeof (m.content ?? m.text) === "string"
      )
      .map(m => ({
        role: ["user", "assistant"].includes(m.role)
          ? m.role
          : "user",
        content: m.content ?? m.text
      }));

    const resposta = await fetch(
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
            {
              role: "system",
              content: personalidade
            },
            ...mensagensGroq
          ]
        })
      }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      console.error("ERRO GROQ:", resposta.status, dados);

      return res.status(502).json({
        texto: "A TITAN encontrou um erro ao consultar sua inteligência. Tente novamente."
      });
    }

    const texto = dados.choices?.[0]?.message?.content;

    if (!texto) {
      return res.status(502).json({
        texto: "A TITAN não recebeu uma resposta válida."
      });
    }

    return res.status(200).json({ texto });

  } catch (erro) {
    console.error("ERRO SERVIDOR:", erro);

    return res.status(500).json({
      texto: "A TITAN não conseguiu se conectar. Tente novamente."
    });
  }
}
