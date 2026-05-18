import os
import requests
import logging
import json
from typing import Dict, List, Optional
from literature_review_agent import LiteratureReviewAgent
from title_generator_agent import TitleGeneratorAgent

logger = logging.getLogger(__name__)

class ARTGRSAgent:
    """
    ARTGRS (Scientific & Patentable Title Validation) Agent
    Implements the 5-Phase rigorous validation framework.
    """

    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        self.lr_agent = LiteratureReviewAgent()
        self.title_agent = TitleGeneratorAgent()
        
        # ARTGRS Specific Endpoints
        self.BASE_URL_VAL = "http://34.233.64.193:5038/scientific_validation_title"
        self.URL_RANK_GAPS = f"{self.BASE_URL_VAL}/rank_gaps_novelty"
        self.URL_GEN_REFINED = f"{self.BASE_URL_VAL}/gen_refined_titles"
        self.URL_VALIDATE_TITLES = f"{self.BASE_URL_VAL}/validate_titles"
        self.URL_ANALYZE_PATENT = f"{self.BASE_URL_VAL}/analyze_patentability"
        self.URL_VALIDATE_PATENT = f"{self.BASE_URL_VAL}/validate_patentability"

    # --- PHASE 3: NUMERICAL VALIDATION ---

    def rank_gaps_novelty(self, combined_lr: List[Dict], subject: str, temp_title: str) -> Dict:
        """Step 12: Extract and rank key research gaps and novelty keyliners."""
        payload = {
            "combinedLR": combined_lr,
            "subject": subject,
            "temp_title": temp_title,
            "openapikey": self.api_key
        }
        try:
            logger.info(f"Ranking gaps and novelty for anchor title: {temp_title}")
            response = requests.post(self.URL_RANK_GAPS, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            logger.error(f"Error in rank_gaps_novelty: {e}")
            return {"error": str(e)}

    def generate_refined_titles(self, validated_gaps_novelty: List[str], subject: str, temp_title: str) -> Dict:
        """Step 13: Generate 6 Tier-II refined titles based on validated gaps."""
        payload = {
            "validated_gaps_novelty": validated_gaps_novelty,
            "subject": subject,
            "temp_title": temp_title,
            "openapikey": self.api_key
        }
        try:
            logger.info(f"Generating Tier-II titles for subject: {subject}")
            response = requests.post(self.URL_GEN_REFINED, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            logger.error(f"Error in generate_refined_titles: {e}")
            return {"error": str(e)}

    # --- PHASE 4: SCIENTIFIC TITLE VALIDATION ---

    def validate_titles(self, finalized_titles: List[str]) -> Dict:
        """Step 14: Score titles against the 11-Parameter Matrix."""
        payload = {
            "finalized_titles": finalized_titles,
            "openapikey": self.api_key
        }
        try:
            logger.info(f"Validating {len(finalized_titles)} titles against 11 parameters")
            response = requests.post(self.URL_VALIDATE_TITLES, json=payload, timeout=180)
            return response.json()
        except Exception as e:
            logger.error(f"Error in validate_titles: {e}")
            return {"error": str(e)}

    # --- PHASE 5: PATENTABLE TITLE VALIDATION ---

    def analyze_patentability(self, validated_gaps_novelty: List[str], finalized_titles: List[str]) -> Dict:
        """Step 15: Perform initial patentability check against Indian Patent Rules."""
        payload = {
            "validated_gaps_novelty": validated_gaps_novelty,
            "finalized_titles": finalized_titles,
            "openapikey": self.api_key
        }
        try:
            logger.info("Initiating patentability analysis")
            response = requests.post(self.URL_ANALYZE_PATENT, json=payload, timeout=180)
            return response.json()
        except Exception as e:
            logger.error(f"Error in analyze_patentability: {e}")
            return {"error": str(e)}

    def validate_patentability(self, patent_analysis: List[Dict]) -> Dict:
        """Step 16: Perform rigorous patent validation and scoring."""
        payload = {
            "patent_analysis": patent_analysis,
            "openapikey": self.api_key
        }
        try:
            logger.info("Validating patentability scores")
            response = requests.post(self.URL_VALIDATE_PATENT, json=payload, timeout=180)
            return response.json()
        except Exception as e:
            logger.error(f"Error in validate_patentability: {e}")
            return {"error": str(e)}
