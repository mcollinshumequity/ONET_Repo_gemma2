# Reverse ROOTY (SkillROOT Audit Engine)

Reverse ROOTY is a **Skills-First Verification & Curation Engine**. It bridges the gap between traditional occupational standards (O*NET) and modern job market realities (Kaggle Data) using a RAG (Retrieval-Augmented Generation) pipeline.

## 🚀 Docker Infrastructure

The project is fully containerized using Docker to ensure all services (LLM, Vector DB, SQL, and UI) work in harmony.

### Services Defined in `docker-compose-2source.yml`:

1.  **MySQL (`db`)**
    *   **Function**: Stores structured occupational data and mapping records.
    *   **Port**: `3308` (mapped from `3306`).
    *   **Persistence**: Data is stored in `./mysql_data`.
2.  **Ollama (`ollama`)**
    *   **Function**: The AI brain. Runs local models like `gemma2:2b` for reasoning and `nomic-embed-text` for vectorization.
    *   **Port**: `11434`.
    *   **Volume**: Persists models and configurations in `./ollama_data`.
3.  **ChromaDB (`chromadb`)**
    *   **Function**: High-performance vector database used for semantic search across job titles and descriptions.
    *   **Port**: `8001` (mapped from `8000`).
    *   **Persistence**: Uses `./chroma_data`.
4.  **Open WebUI (`webui`)**
    *   **Function**: The user interface (accessible at `http://localhost:3000`). This is where the `SkillROOT-Auditor` model is configured and interacted with.
    *   **Port**: `3000`.

---

## 📂 File Architecture

### Core Logic & ETL
*   **`load_vectors.js`**: The primary ETL (Extract, Transform, Load) script. It reads O*NET data from MySQL, generates embeddings via Ollama, and syncs them to ChromaDB.
*   **`load_kaggle.js`**: Specialized loader for market data (Kaggle job postings) to provide "real-world" context to the auditor.
*   **`curate_role.js`**: The "Curation Engine". It pulls data from both O*NET and Kaggle to identify modern skill gaps and generate updated job requirements.

### Verification & Search
*   **`search_jobs.js`**: Executes semantic searches against ChromaDB to find occupational standards by description or SOC code.
*   **`verify_worker.js`**: Evaluates worker evidence against specific O*NET tasks to determine competence alignment.
*   **`sync_skillroot.js`**: Manages data synchronization between the local auditor environment and broader SkillROOT services.

### Utilities & Config
*   **`.env`**: Contains sensitive credentials and database passwords.
*   **`bridge.js`**: Acts as a connector between different service APIs.
*   **`check_db.js` & `test.js`**: Diagnostic scripts to verify connectivity and search integrity.

---

## 🤖 SkillROOT-Auditor Model

The core of this system is the **SkillROOT-Auditor** model, configured within the Open WebUI.

### Model Configuration:
*   **Base Model**: `qwen2.5:7b`
*   **Tools Enabled**: `Skill Augmentor`, `Terminal`.
*   **System Prompt**:
    > CRITICAL INSTRUCTION: You are a SkillROOT Audit Engine.
    > 
    > When a user provides a skill, task, or job description, you MUST IMMEDIATELY call the `augment_company_skill` tool.
    > 
    > Do NOT ask for permission. Do NOT ask for clarification.
    > 
    > Use the output of that tool to provide a "Standardization Report" that maps the company skill to the O*NET tasks found in the database.
    > 
    > If the tool returns no results, tell the user exactly that.

### Strategic Directive:
The auditor is designed for **zero-latency action**. It does not engage in conversational filler; it immediately processes incoming job data against the validated O*NET/Kaggle vector database via the `Skill Augmentor` tool to produce an auditable competence record.

---

## 🛠️ Getting Started

I have provided helper scripts and `npm` scripts to simplify managing the stack:

### Docker Management
| Action | PowerShell Script | NPM Command |
| :--- | :--- | :--- |
| **Start Stack** | `.\up.ps1` | `npm run docker:up` |
| **View Logs** | `.\logs.ps1` | `npm run docker:logs` |
| **Stop Stack** | `.\down.ps1` | `npm run docker:down` |

### Data Synchronization & Auditing
Once the services are running, you can populate the database and run audits:

*   **Load O*NET Data**: `npm run sync:onet`
*   **Load Kaggle Data**: `npm run sync:kaggle`
*   **Aerospace Curation**: `npm run sync:aerospace`
*   **Run Role Curation**: `npm run audit:curate`
*   **Search Jobs**: `npm run audit:search`

## 🧠 Lessons Learned & Troubleshooting

Based on the development history (documented in `Gemini chat.txt`), here are key insights for maintaining the RAG pipeline:

### 1. ID-Based "Surgical" Retrieval
Earlier versions suffered from hallucinations because the vector database was performing "best guess" semantic searches. 
*   **The Fix**: We now use the **O*NET SOC Code** (e.g., `15-1252.00`) as the primary `id` in ChromaDB.
*   **Result**: Calling a specific ID returns the exact occupational standard with 100% precision.

### 2. Embedding Intelligence
We use the **Nomic Embed Text** model with specific prefixes:
*   **Storage**: Data is stored with the `search_document:` prefix.
*   **Query**: Searches are executed with the `search_query:` prefix.
*   This significantly improves the relevance of the retrieved data.

### 3. SOC Code Evolution
Be aware that O*NET codes consolidate over time. For example:
*   **Old**: `15-1132.00` (Software Developers, Applications)
*   **Modern (2026)**: `15-1252.00` (Software Developers)
*   If a search returns `undefined`, check `check_db.js` to see the actual IDs present in your database.

### 4. RAM Management
The system is optimized for performance by using **`gemma2:2b`** for ETL summaries and roadmaps. It provides high-quality reasoning while remaining lightweight enough to run alongside MySQL and ChromaDB on a single machine.

---

### Access WebUI
Open `http://localhost:3000` to interact with the **SkillROOT-Auditor**.
# reverseROOTy
