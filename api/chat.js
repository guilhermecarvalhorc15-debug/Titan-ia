export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      texto: "Método não permitido."
    });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      texto: "Chave da Groq não configurada."
    });
  }

  try {
    const mensagens = Array.isArray(req.body?.mensagens)
      ? req.body.mensagens.slice(-20)
      : [];

    if (!mensagens.length) {
      return res.status(400).json({
        texto: "Digite uma mensagem."
      });
    }

    const mensagensValidas = mensagens.filter(m =>
      m &&
      ["user", "assistant"].includes(m.role) &&
      (typeof m.content === "string" ||
       Array.isArray(m.content))
    );

    if (!mensagensValidas.length) {
      return res.status(400).json({
        texto: "Mensagem inválida."
      });
    }

    const personalidade = `
Você é a TITAN AI.
Sua personalidade é inteligente, natural,
comunicativa, criativa e prestativa.
Responda em português brasileiro.
Mantenha o contexto da conversa.
Analise imagens quando forem enviadas.
Seja clara e não invente informações.
`;

    const modelo = mensagensValidas.some(m =>
      Array.isArray(m.content) &&
      m.content.some(p => p.type === "image_url")
    )
      ? "qwen/qwen3.8-27b"
      : "openai/gpt-oss-120b";

    const resposta = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: modelo,
          messages: [
            {
              role: "system",
              content: personalidade
            },
            ...mensagensValidas
          ],
          max_completion_tokens: 1200
        })
      }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      console.error("Groq:", dados);

      return res.status(502).json({
        texto: "Erro na inteligência da TITAN: " +
          (dados.error?.message || "Falha na Groq.")
      });
    }

    const texto = dados.choices?.[0]?.message?.content;

    if (!texto) {
      return res.status(502).json({
        texto: "A TITAN não recebeu uma resposta."
      });
    }

    return res.status(200).json({
      texto: texto.trim()
    });

  } catch (erro) {
    console.error("TITAN:", erro);

    return res.status(500).json({
      texto: "Falha na conexão com a TITAN."
    });
  }
}
