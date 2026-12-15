export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const mensagens = Array.isArray(req.body?.mensagens)
    ? req.body.mensagens.slice(-20)
    : [];

  if (mensagens.length === 0) {
    return res.status(400).json({ texto: "Mensagem vazia." });
  }

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: 1024,
        system: "Você é a TITAN, um assistente prestativo. Responda em português.",
        messages: mensagens,
      }),
    });

    const data = await r.json();
    res.status(200).json({ texto: data.content?.[0]?.text ?? "Erro: " + (data.error?.message ?? "desconhecido") });
    
  } catch (err) {
    res.status(500).json({ texto: "Erro no servidor." });
  }
}
