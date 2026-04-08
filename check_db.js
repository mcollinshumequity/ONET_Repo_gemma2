const { ChromaClient } = require('chromadb');
async function check() {
    const client = new ChromaClient({ host: "localhost", port: 8001 });
    const collection = await client.getCollection({ name: "onet_occupations" });
    const results = await collection.peek({ limit: 5 });
    console.log("Actual IDs in DB:", results.ids);
}
check();