process.env.NO_PROXY = '127.0.0.1,localhost';
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { ChromaClient } = require('chromadb');
const { Ollama } = require('ollama');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
    const client = new ChromaClient({ host: "localhost", port: 8001 });
    const ollama = new Ollama({ host: 'http://localhost:11434' });

    try {
        console.log("--- 🏁 Starting ETL Sync ---");

        // Use a dummy embedding function to satisfy the SDK since we provide our own
        const collection = await client.getOrCreateCollection({
            name: "onet_occupations",
            embeddingFunction: { generate: async () => [] }
        });

        const db = await mysql.createConnection({
            host: '127.0.0.1',
            port: 3308,
            user: 'root',
            password: process.env.MYSQL_ROOT_PASSWORD || 'P@ssW0rd!',
            database: 'reverse_rooty'
        });

        console.log("--- 🟢 MySQL & ChromaDB Linked ---");

        const [rows] = await db.execute('SELECT onetsoc_code, title, description FROM occupation_data');

        for (const row of rows) {
            process.stdout.write(`🤖 Syncing: ${row.onetsoc_code} | ${row.title}... `);

            try {
                // Step A: One-sentence summary
                const summaryRes = await ollama.chat({
                    model: 'gemma2:2b',
                    messages: [{
                        role: 'user',
                        content: `Summarize this job in one professional sentence: ${row.description}`
                    }],
                });
                const summary = summaryRes.message.content.trim();

                // Step B: Vectorize
                const embedRes = await ollama.embeddings({
                    model: 'nomic-embed-text:latest',
                    prompt: `search_document: Job: ${row.title}. Summary: ${summary}`
                });

                // Step C: Sync to ChromaDB using the SOC code as the ID
                await collection.upsert({ // Upsert prevents duplicates if you run this twice
                    ids: [row.onetsoc_code],
                    embeddings: [embedRes.embedding],
                    metadatas: [{
                        title: row.title,
                        source: "O*NET 2026",
                        onetsoc_code: row.onetsoc_code
                    }],
                    documents: [row.description] // Storing full description for better RAG context
                });

                // Step D: Update MySQL (Keep your record of the AI summary)
                await db.execute(
                    `INSERT INTO rooty_occupations (onetsoc_code, title, description, ai_summary) 
                     VALUES (?, ?, ?, ?) 
                     ON DUPLICATE KEY UPDATE ai_summary = ?`,
                    [row.onetsoc_code, row.title, row.description, summary, summary]
                );

                console.log(`✅`);
            } catch (err) {
                console.log(`❌\n Error: ${err.message}`);
            }
        }

        console.log("\n--- 🚀 ETL Complete: Database is now searchable by ID ---");
        await db.end();

    } catch (err) {
        console.error("Critical Failure:", err.message);
    }
}

main();