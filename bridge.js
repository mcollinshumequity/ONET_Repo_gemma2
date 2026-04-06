const mysql = require('mysql2/promise');
const ollama = require('ollama');

async function runBridge() {
    try {
        //connect to mysql
        const connection = await mysql.createConnection({
            host: '127.0.0.1',
            port: 3307,
            user: 'root',
            password: 'MYSQL_ROOT_PASSWORD',
            database: 'reverse_rooty'
        });

        console.log("Connected to reverse_ROOTy db!");

        const [rows] = await connection.execute(
            'SELECT title, description FROM occupation_data LIMIT 1'
        );

        if (rows.length > 0) {
            const { title, description } = rows[0];

            console.log(`Processing job: ${title}`);

            const response = await ollama.default.chat({
                model: 'gemma2:2b',
                messages: [{
                    role: 'user',
                    content: `Summarize this job: ${title}. Desc: ${description}`
                }],
            });

            console.log('AI Summary:', response.message.content);
        }
        await connection.end();

    } catch (error) {
        console.error("Error:", error);
    }
}

runBridge();
