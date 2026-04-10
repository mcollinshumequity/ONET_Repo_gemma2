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
        // PROMPT FOR SKILLROOT VERIFICATION
        const prompt = `
    ACT AS: A Skills-First Verification Engine.
    
    CRITICAL WORK TASK (O*NET):
    ${selectedTaskFromDB}

    WORKER EVIDENCE / PERFORMANCE RECORD:
    ${workerSubmission}

    TASK:
    1. Determine the 'Competence Alignment Score' (0-100%).
    2. Identify specific evidence markers that prove the worker can perform this task.
    3. List "Gaps": What is missing from the worker's evidence to satisfy this O*NET task?
    4. Generate an 'Auditable Competence Record' summary.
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