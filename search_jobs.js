const { ChromaClient } = require('chromadb');
const { Ollama } = require('ollama'); // Changed for consistency

async function search() {
    // Matches your Docker setup
    const client = new ChromaClient({ host: "127.0.0.1", port: 8001 });
    const ollama = new Ollama({ host: 'http://127.0.0.1:11434' });

    const collection = await client.getCollection({
        name: "onet_occupations"
    });

    const query = "I like arguing with people in a courtroom";
    console.log(`🔎 Searching for: "${query}"...\n`);

    // 1. Vectorize the search query exactly like we did the summaries
    const queryEmbed = await ollama.embeddings({
        model: 'nomic-embed-text:latest', // Added :latest
        prompt: query
    });

    // 2. The "Mathematical Comparison"
    const results = await collection.query({
        queryEmbeddings: [queryEmbed.embedding],
        nResults: 3
    });

    console.log("--- 🔍 Top Semantic Matches ---");
    results.metadatas[0].forEach((meta, i) => {
        console.log(`${i + 1}. ${meta.title}`);
    });
}

search();