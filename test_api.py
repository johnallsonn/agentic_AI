import requests
import json

BASE_URL = "http://34.233.64.193:5045"
import os
API_KEY = os.getenv("OPENAI_API_KEY", "YOUR_OPENAI_API_KEY_HERE") 
def test_endpoint(name, path, payload, timeout=120):
    url = f"{BASE_URL}{path}"
    print(f"\n--- Testing {name} ---")
    print(f"URL: {url}")
    try:
        response = requests.post(url, json=payload, timeout=timeout)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        return response
    except Exception as e:
        print(f"Connection Error: {e}")
        return None

# --- Test Step 3 (Extract TOC) ---
res3 = test_endpoint("API 3: Extract TOC", "/toc_api/direct_extract_toc", {
    "PDF_PATH": "https://web.mit.edu/watsan/Docs/Other%20Documents/KAF/Pandey%20-%20Effects%20of%20Air%20Space%20in%20ABF%202004.pdf", 
    "api_key": API_KEY
})

toc_data = {"results": {"toc": []}}
if res3 and res3.status_code == 200:
    toc_data = res3.json()

# --- Test Step 4 (TOC Clean) ---
# Correct path from Postman: /sections_analyzer_api/clean_toc
res4 = test_endpoint("API 4: TOC Clean", "/sections_analyzer_api/clean_toc", {
    "doc_type": "Thesis",
    "toc_data": toc_data,
    "api_key": API_KEY
})

# Extract clean TOC from Step 4 to pipe into Step 5
clean_toc = toc_data
if res4 and res4.status_code == 200:
    clean_toc = res4.json()

# --- Test Step 5 (Extract Regex) ---
# Uses cleaned TOC from Step 4 via field name 'toc_json'
test_endpoint("API 5: Extract Regex", "/sections_analyzer_api/extract_regex", {
    "PDF_PATH": "https://web.mit.edu/watsan/Docs/Other%20Documents/KAF/Pandey%20-%20Effects%20of%20Air%20Space%20in%20ABF%202004.pdf",
    "toc_json": clean_toc,
    "api_key": API_KEY
})

# --- Test Step 6 (LLM Extraction) ---
res6 = test_endpoint("API 6: LLM Extraction", "/sections_analyzer_api/extract_missing_llm", {
    "PDF_PATH": "https://web.mit.edu/watsan/Docs/Other%20Documents/KAF/Pandey%20-%20Effects%20of%20Air%20Space%20in%20ABF%202004.pdf",
    "api_key": API_KEY,
    "section": "Introduction"
}, timeout=180)

# Extract content from Step 6 for subsequent steps
section_content = "Test content"
if res6 and res6.status_code == 200:
    data6 = res6.json()
    section_content = data6.get("Introduction") or data6.get("results", {}).get("Introduction", "Test content")

# --- Test Step 7 (Detect Macropoints) ---
# Correct thesis endpoint from Postman: /thesis_quality_api/detect_macropoints
res7 = test_endpoint("API 7: Detect Macropoints", "/thesis_quality_api/detect_macropoints", {
    "api_key": API_KEY,
    "chapter_section": {
        "order": "1",
        "title": "Introduction",
        "sections": [],
        "description": section_content
    },
    "macropoints_list": [
        "Introduction & Background",
        "Problem Statement",
        "Research Gap & Rationale",
        "Research Aim & Objectives",
        "Significance & Novelty"
    ]
})

# --- Test Step 8 (Meta-Prompt / Prompt Maker) ---
# Correct thesis endpoint from Postman: /thesis_quality_api/prompt_maker
res8 = test_endpoint("API 8: Meta-Prompt Maker", "/thesis_quality_api/prompt_maker", {
    "api_key": API_KEY,
    "context_snippets": section_content,
    "macropoint": "Introduction & Background",
    "checkpoints": [
        "Clearly state the research problem and its context.",
        "Justify the study with evidence of a gap in existing literature.",
        "Define the scope and boundaries of the research.",
        "Present research aims and objectives concisely."
    ]
}, timeout=120)

# --- Test Step 9 (In-depth Analyzer) ---
# Correct thesis endpoint: /thesis_quality_api/analyze_macropoint
macropoint_prompt = "Analyze this section for quality."
if res8 and res8.status_code == 200:
    macropoint_prompt = res8.json().get("results", macropoint_prompt)

test_endpoint("API 9: Thesis In-depth Analyzer", "/thesis_quality_api/analyze_macropoint", {
    "api_key": API_KEY,
    "macropoint": "Introduction & Background",
    "checkpoints": [
        "Clearly state the research problem and its context.",
        "Justify the study with evidence of a gap in existing literature.",
        "Define the scope and boundaries of the research.",
        "Present research aims and objectives concisely."
    ],
    "chapter_snippet": section_content,
    "macropoint_prompt": macropoint_prompt
}, timeout=180)
