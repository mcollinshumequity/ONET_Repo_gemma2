const { ChromaClient } = require('chromadb');
const client = new ChromaClient({ host: "localhost", port: 8001 });

async function check() {
    try {
        const collection = await client.getCollection({ name: "specialized_jobs" });
        const count = await collection.count();
        console.log(`📊 specialized_jobs count: ${count}`);
    } catch (e) {
        console.log("❌ Collection does not exist.");
    }
}
check();