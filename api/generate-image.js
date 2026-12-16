export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido." });
  }

  const { prompt } = req.body || {};

  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "Descreva a imagem que deseja criar." });
  }

  if (prompt.length > 1500) {
    return res.status(400).json({ error: "Descrição muito longa." });
  }

  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          steps: 4
        })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success || !data.result?.image) {
      return res.status(502).json({
        error: "Não foi possível gerar a imagem."
      });
    }

    return res.status(200).json({
      imagem: `data:image/jpeg;base64,${data.result.image}`
    });

  } catch (error) {
    return res.status(500).json({
      error: "Erro ao conectar com o gerador de imagens."
    });
  }
}
