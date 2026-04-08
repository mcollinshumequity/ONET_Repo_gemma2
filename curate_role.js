const { ChromaClient } = require('chromadb');

async function curateDataScientist() {
    const client = new ChromaClient({ host: "http://127.0.0.1", port: 8001 });
    const targetJob = "Data Scientist";

    console.log(`🛠️  Syncing O*NET Standards with Kaggle Reality for: ${targetJob}...\n`);

    try {
        // 1. Get Dual Embeddings (Nomic for O*NET, Gemma 2 for Kaggle)
        const nomicEmbed = await getOllamaEmbedding("nomic-embed-text", targetJob);
        const gemmaEmbed = await getOllamaEmbedding("gemma2:2b", targetJob);

        // 2. Query O*NET (The "Traditional" Foundation)
        const onetColl = await client.getCollection({ name: "onet_occupations" });
        const onetResult = await onetColl.query({ queryEmbeddings: [nomicEmbed], nResults: 1 });

        // 3. Query Kaggle (The "Market" Reality)
        const kaggleColl = await client.getCollection({ name: "specialized_jobs" });
        const kaggleResult = await kaggleColl.query({ queryEmbeddings: [gemmaEmbed], nResults: 3 });

        // 4. The Curation Prompt
        const curationPrompt = `
            Context: I am updating the job profile for a ${targetJob}.
            
            TRADITIONAL STANDARDS (O*NET):
            ${onetResult.documents[0].join("\n")}

            CURRENT MARKET DATA (Kaggle Job Postings):
            ${kaggleResult.documents[0].join("\n")}

            INSTRUCTIONS:
            Compare the two sources. 
            1. Which O*NET tasks are still essential?
            2. Which modern skills appear in the Kaggle data that are COMPLETELY MISSING from O*NET? (e.g. LangChain, PyTorch, Cloud architecture)
            3. Create a modernized "Essential Skill Stack" for 2026.
        `;

        const genResponse = await fetch("http://127.0.0.1:11434/api/generate", {
            method: "POST",
            body: JSON.stringify({
                model: "gemma2:2b",
                prompt: curationPrompt,
                stream: false
            })
        });

        const finalOutput = await genResponse.json();
        console.log("--- 🎯 MODERNIZED CAREER MAP ---");
        console.log(finalOutput.response);

    } catch (err) {
        console.error("❌ Curation failed:", err);
    }
}

async function getOllamaEmbedding(model, text) {
    const res = await fetch("http://127.0.0.1:11434/api/embeddings", {
        method: "POST",
        body: JSON.stringify({ model: model, prompt: text })
    });
    const data = await res.json();
    return data.embedding;
}

curateDataScientist();