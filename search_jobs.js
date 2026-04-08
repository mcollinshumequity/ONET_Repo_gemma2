const { ChromaClient } = require('chromadb');

async function fetchEmbed(model, text) {
    const res = await fetch("http://127.0.0.1:11434/api/embeddings", {
        method: "POST",
        body: JSON.stringify({ model: model, prompt: text })
    });
    const json = await res.json();
    return json.embedding;
}

async function curateCareerPath() {
    const client = new ChromaClient({ host: "localhost", port: 8001 });
    const jobQuery = "15-1252.00"; // Chief Executive
    console.log(`🛠️ Curating modern skills for: ${jobQuery}...\n`);

    try {
        const onetColl = await client.getOrCreateCollection({ name: "onet_occupations", embeddingFunction: null });
        const kaggleColl = await client.getOrCreateCollection({ name: "specialized_jobs", embeddingFunction: null });

        // 1. Get official data specifically by ID
        const rawOnet = await onetColl.get({ ids: [jobQuery] });
        const onetText = rawOnet.documents[0] || "No O*NET data found.";
        const jobTitle = rawOnet.metadatas[0]?.title || jobQuery;

        console.log(`📍 Found Official Title: ${jobTitle}`);

        // 2. Search Kaggle using TITLE instead of CODE for better relevance
        // Add "search_query: " to the jobTitle for better accuracy
        const gemmaEmbed = await fetchEmbed("nomic-embed-text", `search_query: ${jobTitle}`);
        const kaggleData = await kaggleColl.query({
            queryEmbeddings: [gemmaEmbed],
            nResults: 5,
            where: { "source": "kaggle" }
        });

        console.log("🔍 Top Kaggle Match:", kaggleData.documents[0][0]?.substring(0, 100) + "...");

        // 3. ENHANCED PROMPT (Telling Gemma exactly who we are talking about)
        const prompt = `
            ROLE: ${jobTitle} (O*NET Code: ${jobQuery})
            
            OFFICIAL O*NET TASKS/SKILLS:
            ${onetText}

            CURRENT MARKET JOB DESCRIPTIONS (May contain related but different roles):
            ${kaggleData.documents[0].join("\n")}

            TASK: 
            Compare the official O*NET standards for ${jobTitle} against the provided market data.
            1. Which O*NET skills are still vital for a ${jobTitle}?
            2. Identify skills in the market data that are "Modern Gaps" for a ${jobTitle} (e.g. AI tools, specific software).
            3. Ignore market data that is clearly for a different profession (like nursing or medical) if it doesn't apply to ${jobTitle}.
            4. Create a Top 5 Priority Learning List specifically for a ${jobTitle}.
        `;

        const response = await fetch("http://127.0.0.1:11434/api/generate", {
            method: "POST",
            body: JSON.stringify({ model: "gemma2:2b", prompt: prompt, stream: false })
        });

        const result = await response.json();
        console.log("\n--- 🎯 Modernized Skill Roadmap ---");
        console.log(result.response);

    } catch (error) {
        console.error("❌ Process Error:", error);
    }
    process.exit(0);
}

curateCareerPath();