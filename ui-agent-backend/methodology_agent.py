import os
import requests
import logging

logger = logging.getLogger(__name__)

class MethodologyAgent:
    def __init__(self, api_key: str = None):
        self.api_key = api_key or os.getenv("OPENAI_API_KEY", "default-key")
        self.headers = {"Content-Type": "application/json"}

    def get_structure(self, discipline: str, domain: str, title: str):
        url = "http://34.233.64.193:5041/methodology_structure/structured_sample_meth"
        payload = {
            "discipline": discipline,
            "domain": domain,
            "title": title,
            "openapikey": self.api_key
        }
        try:
            resp = requests.post(url, json=payload, headers=self.headers, timeout=120)
            return resp.json()
        except Exception as e:
            logger.error(f"Error in get_structure: {e}")
            return {"error": str(e)}

    def search_basepapers(self, subject: str, specialization: str, keywords: list, is_deep: bool = True):
        if is_deep:
            url = "http://100.50.71.115:5025/phase1/papersapi_updated/basepapers_new"
            payload = {
                "subject": subject,
                "specialization": specialization,
                "keywords": keywords,
                "database": "all",
                "api_key": self.api_key
            }
        else:
            url = "http://100.50.71.115:5025/phase1/papersapi_updated/basepapers_simple_search_new"
            payload = {
                "subject": subject,
                "database": "all",
                "api_key": self.api_key
            }
        
        try:
            resp = requests.post(url, json=payload, headers=self.headers, timeout=180)
            return resp.json()
        except Exception as e:
            logger.error(f"Error in search_basepapers: {e}")
            return {"error": str(e)}

    def get_gaps_resources(self, papers: list):
        url = "http://34.233.64.193:5041/methodology_research/generate_gaps_resources"
        payload = {
            "papers": papers,
            "openapikey": self.api_key
        }
        try:
            resp = requests.post(url, json=payload, headers=self.headers, timeout=180)
            return resp.json()
        except Exception as e:
            logger.error(f"Error in get_gaps_resources: {e}")
            return {"error": str(e)}

    def get_scope_objectives(self, papers_with_gaps: list, research_idea: list):
        url = "http://34.233.64.193:5041/methodology_research/generate_scope_objectives"
        payload = {
            "papers": papers_with_gaps,
            "research_idea": research_idea,
            "openapikey": self.api_key
        }
        try:
            resp = requests.post(url, json=payload, headers=self.headers, timeout=180)
            return resp.json()
        except Exception as e:
            logger.error(f"Error in get_scope_objectives: {e}")
            return {"error": str(e)}

    def run_agent(self, agent_num: int, scope: str, objectives: list, hypotheses: list, research_ideas: list, gaps_resources: list, methodology_template: dict, previous_suggestions: list = None):
        endpoints = {
            1: "http://34.233.64.193:5041/methodology_sections/agent1_design_mapper",
            2: "http://34.233.64.193:5041/methodology_sections/agent2_sampling_planner",
            3: "http://34.233.64.193:5041/methodology_sections/agent3_analysis_designer",
            4: "http://34.233.64.193:5041/methodology_sections/agent4_context_finalizer"
        }
        
        url = endpoints.get(agent_num)
        if not url:
            return {"error": f"Invalid agent number {agent_num}"}

        payload = {
            "scope": scope,
            "objectives": objectives,
            "hypotheses": hypotheses,
            "research_ideas": research_ideas,
            "research_gaps_and_resources": gaps_resources,
            "methodology_template": methodology_template,
            "openapikey": self.api_key
        }
        
        if previous_suggestions is not None and agent_num > 1:
            payload["previous_suggestions"] = previous_suggestions
            
        try:
            resp = requests.post(url, json=payload, headers=self.headers, timeout=240)
            return resp.json()
        except Exception as e:
            logger.error(f"Error in run_agent {agent_num}: {e}")
            return {"error": str(e)}
