// debug_collections.js
const { ChromaClient } = require('chromadb');
const client = new ChromaClient({ host: "localhost", port: 8001 });

async function check() {
    const collections = await client.listCollections();
    console.log("📂 Collections found by Node.js:", collections);
}
check();