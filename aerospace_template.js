/**
 * Aerospace Skill Loader (Specialized Template)
 * This script augments raw job data for high-precision Aerospace Manufacturing requirements.
 * It uses a "Contextual Wrap" to ensure embeddings capture compliance and safety-critical nuances.
 */

const { ChromaClient } = require('chromadb');
const { Ollama } = require('ollama');
const mysql = require('mysql2/promise');
require('dotenv').config();

// Global Environment Config
process.env.NO_PROXY = '127.0.0.1,localhost';

async function main() {
    const client = new ChromaClient({ host: "localhost", port: 8001 });
    const ollama = new Ollama({ host: 'http://localhost:11434' });

    try {
        console.log("--- 🏁 Initializing Aerospace Context Loader ---");

        // Use a dedicated collection for Aerospace to prevent polluting general O*NET data
        const collection = await client.getOrCreateCollection({
            name: "aerospace_skills",
            embeddingFunction: { generate: async () => [] }
        });

        const db = await mysql.createConnection({
            host: '127.0.0.1',
            port: 3308,
            user: 'root',
            password: process.env.MYSQL_ROOT_PASSWORD || 'P@ssW0rd!',
            database: 'reverse_rooty'
        });

        console.log("--- 🟢 Database Connections Secure ---");

        // Assuming you have a table for aerospace or using a filter on occupation_data
        const [rows] = await db.execute('SELECT onetsoc_code, title, description FROM occupation_data LIMIT 50');

        for (const row of rows) {
            process.stdout.write(`🛠️ Augmenting Aerospace Skill: ${row.title}... `);

            try {
                // Step 1: Define Aerospace Context
                const sector = "Aerospace Manufacturing";
                const compliance = "AS9100 / NADCAP / FAA Part 145";

                // Step 2: Create the "Contextual Wrap"
                // This combines metadata into the string before vectorization
                const augmentedPrompt = `search_document: INDUSTRY: ${sector} | COMPLIANCE: ${compliance} | JOB_TITLE: ${row.title} | DESCRIPTION: ${row.description}`;

                // Step 3: High-Quality Vectorization
                const embedRes = await ollama.embeddings({
                    model: 'nomic-embed-text:latest',
                    prompt: augmentedPrompt
                });

                // Step 4: Upsert with Safety-Critical Metadata
                await collection.upsert({
                    ids: [row.onetsoc_code],
                    embeddings: [embedRes.embedding],
                    metadatas: [{
                        title: row.title,
                        source: "Aerospace_Sync_2026",
                        compliance_standard: "AS9100 Rev D",
                        traceability: "Enabled",
                        onetsoc_code: row.onetsoc_code
                    }],
                    documents: [row.description] // Store the full technical description
                });

                console.log(`🚀 [Ready]`);
            } catch (err) {
                console.log(`❌\n Error: ${err.message}`);
            }
        }

        console.log("\n--- ✅ Aerospace Curation Complete ---");
        await db.end();

    } catch (err) {
        console.error("Critical Failure:", err.message);
    }
}

main();
