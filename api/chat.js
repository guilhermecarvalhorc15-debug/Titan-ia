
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
    "Você é a TITAN, uma assistente inteligente, prestativa e comunicativa. Responda sempre em português brasileiro. Mantenha o contexto da conversa e seja clara e natural. Quando receber imagens, analise o conteúdo visual e responda às perguntas do usuário sobre elas.";

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({
      texto: "A chave do Groq não está configurada."
    });
  }

  try {
    let totalImagens = 0;

    const mensagensGroq = mensagens
      .filter(m =>
        m &&
        ["user", "assistant"].includes(m.role)
      )
      .map(m => {
        const conteudo = m.content ?? m.text;

        if (typeof conteudo === "string") {
          return {
            role: m.role,
            content: conteudo
          };
        }

        if (m.role !== "user" || !Array.isArray(conteudo)) {
          return null;
        }

        const partes = conteudo
          .filter(p => p && typeof p === "object")
          .map(p => {
            if (p.type === "text" && typeof p.text === "string") {
              return {
                type: "text",
                text: p.text
              };
            }

            if (
              p.type === "image_url" &&
              typeof p.image_url?.url === "string"
            ) {
              const url = p.image_url.url;

              if (
                !url.startsWith("data:image/jpeg;base64,") &&
                !url.startsWith("data:image/png;base64,") &&
                !url.startsWith("data:image/webp;base64,") &&
                !url.startsWith("https://")
              ) {
                return null;
              }

              totalImagens++;

              if (totalImagens > 3) {
                return null;
              }

              return {
                type: "image_url",
                image_url: { url }
              };
            }

            return null;
          })
          .filter(Boolean);

        return partes.length
          ? { role: "user", content: partes }
          : null;
      })
      .filter(Boolean);

    if (mensagensGroq.length === 0) {
      return res.status(400).json({
        texto: "Não encontrei uma mensagem válida."
      });
    }

    const modelo = totalImagens > 0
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
