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

    return res.status(501).json({
      error: "Integração musical ainda precisa ser configurada."
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message
    });
  }
}
