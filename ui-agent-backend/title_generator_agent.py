import os
import requests
import logging
import json
from typing import Dict, List, Optional
import openai

logger = logging.getLogger(__name__)

class TitleGeneratorAgent:
    """
    Title Generator Agent
    
    Path A: Direct Generation (Instant)
    Path B: Paper-Driven Generation (Advanced)
    """

    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY") 
        self.client = openai.OpenAI(api_key=self.api_key)
        # API Enpoints
        self.URL_DIRECT_GEN = "http://34.233.64.193:5038/direct_title_generator/title_gen"
        self.URL_IMPROVED_GEN = "http://34.233.64.193:5038/direct_title_generator/improved_title_gen"
        self.URL_BASEPAPERS_DEEP = "http://100.50.71.115:5025/phase1/papersapi_updated/basepapers_new"
        self.URL_BASEPAPERS_SIMPLE = "http://100.50.71.115:5025/phase1/papersapi_updated/basepapers_simple_search_new"
        self.URL_PAPER_ANALYSIS = "http://100.50.71.115:5025/phase1/titlesapi/LR_of_papers_by_papertitle"
        self.URL_PAPER_PROPOSALS = "http://100.50.71.115:5025/phase1/titlesapi/proposals_of_titles"
        self.URL_PAPER_PROPOSALS_SIMPLE = "http://100.50.71.115:5025/phase1/titlesapi/proposals_of_titles_simple_search"

    # --- PATH A: DIRECT GENERATION ---

    def generate_direct_titles(self, subject: str, specialization: str, keywords: List[str], additional_data: Optional[Dict] = None) -> Dict:
        """Step 1: Generate 5 initial titles."""
        payload = {
            "subject": subject,
            "specialization": specialization,
            "openapikey": self.api_key,
            "keywords": keywords,
            "additional_data": additional_data or {}
        }
        try:
            logger.info(f"Calling remote API for direct titles: {subject}")
            response = requests.post(self.URL_DIRECT_GEN, json=payload, timeout=120)
            if response.status_code == 200:
                logger.info("Remote API responded successfully.")
                return response.json()
            else:
                error_msg = f"Remote API returned status {response.status_code}: {response.text}"
                logger.error(error_msg)
                return {"error": error_msg}
        except Exception as e:
            error_msg = f"Remote API failed: {str(e)}"
            logger.error(error_msg)
            return {"error": error_msg}

    def improve_titles(self, research_titles: List[Dict], user_remarks: str = "") -> Dict:
        """Step 2/3: Refine or Branch titles based on selections/feedback."""
        payload = {
            "research_titles": research_titles or [],
            "openapikey": str(self.api_key).strip(),
            "user_remarks": user_remarks or ""
        }
            
        try:
            logger.info(f"Calling IMPROVE TITLE API: {self.URL_IMPROVED_GEN}")
            logger.info(f"Payload: {json.dumps(payload, indent=2)}")
            
            response = requests.post(self.URL_IMPROVED_GEN, json=payload, timeout=90)
            
            logger.info(f"IMPROVE API Status: {response.status_code}")
            logger.info(f"IMPROVE API Response: {response.text[:1000]}")
            
            if response.status_code == 200:
                return response.json()
            else:
                return {"error": f"API Error {response.status_code}: {response.text}"}
        except Exception as e:
            logger.error(f"IMPROVE API EXCEPTION: {str(e)}")
            return {"error": str(e)}

    # --- PATH B: PAPER-DRIVEN GENERATION ---
    
    def search_base_papers_simple(self, subject: str, title: str = "") -> dict:
        """Step 1: Simple Search (Subject + Title)"""
        url = self.URL_BASEPAPERS_SIMPLE
        payload = {
            "subject": subject,
            "title": title ,
            "api_key": self.api_key,
            "database": "all"
        }
        try:
            logger.info(f"Calling Simple Search: subject={subject}, title={title}")
            response = requests.post(url, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            return {"error": str(e)}

    def search_base_papers_deep(self, subject, specialization, keywords):
        """
        Calls the deep exploration API to find relevant base papers.
        """
        url = self.URL_BASEPAPERS_DEEP
        
        # Combine keywords for the 'query' field often used by search engines
        query = ", ".join(keywords) if isinstance(keywords, list) else str(keywords)
        
        payload = {
            "subject": subject,
            "specialization": specialization,
            "keywords": keywords or [],
            "query": query,
            "api_key": self.api_key,
            "database": "all"
        }
        
        try:
            logger.info(f"Initiating Deep Search at {url} with query: {query}")
            response = requests.post(url, json=payload, timeout=180)
            logger.info(f"Deep Search responded with status: {response.status_code}")
            return response.json()
        except Exception as e:
            logger.error(f"Deep Search failed: {str(e)}")
            return {"error": str(e)}


    def analyze_selected_papers(self, papers: List[Dict]) -> Dict:
        """Step 2: Core analysis of top 3 selected papers."""
        url = self.URL_PAPER_ANALYSIS
        payload = {
            "papers": papers,
            "api_key": self.api_key,
            "openapikey": self.api_key # Support both key formats
        }
        try:
            logger.info(f"Initiating Paper Analysis at {url} for {len(papers)} papers")
            response = requests.post(url, json=payload, timeout=120)
            logger.info(f"Paper Analysis responded with status: {response.status_code}")
            return response.json()
        except Exception as e:
            logger.error(f"Paper Analysis failed: {str(e)}")
            return {"error": str(e)}

    def generate_paper_proposals(self, analysis_list: List[Dict], specialization: str = "", keywords: List[str] = None, subject: str = "", is_simple: bool = False) -> Dict:
        """Step 3: Propose titles based on gaps in analysis."""
        url = self.URL_PAPER_PROPOSALS_SIMPLE if is_simple else self.URL_PAPER_PROPOSALS
        try:
            # Defensive: ensure each paper has required fields for synthesis engine
            clean_papers = []
            for p in (analysis_list or []):
                clean_papers.append({
                    "title": p.get('title') or "Untitled",
                    "authors": p.get('authors') or "N/A",
                    "analysis": p.get('analysis') or {},
                    "year": p.get('year') or "2025"
                })

            payload = {
                "papers": clean_papers, 
                "specialization": specialization or "Research",
                "keywords": keywords or [],
                "subject": subject or "General",
                "api_key": self.api_key,
                "openapikey": self.api_key
            }
            
            logger.info(f"SYNTHESIZING TITLES VIA: {url}")
            response = requests.post(url, json=payload, timeout=150)
            
            if response.status_code != 200:
                logger.error(f"SYNTHESIS ENGINE FAILED ({response.status_code}): {response.text}")
                return {"error": f"Synthesis Engine Error {response.status_code}", "details": response.text}

            result = response.json()
            logger.info(f"SYNTHESIS ENGINE SUCCESS: Found {len(result.get('titles', [])) if isinstance(result, dict) else 'N/A'} titles.")
            return result
        except Exception as e:
            logger.error(f"SYNTHESIS EXCEPTION: {str(e)}")
            return {"error": str(e)}
