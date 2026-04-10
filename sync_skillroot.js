const { ChromaClient } = require('chromadb');
const mysql = require('mysql2/promise');

const client = new ChromaClient({ host: "localhost", port: 8001 });

// Database configuration - Update these with your local credentials
const dbConfig = {
    host: '127.0.0.1',
    port: 3308,
    user: 'root',
    password: process.env.MYSQL_ROOT_PASSWORD || 'P@ssW0rd!',
    database: 'reverse_rooty'
};

async function fetchEmbed(model, text) {
    const res = await fetch("http://127.0.0.1:11434/api/embeddings", {
        method: "POST",
        body: JSON.stringify({ model: model, prompt: text })
    });
    const json = await res.json();
    return json.embedding;
}

async function syncAllOnetTasks() {
    let connection;
    try {
        console.log("🔗 Connecting to MySQL...");
        connection = await mysql.createConnection(dbConfig);

        console.log("🛠️ Initializing SkillROOT Task Library...");
        const onetTasksColl = await client.getOrCreateCollection({
            name: "skillroot_tasks",
            embeddingFunction: null
        });

        // Querying specific occupation tasks (e.g., Software Developers)
        // Adjust the WHERE clause if you want to pull ALL tasks in the DB
        const [rows] = await connection.execute(
            'SELECT task_id, task, onetsoc_code FROM task_statements WHERE onetsoc_code = "15-1252.00"'
        );

        console.log(`📥 Found ${rows.length} tasks in MySQL for Software Developers.`);

        for (const row of rows) {
            const taskId = row.task_id.toString();
            const taskDesc = row.task;
            const socCode = row.onetsoc_code;

            console.log(`📡 Embedding Task: ${socCode} | ID: ${taskId}`);

            // Using 'search_document:' for high-quality retrieval mapping
            const embed = await fetchEmbed("nomic-embed-text", `search_document: ${taskDesc}`);

            await onetTasksColl.upsert({
                ids: [taskId],
                embeddings: [embed],
                metadatas: [{
                    soc_code: socCode,
                    source: "ONET_Task_Statements"
                }],
                documents: [taskDesc]
            });
        }

        console.log("\n✅ SkillROOT Task Library is now synchronized with MySQL data.");

    } catch (error) {
        console.error("❌ Sync Error:", error);
    } finally {
        if (connection) await connection.end();
        process.exit(0);
    }
}

syncAllOnetTasks();