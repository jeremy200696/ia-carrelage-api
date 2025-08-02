// server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { OpenAI } = require('openai');
const axios = require('axios');

require('dotenv').config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// SerpAPI: https://serpapi.com/
const SERPAPI_KEY = process.env.SERPAPI_KEY;

async function getWebResults(query) {
  const url = `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&hl=fr&gl=fr&api_key=${SERPAPI_KEY}`;
  const res = await axios.get(url);
  // On récupère les 5 premiers résultats de la recherche Google
  const results = res.data.organic_results?.slice(0, 5) || [];
  let texts = results.map((r, i) =>
    `Résultat ${i+1} :\nTitre : ${r.title}\nLien : ${r.link}\nExtrait : ${r.snippet || 'Pas de description.'}\n`
  ).join('\n');
  return texts;
}

app.post('/api/ask', async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) return res.status(400).json({ error: "Question manquante" });

    // 1. Recherche web sur SerpAPI
    const webResults = await getWebResults(question);

    // 2. Prompt pour GPT-4o
    const prompt = `
Tu es un expert en carrelage et décoration. Voici une question d'un client :
"${question}"

Voici les meilleurs résultats d'une recherche Google récente sur ce sujet :
${webResults}

En te basant uniquement sur ces informations, donne une réponse claire, synthétique et utile. Mets en avant les conseils, idées, tendances déco ou choix de couleurs pertinents pour le carrelage. Si besoin, cite la source (titre ou site).
`;

    // 3. Générer la réponse via OpenAI
    const gptRes = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 450,
      temperature: 0.7,
    });

    const answer = gptRes.choices[0].message.content;
    res.json({ answer });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur ou quotas dépassés." });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log("API IA démarrée sur le port", PORT));
