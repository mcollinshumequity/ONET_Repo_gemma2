process.env.NO_PROXY = '127.0.0.1,localhost';
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { ChromaClient } = require('chromadb');
const { Ollama } = require('ollama');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
    // 1. Initialize Clients - Using the mapped ports from your docker-compose
    const client = new ChromaClient({
        host: "localhost",
        port: 8001 // Matches your chromadb ports: "8001:8000"
    });

    const ollama = new Ollama({
        host: 'http://localhost:11434' // Matches your ollama ports: "11434:11434"
    });

    try {
        console.log("--- 🏁 Initialization ---");

        const hb = await client.heartbeat();
        console.log("✅ ChromaDB is Awake:", hb);

        const collection = await client.getOrCreateCollection({
            name: "onet_occupations",
            embeddingFunction: { generate: async () => [] }
        });

        // 2. Connect to MySQL
        const db = await mysql.createConnection({
            host: '127.0.0.1',
            port: 3308, // CRITICAL: Matches your db ports: "3308:3306"
            user: 'root',
            password: process.env.MYSQL_ROOT_PASSWORD || 'P@ssW0rd!',
            database: 'reverse_rooty'
        });

        console.log("--- 🟢 Connected to MySQL ---");

        // ... rest of your loop logic remains the same ...
        const [rows] = await db.execute('SELECT onetsoc_code, title, description FROM occupation_data');

        for (const row of rows) {
            console.log(`\n🤖 Processing: ${row.title}...`);

            try {
                // Step A: Summarize with Llama3
                const summaryRes = await ollama.chat({
                    model: 'gemma2:2b', // Much lighter on your 7.6GB RAM
                    messages: [{
                        role: 'user',
                        content: `Summarize this job in one clear sentence: ${row.description}`
                    }],
                });
                const summary = summaryRes.message.content.trim();

                // Step B: Vectorize with Nomic
                const embedRes = await ollama.embeddings({
                    model: 'nomic-embed-text:latest',
                    prompt: `Job: ${row.title}. Summary: ${summary}`
                });

                // Step C: Sync to ChromaDB
                await collection.add({
                    ids: [row.onetsoc_code],
                    embeddings: [embedRes.embedding],
                    metadatas: [{ title: row.title }],
                    documents: [summary]
                });

                // Step D: Update MySQL
                await db.execute(
                    `INSERT INTO rooty_occupations (onetsoc_code, title, description, ai_summary) 
                     VALUES (?, ?, ?, ?) 
                     ON DUPLICATE KEY UPDATE ai_summary = ?`,
                    [row.onetsoc_code, row.title, row.description, summary, summary]
                );

                console.log(`✅ Fully Synced: ${row.title}`);
            } catch (err) {
                console.error(`❌ Failed ${row.title}:`, err.message);
            }
        }

        console.log("\n--- 🚀 ETL Complete ---");
        await db.end();

    } catch (err) {
        console.error("Critical Error:", err.message);
    }
}

main();