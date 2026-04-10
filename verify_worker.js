const { ChromaClient } = require('chromadb');

const client = new ChromaClient({ host: "localhost", port: 8001 });

async function fetchEmbed(model, text) {
    const res = await fetch("http://127.0.0.1:11434/api/embeddings", {
        method: "POST",
        body: JSON.stringify({ model: model, prompt: text })
    });
    const json = await res.json();
    return json.embedding;
}

async function verifyWorkerCompetence(workerInput) {
    try {
        console.log(`🔍 Auditing Evidence: "${workerInput.substring(0, 50)}..."`);

        const taskColl = await client.getCollection({ name: "skillroot_tasks" });

        // 1. Convert worker evidence into a 'search_query' vector
        const evidenceEmbed = await fetchEmbed("nomic-embed-text", `search_query: ${workerInput}`);

        // 2. Find the closest matching O*NET task in your SkillROOT library
        const results = await taskColl.query({
            queryEmbeddings: [evidenceEmbed],
            nResults: 2
        });

        const bestMatch = results.documents[0][0];
        const matchDistance = results.distances[0][0];
        // Convert distance to a simplified confidence score (Chroma distance 0 = perfect match)
        const confidence = ((1 - matchDistance) * 100).toFixed(1);

        // 3. THE AUDIT PROMPT - Turning Raw Data into Evidence
        const prompt = `
            SKILLROOT VERIFICATION SYSTEM
            
            OFFICIAL TASK STANDARD: "${bestMatch}"
            WORKER PERFORMANCE RECORD: "${workerInput}"
            VECTOR MATCH CONFIDENCE: ${confidence}%

            INSTRUCTIONS:
            Evaluate the worker's performance record against the official task.
            1. Assign a Status: [VERIFIED], [PARTIALLY VERIFIED], or [UNVERIFIED].
            2. Justification: Explain why the evidence matches (or fails to match) the standard.
            3. Skills-First Note: What specific "Evidence Marker" is present here?
            4. Gap Analysis: What should the worker do next to reach 100% verification?
        `;

        const response = await fetch("http://127.0.0.1:11434/api/generate", {
            method: "POST",
            body: JSON.stringify({ model: "gemma2:2b", prompt: prompt, stream: false })
        });

        const audit = await response.json();
        console.log("\n--- 📝 SkillROOT Competence Audit Record ---");
        console.log(audit.response);

    } catch (error) {
        console.error("❌ Audit Error:", error);
    }
}

// SIMULATE A WORKER SUBMITTING EVIDENCE
const workerPerformanceRecord = "I wrote a suite of automated tests using Jest for our payment gateway to ensure no broken code reached production.";

verifyWorkerCompetence(workerPerformanceRecord);