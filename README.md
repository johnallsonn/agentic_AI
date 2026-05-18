# Agentic AI - ResearchQuest Project

Welcome to the **Agentic AI** project (ResearchQuest). This repository contains a full-stack, voice-driven AI application built to streamline and automate complex academic research workflows.

## 🌟 Overview

The project is divided into two main components:
1. **Frontend (`ui-agent-app`)**: A React + Vite based web application providing a dynamic dashboard, interactive forms, and a responsive user interface.
2. **Backend (`ui-agent-backend`)**: A robust Python/Flask and LiveKit-powered server that orchestrates LLM agents, handles real-time voice interactions, and manages the research pipeline.

Together, these components create a seamless "Voice-to-UI" experience, allowing researchers to navigate, fill forms, generate titles, and perform literature reviews using natural language commands.

## 🏗️ Repository Structure

```text
├── ui-agent-app/       # React + Vite frontend application
├── ui-agent-backend/   # Python + Flask + LiveKit backend server
```

## 🧠 The 9 Core Research Agents

The backend orchestrates 9 specialized LLM agents, each responsible for a distinct step in the academic research workflow:

1. **Research Area Agent** (`research_area_agent.py`): Logic for academic profile scoring, domain ranking, and matching user specialization.
2. **Title Generator Agent** (`title_generator_agent.py`): Orchestrates deep paper searches (Simple vs. Deep) and formulates optimal, paper-driven scientific research titles.
3. **Literature Review Agent** (`literature_review_agent.py`): Manages secure S3-based document workspaces and complex PDF deconstruction/synthesis.
4. **Thesis Analyzer Agent** (`thesis_analyzer_agent.py`): Orchestrates an end-to-end 9-step academic audit pipeline for thesis evaluation, generating Micropoint Score Tables.
5. **Methodology Agent** (`methodology_agent.py`): Structures and generates robust academic methodologies and research workflows.
6. **Citation Agent** (`citation_agent.py`): Handles citation formatting and reference structure validation.
7. **DOI Agent** (`doi_agent.py`): Manages DOI resolution, paper fetching, and metadata retrieval.
8. **Research Idea Agent** (`research_idea_agent.py`): Specializes in brainstorming and generating novel research ideas based on identified gaps.
9. **ARTGRS Agent** (`artgrs_agent.py`): Validates research frameworks according to the ARTGRS (Aim, Research, Tools, Gaps, Results, Scope) academic structure.

## 🚀 How to Run the Code

To run the complete Agentic AI suite locally, you need two separate terminal windows—one for the Python Backend and one for the React Frontend.

### Terminal 1: Backend Setup (Python)

1. Navigate to the backend directory:
   ```bash
   cd ui-agent-backend
   ```
2. Install the necessary Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Ensure your `.env` file is properly configured with your keys (`OPENAI_API_KEY`, `LIVEKIT_API_URL`, AWS credentials, etc.).
4. **Start the REST API Server** (handles API calls):
   ```bash
   python main.py
   ```
5. **Start the Voice AI Agent** (in another split terminal or background):
   ```bash
   python agent_direct.py dev
   ```

### Terminal 2: Frontend Setup (React/Vite)

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd ui-agent-app
   ```
2. Install the Node.js dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

4. The application dashboard will now be accessible in your browser at `http://localhost:5173`.

## 🛡️ Security & Architecture

- **AWS S3 Integration**: All uploaded PDFs and research documents are securely stored in S3. The system generates temporary pre-signed URLs for internal agent processing to ensure data privacy.
- **Unified Tooling**: The LiveKit voice agent and the REST endpoints share the same logic layer (`shared_tools.py`), guaranteeing consistent behavior whether a user clicks a button or issues a voice command.
