# ResearchQuest UI-Agent Backend

A robust research orchestration backend that bridges real-time voice AI with a modular research dashboard. This system handles complex academic workflows including research area identification, paper-driven title generation, deep literature review synthesis, and comprehensive thesis quality auditing.

## 🚀 Core Architecture

The backend operates on a **Dual-Path Architecture**:
1.  **Voice Path (Real-time):** A LiveKit-powered voice agent (`agent_direct.py`) that uses a unified tool registry (`shared_tools.py`) to control the UI via a data channel.
2.  **REST Path (Actionable):** A Flask server (`main.py`) that handles heavy-weight research API calls triggered by the UI.

## 📂 Project Structure

- **`main.py`**: The entry point for the REST API. Handles CORS, session tokens (LiveKit), and routes for Title Generation, Research Area Identification, Scientific Validation, and more.
- **`agent_direct.py`**: The LiveKit Agent entry point. Operates as a multimodal worker that listens to user voice and executes tools.
- **`shared_tools.py`**: The definitive registry of LLM-callable tools. Bridges the gap between voice commands and UI state changes.
- **`prompts.py`**: Contains the complex system instructions and state-aware protocols for the Research Orchestrator.

### 🤖 Core Agents
- **`research_area_agent.py`**: Logic for academic profile scoring and domain ranking.
- **`title_generator_agent.py`**: Orchestrates deep paper searches (Simple vs. Deep) and title synthesis.
- **`literature_review_agent.py`**: Manages secure S3-based document workspaces and complex PDF deconstruction/synthesis.
- **`thesis_analyzer_agent.py`**: Orchestrates a 9-step academic audit pipeline for thesis evaluation (Macropoint evaluation, Micropoint Score Tables).
- **`methodology_agent.py`**: Structures and generates robust academic methodologies.
- **`citation_agent.py` / `doi_agent.py`**: Handles citation formatting and DOI resolution.
- **`research_idea_agent.py` / `artgrs_agent.py`**: Manages idea generation and ARTGRS validations.

## 🛠 Features

- **Voice-to-UI Synchronization**: Navigate pages and fill forms using natural language.
- **LiveKit Integration**: Real-time, low-latency voice interaction with state-aware feedback.
- **Thesis Audit Pipeline**: End-to-end 320-point quality audit with S3 pre-signed URL generation and structured JSON extraction.
- **Unified Tooling**: Single implementation for tools shared across Voice and UI modes.
- **Security**: Robust S3 workspace management with automatic pre-signed URL generation for protected documents.

## 🏁 Getting Started

### 1. Environment Setup
Create a `.env` file in the root with the following keys:
```env
DEEPGRAM_API_KEY=...
OPENAI_API_KEY=...
LIVEKIT_API_URL=...
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
AWS_ACCESS_KEY=...
AWS_SECRET_KEY=...
BUCKET=...
AWS_REGION=ap-south-1
USER_ID=test_user
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run the Services
**Start the Flask API Server:**
```bash
python main.py
```

**Start the Voice Agent:**
```bash
python agent_direct.py dev
```

### 4. Frontend Setup
The user interface is located in the `ui-agent-app` directory.
```bash
cd ../ui-agent-app
npm install
npm run dev
```
The dashboard will be available at `http://localhost:5173`.
