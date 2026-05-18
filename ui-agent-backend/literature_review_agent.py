import os
import requests
import logging
import json
import boto3
from typing import Dict, Optional
from urllib.parse import urlparse, unquote
from dotenv import load_dotenv

# load env variables
load_dotenv()

logger = logging.getLogger(__name__)

def get_env_robust(key_name: str, default: str = "") -> str:
    """
    Robustly fetch environment variables even if .env has spaces around the '='.
    Tries variants like 'KEY', 'KEY ', ' KEY'.
    """
    # 1. Try standard
    val = os.getenv(key_name)
    # 2. Try with trailing space (common in messy .env files)
    if val is None: val = os.getenv(key_name + " ")
    # 3. Try with leading space
    if val is None: val = os.getenv(" " + key_name)
    
    if val is None: return default
    return val.strip()


class LiteratureReviewAgent:
    """
    Literature Review Agent - Robust S3 Edition
    """

    def __init__(self):
        # API Endpoints
        self.URL_CREATE_FOLDER = "http://100.50.71.115:5025/uploadDocxPDF/create_folder_for_user"
        self.URL_UPLOAD_FILE = "http://100.50.71.115:5025/uploadDocxPDF/upload_to_s3"

        # Robust fetch of keys found in your .env
        self.aws_access_key_id = get_env_robust("AWS_ACCESS_KEY")
        self.aws_secret_access_key = get_env_robust("AWS_SECRET_KEY")
        self.bucket_name = get_env_robust("BUCKET")
        self.region = get_env_robust("AWS_REGION", "ap-south-1")
        self.user_id = get_env_robust("USER_ID", "test_user")
        self.openai_api_key = get_env_robust("OPENAI_API_KEY")

        logger.info(f"LiteratureReviewAgent initialized for bucket: {self.bucket_name} in region: {self.region}")

        # Initialize boto3 S3 client for pre-signed URLs
        try:
            self.s3_client = boto3.client(
                's3',
                aws_access_key_id=self.aws_access_key_id,
                aws_secret_access_key=self.aws_secret_access_key,
                region_name=self.region
            )
        except Exception as e:
            logger.error(f"Failed to initialize S3 client: {e}")

    def generate_secure_url(self, s3_url: str) -> str:
        """Fixes the '403 Forbidden' error by generating a signed URL."""
        if not s3_url or (not s3_url.startswith("s3://") and "amazonaws.com" not in s3_url):
            return s3_url
        try:
            parsed = urlparse(s3_url)
            # Remove leading slash and extract key correctly
            # Decode the path to prevent double-encoding (e.g., %20 -> %2520)
            key = unquote(parsed.path.lstrip('/'))
            
            # S3 urls sometimes include the bucket name in the path if not using virtual-hosted style
            if key.startswith(self.bucket_name + "/"):
                key = key.replace(self.bucket_name + "/", "", 1)
            
            presigned_url = self.s3_client.generate_presigned_url(
                'get_object',
                Params={'Bucket': self.bucket_name, 'Key': key},
                ExpiresIn=3600
            )
            return presigned_url
        except Exception as e:
            logger.error(f"Pre-signed URL failed for {s3_url}: {e}")
            return s3_url

    # ---------------------------------------------------
    # CORE LOGIC
    # ---------------------------------------------------
    def create_user_folder(self) -> Dict:
        payload = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key,
        }
        try:
            response = requests.post(self.URL_CREATE_FOLDER, json=payload, timeout=60)
            return response.json()
        except Exception as e:
            return {"error": str(e)}

    def upload_file(self, user_id: str, file_path: str, s3_file_name: Optional[str] = None) -> Dict:
        if not s3_file_name: s3_file_name = os.path.basename(file_path)
        try:
            data = {
                "user_id": self.user_id,
                "bucket_name": self.bucket_name,
                "aws_access_key_id": self.aws_access_key_id,
                "aws_secret_access_key": self.aws_secret_access_key,
                "s3_file_name": s3_file_name,
            }
            with open(file_path, "rb") as f:
                files = {"file": (s3_file_name, f)}
                response = requests.post(self.URL_UPLOAD_FILE, data=data, files=files, timeout=300)
            result = response.json()
            if "s3_url" in result:
                result["s3_url"] = self.generate_secure_url(result["s3_url"])
            return result
        except Exception as e:
            return {"error": str(e)}

    def extract_title(self, urlLR: str) -> Dict:
        """
        Extracts the academic title from a PDF. 
        Uses both title_extract and pdf_details APIs to ensure we get the 
        CONTENT title, not just the metadata title or filename.
        """
        # Re-construct secure URL
        secure_url = self.generate_secure_url(urlLR)
        payload = {"urlLR": secure_url, "pdf": secure_url, "openapikey": self.openai_api_key}
        
        try:
            # Phase 1: Try Primary Title Extraction
            url_p1 = "http://100.50.71.115:5025/phase2/reviews/LRgeneration/title_extract"
            res1 = requests.post(url_p1, json=payload, timeout=90).json()
            title1 = res1.get('results', {}).get('title') or res1.get('title') or ""

            # Phase 2: Try Deeper Citation Extraction for higher fidelity title
            url_p2 = "http://100.50.71.115:5025/phase2/citation/pdf_details"
            res2 = requests.post(url_p2, json={"pdf": secure_url, "openapikey": self.openai_api_key}, timeout=90).json()
            # The citation API often has 'uploaded_pdf_title' or similar
            results2 = res2.get('results', {})
            title2 = results2.get('uploaded_pdf_title') or results2.get('title') or ""

            # Extract a clean fallback filename from the URL (stripping S3 signature/query params)
            url_path = urlLR.split('?')[0]
            filename_fallback = url_path.split('/')[-1]

            # Phase 3: Logic to prefer content-rich title over filename-like title
            final_title = title2 if (len(title2) > len(title1) and ".pdf" not in title2.lower()) else title1
            
            # Phase 4: Capture official URL from citation extraction if present
            official_url = results2.get('uploaded_pdf_url') or results2.get('url') or ""
            
            # If the best we have still looks like a filename, try to 'clean' it
            if not final_title or ".pdf" in final_title.lower() or "_" in final_title or len(final_title) < 10:
                potential_clean = (final_title or filename_fallback).replace('.pdf', '').replace('.PDF', '').replace('%20', ' ').replace('_', ' ').replace('-', ' ').strip()
                # If it's still very messy (contains AMZ/Credential etc), just use the filename fallback stripped
                if "AMZ" in potential_clean.upper() or "CREDENTIAL" in potential_clean.upper():
                    potential_clean = filename_fallback.replace('.pdf', '').replace('.PDF', '').replace('%20', ' ').replace('_', ' ').replace('-', ' ').strip()
                
                final_title = potential_clean.title()
            
            return {"results": {"title": final_title, "url": official_url}, "raw": {"p1": res1, "p2": res2}}
            
        except Exception as e:
            logger.error(f"Error in robust title extraction: {e}")
            return {"error": str(e)}

    def extract_citation_contents(self, pdf: str) -> Dict:
        secure_url = self.generate_secure_url(pdf)
        payload = {"pdf": secure_url, "openapikey": self.openai_api_key}
        try:
            url = "http://100.50.71.115:5025/phase2/citation/pdf_details"
            response = requests.post(url, json=payload, timeout=120)
            res_json = response.json()
            logger.info(f"Citation Contents Extract (pdf_details) Result: {res_json}")
            return res_json
        except Exception as e:
            return {"error": str(e)}

    def extract_final_citation(self, citation_format: str, final_json: Dict) -> Dict:
        # Make the URL pre-signed in the secondary payload too
        if final_json.get('url'):
            final_json['url'] = self.generate_secure_url(final_json['url'])
            
        payload = {"citation_format": citation_format, "final_json": final_json, "openapikey": self.openai_api_key}
        try:
            url = "http://100.50.71.115:5025/phase2/citation/cited_papers"
            response = requests.post(url, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            return {"error": str(e)}

    def extract_graphrag(self, urlLR: str) -> Dict:
        secure_url = self.generate_secure_url(urlLR)
        payload = {"urlLR": secure_url}
        try:
            url = "http://100.50.71.115:5025/phase2/reviews/Graphrag/graphrag_paper"
            response = requests.post(url, json=payload, timeout=300)
            res = response.json()
            logger.info(f"Stage 3 GraphRAG: {json.dumps(res)}")
            return res
        except Exception as e:
            return {"error": str(e)}

    def generate_tabular_review(self, titleLR: str, citationLR: str, graphragLR: str) -> Dict:
        payload = {"titleLR": titleLR, "citationLR": citationLR, "graphragLR": graphragLR, "openapikey": self.openai_api_key}
        try:
            url = "http://34.233.64.193:5038/literature_review_additional/lr_table_updated"
            response = requests.post(url, json=payload, timeout=300)
            result = response.json()
            logger.info(f"Tabular Raw Result: {json.dumps(result)}")
            return result
        except Exception as e:
            return {"error": str(e)}

    def synthesize_research_methodology(self, combined_lr: list, category: str) -> Dict:
        """Synthesizes research methodology or data sources across multiple papers."""
        payload = {
            "category": category,
            "combinedLR": combined_lr,
            "openapikey": self.openai_api_key
        }
        try:
            url = "http://34.233.64.193:5038/literature_review_additional/data_source_methodology_summarized"
            response = requests.post(url, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            logger.error(f"Error in methodology synthesis: {e}")
            return {"error": str(e)}

    def summarize_consolidated_lr(self, combined_lr: list) -> Dict:
        """Generates a consolidated literature review across multiple papers."""
        payload = {
            "combinedLR": combined_lr,
            "openapikey": self.openai_api_key
        }
        try:
            url = "http://100.50.71.115:5025/phase2/reviews/LRgeneration/consolidated_lr"
            response = requests.post(url, json=payload, timeout=180)
            return response.json()
        except Exception as e:
            logger.error(f"Error in consolidated LR: {e}")
            return {"error": str(e)}

    def summarize_individual_paper(self, summarized_json: Dict) -> Dict:
        """Generates a summarized version of an individual paper's review.
        
        REQUIRED FORMAT (confirmed via testing):
        - literature_review must be a plain dict
        - ResearchGaps: [{"gap": "..."}]  NOT a plain list of strings
        - StudyObjectives: [{"objective": "..."}]  NOT a plain list of strings
        - All other fields: plain strings
        """
        payload = {
            "summarized_json": summarized_json,
            "openapikey": self.openai_api_key
        }
        try:
            url = "http://34.233.64.193:5038/literature_review_additional/generate_summarized_lr"
            logger.info(f"[summarize_individual] Calling external API for: {summarized_json.get('individual_title', 'unknown')}")
            response = requests.post(url, json=payload, timeout=120)
            result = response.json()
            logger.info(f"[summarize_individual] Response: {json.dumps(result)[:300]}")
            return result
        except Exception as e:
            logger.error(f"Error in individual paper summary: {e}")
            return {"error": str(e)}

    def paper_discovery_deep(self, subject: str, specialization: str, keywords: list) -> Dict:
        """Deep Search for base papers."""
        payload = {
            "subject": subject,
            "specialization": specialization,
            "api_key": self.openai_api_key,
            "keywords": keywords,
            "database": "all"
        }
        try:
            url = "http://100.50.71.115:5025/phase1/papersapi_updated/basepapers_new"
            response = requests.post(url, json=payload, timeout=300)
            return response.json()
        except Exception as e:
            return {"error": str(e)}

    def paper_discovery_simple(self, subject: str, title: str) -> Dict:
        """Simple Search for base papers by subject and title."""
        payload = {
            "subject": subject,
            "title": title,
            "api_key": self.openai_api_key,
            "database": "all"
        }
        try:
            url = "http://100.50.71.115:5025/phase1/papersapi_updated/basepapers_simple_search_new"
            response = requests.post(url, json=payload, timeout=300)
            return response.json()
        except Exception as e:
            return {"error": str(e)}