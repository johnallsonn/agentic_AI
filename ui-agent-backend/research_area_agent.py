import os
import requests
from typing import Dict, List, Optional

class ResearchAreaIdentifierAgent:
    """
    Research Area Identifier Agent

    Purpose:
    - Collect academic profile
    - Call backend scoring API
    - Return ranked research areas
    """

    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY") 
        self.URL_RESEARCH_AREA = (
            "http://34.233.64.193:5038/area_identifier/research_area_identifier"
        )

    # API CALL
    def call_research_area_api(
        self,
        qualification: str,
        specialization: str,
        interests: List[str],
        career_goals: Optional[str] = None,
    ) -> Dict:

        payload = {
            "highest_qualification": qualification,
            "specialization": specialization,
            "interests": interests,
            "openapikey": self.api_key,
        }

        if career_goals:
            payload["career_goals"] = career_goals

        response = requests.post(
            self.URL_RESEARCH_AREA,
            json=payload,
            timeout=60,
        )

        if response.status_code != 200:
            return {
                "error": f"Server returned {response.status_code}",
                "raw": response.text,
            }

        return response.json()

