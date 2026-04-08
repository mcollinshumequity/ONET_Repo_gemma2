const XLSX = require('xlsx');
const { ChromaClient } = require('chromadb');

const client = new ChromaClient({ host: "localhost", port: 8001 });

async function loadExcelToChroma() {
    try {
        console.log("--- 🏁 Starting Kaggle Excel Sync (Nomic Edition) ---");

        // 1. DELETE THE OLD COLLECTION TO RESET DIMENSIONS
        try {
            await client.deleteCollection({ name: "specialized_jobs" });
            console.log("🗑️ Old 2304-dimension collection deleted.");
        } catch (e) {
            console.log("ℹ️ No existing collection to delete, starting fresh.");
        }

        const workbook = XLSX.readFile('Job_Postings_US new.xlsx');
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet);
        console.log(`📊 Found ${data.length} rows in Excel.`);

        // 2. CREATE NEW COLLECTION (This will now accept 768 dimensions)
        const collection = await client.getOrCreateCollection({
            name: "specialized_jobs",
            embeddingFunction: { generate: (texts) => [] }
        });

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            const jobTitle = row['job_title'] || "Unknown Title";
            const description = row['company_description'] || row['job_description'] || "";

            if (!description || description.length < 20) continue;

            // Using Nomic's required prefix for documents
            const textToEmbed = `search_document: Job Title: ${jobTitle} | Description: ${description}`;

            // 3. GET NOMIC EMBEDDING (768 dimensions)
            const response = await fetch("http://127.0.0.1:11434/api/embeddings", {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: "nomic-embed-text",
                    prompt: textToEmbed
                })
            });

            const result = await response.json();
            const embedding = result.embedding;

            await collection.upsert({
                ids: [`excel_${i}`],
                embeddings: [embedding],
                metadatas: [{
                    source: "kaggle",
                    title: jobTitle
                }],
                documents: [textToEmbed]
            });

            if (i % 50 === 0) console.log(`✅ Processed ${i}/${data.length} rows...`);
        }

        console.log("\n🚀 SUCCESS! Database is now 768-dimension compatible.");
        process.exit(0);

    } catch (error) {
        console.error("❌ Final Error Check:", error);
        process.exit(1);
    }
}

loadExcelToChroma();