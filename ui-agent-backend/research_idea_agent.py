import requests
import os
import json
import logging
import uuid
import boto3
from typing import List, Dict, Any, Optional
from urllib.parse import urlparse, unquote
from dotenv import load_dotenv

# Ensure env is loaded exactly like LiteratureReviewAgent
load_dotenv()

logger = logging.getLogger(__name__)

def get_env_robust(key_name: str, default: str = "") -> str:
    val = os.getenv(key_name)
    if val is None: val = os.getenv(key_name + " ")
    if val is None: val = os.getenv(" " + key_name)
    if val is None: return default
    return val.strip()

class ResearchIdeaAgent:
    def __init__(self):
        self.base_url = "http://100.50.71.115:5025"
        self.tabular_url = "http://34.233.64.193:5038"
        
        # Match keys from .env
        self.api_key = get_env_robust("OPENAI_API_KEY")
        self.aws_access_key_id = get_env_robust("AWS_ACCESS_KEY")
        self.aws_secret_access_key = get_env_robust("AWS_SECRET_KEY")
        self.bucket_name = get_env_robust("BUCKET", "literature-review-papers")
        self.region = get_env_robust("AWS_REGION", "ap-south-1")
        self.user_id = get_env_robust("USER_ID", "default_user")

        # S3 Client for pre-signed URLs
        try:
            self.s3_client = boto3.client(
                's3',
                aws_access_key_id=self.aws_access_key_id,
                aws_secret_access_key=self.aws_secret_access_key,
                region_name=self.region
            )
        except Exception as e:
            logger.error(f"S3 Client init failed: {e}")

        # Diagnostics (Masked)
        logger.info(f"ResearchIdeaAgent init: bucket={self.bucket_name}, user={self.user_id}")
        logger.info(f"Keys loaded: OPENAI={'Set' if self.api_key else 'Missing'}, AWS_KEY={'Set' if self.aws_access_key_id else 'Missing'}")

    def generate_secure_url(self, s3_url: str) -> str:
        """Fixes '403 Forbidden' by generating a signed URL for internal APIs."""
        if not s3_url or (not s3_url.startswith("s3://") and "amazonaws.com" not in s3_url):
            return s3_url
        try:
            parsed = urlparse(s3_url)
            key = unquote(parsed.path.lstrip('/'))
            if key.startswith(self.bucket_name + "/"):
                key = key.replace(self.bucket_name + "/", "", 1)
            
            return self.s3_client.generate_presigned_url(
                'get_object',
                Params={'Bucket': self.bucket_name, 'Key': key},
                ExpiresIn=3600
            )
        except Exception as e:
            logger.error(f"Pre-signed URL failed: {e}")
            return s3_url

    def search_base_papers_deep(self, subject: str, specialization: str, keywords: List[str]) -> Dict[str, Any]:
        url = f"{self.base_url}/phase1/papersapi_updated/basepapers_new"
        query = ", ".join(keywords) if isinstance(keywords, list) else str(keywords)
        payload = {
            "subject": subject,
            "specialization": specialization,
            "api_key": self.api_key,
            "openapikey": self.api_key,
            "keywords": keywords,
            "query": query,
            "database": "all"
        }
        try:
            response = requests.post(url, json=payload, timeout=120)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error in deep search: {e}")
            return {"error": str(e)}

    def search_base_papers_simple(self, subject: str) -> Dict[str, Any]:
        url = f"{self.base_url}/phase1/papersapi_updated/basepapers_simple_search_new"
        payload = {
            "subject": subject,
            "api_key": self.api_key,
            "openapikey": self.api_key,
            "database": "all"
        }
        try:
            response = requests.post(url, json=payload, timeout=120)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error in simple search: {e}")
            return {"error": str(e)}

    def create_user_folder(self) -> Dict[str, Any]:
        url = f"{self.base_url}/uploadDocxPDF/create_folder_for_user"
        payload = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key
        }
        try:
            response = requests.post(url, json=payload, timeout=60)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error creating folder: {e}")
            return {"error": str(e)}

    def upload_to_s3(self, file_path: str, s3_file_name: str) -> Dict[str, Any]:
        url = f"{self.base_url}/uploadDocxPDF/upload_to_s3"
        files = {'file': (s3_file_name, open(file_path, 'rb'))}
        data = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key,
            "s3_file_name": s3_file_name
        }
        try:
            response = requests.post(url, files=files, data=data, timeout=300)
            response.raise_for_status()
            result = response.json()
            if "s3_url" in result:
                result["s3_url"] = self.generate_secure_url(result["s3_url"])
            return result
        except Exception as e:
            logger.error(f"Error uploading to S3: {e}")
            return {"error": str(e)}

    def extract_title(self, urlLR: str) -> Dict[str, Any]:
        url = f"{self.base_url}/phase2/reviews/LRgeneration/title_extract"
        secure_url = self.generate_secure_url(urlLR)
        payload = {
            "urlLR": secure_url,
            "pdf": secure_url, # Support both key names
            "api_key": self.api_key,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=90)
            return response.json() if response.status_code == 200 else {"error": response.text}
        except Exception as e:
            logger.error(f"Error extracting title: {e}")
            return {"error": str(e)}

    def extract_citation_contents(self, pdf_url: str) -> Dict[str, Any]:
        url = f"{self.base_url}/phase2/citation/pdf_details"
        secure_url = self.generate_secure_url(pdf_url)
        payload = {
            "pdf": secure_url,
            "urlLR": secure_url,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=90)
            return response.json() if response.status_code == 200 else {"error": response.text}
        except Exception as e:
            logger.error(f"Error extracting citation contents: {e}")
            return {"error": str(e)}

    def format_citation(self, citation_format: str, final_json: Dict[str, Any]) -> Dict[str, Any]:
        url = f"{self.base_url}/phase2/citation/cited_papers"
        payload = {
            "citation_format": citation_format,
            "final_json": final_json,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=90)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error formatting citation: {e}")
            return {"error": str(e)}

    def extract_graphrag(self, urlLR: str) -> Dict[str, Any]:
        url = f"{self.base_url}/phase2/reviews/Graphrag/graphrag_paper"
        secure_url = self.generate_secure_url(urlLR)
        payload = {
            "urlLR": secure_url
        }
        try:
            response = requests.post(url, json=payload, timeout=300)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error extracting GraphRAG: {e}")
            return {"error": str(e)}

    def generate_tabular_lr(self, titleLR: str, citationLR: str, graphragLR: str) -> Dict[str, Any]:
        url = f"{self.tabular_url}/literature_review_additional/lr_table_updated"
        payload = {
            "titleLR": titleLR,
            "citationLR": citationLR,
            "graphragLR": graphragLR,
            "api_key": self.api_key,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=300)
            return response.json() if response.status_code == 200 else {"error": response.text}
        except Exception as e:
            logger.error(f"Error generating tabular LR: {e}")
            return {"error": str(e)}

    def generate_consolidated_lr(self, combinedLR: List[Dict[str, Any]]) -> Dict[str, Any]:
        url = f"{self.base_url}/phase2/reviews/LRgeneration/consolidated_lr"
        payload = {
            "combinedLR": combinedLR,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=180)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error generating consolidated LR: {e}")
            return {"error": str(e)}

    def generate_research_ideas(self, combinedLR: List[Dict[str, Any]], subject: str = "") -> Dict[str, Any]:
        url = f"{self.base_url}/phase3/ResearchIdea/gen_research_ideas"
        payload = {
            "combinedLR": combinedLR,
            "subject": subject,
            "api_key": self.api_key,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=180)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error generating research ideas: {e}")
            return {"error": str(e)}

    def generate_methodology_flowchart(self, research_idea: str, subject: str) -> Dict[str, Any]:
        url = f"{self.base_url}/phase3/ResearchIdea/methodology_flowchart"
        payload = {
            "research_idea": research_idea,
            "subject": subject,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=180)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error generating methodology flowchart: {e}")
            return {"error": str(e)}
