export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Método não permitido"
    });
  }

  try {
    const { prompt } = req.body || {};

    if (!prompt) {
      return res.status(400).json({
        error: "Descreva a música."
      });
    }

    const resposta = await fetch(
      "https://api-inference.huggingface.co/models/ACE-Step/ACE-Step-v1-3.5B",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          inputs: prompt
        })
      }
    );

    if (!resposta.ok) {
      throw new Error("O serviço musical não está disponível.");
    }

    const audio = await resposta.arrayBuffer();

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(Buffer.from(audio));

  } catch (error) {
    return res.status(500).json({
      error: error.message
    });
  }
}
