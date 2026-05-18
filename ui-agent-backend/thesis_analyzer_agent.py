import os
import requests
import logging
import json
import csv
import boto3
from typing import List, Dict, Any, Optional
from urllib.parse import urlparse, unquote
from dotenv import load_dotenv

# load env variables
load_dotenv()

logger = logging.getLogger(__name__)

def get_env_robust(key_name: str, default: str = "") -> str:
    """Robustly fetch environment variables."""
    val = os.getenv(key_name)
    if val is None: val = os.getenv(key_name + " ")
    if val is None: val = os.getenv(" " + key_name)
    return val.strip() if val else default

class ThesisAnalyzerAgent:
    """
    Thesis Review & Analyzer - Advanced Academic Audit Pipeline
    Strictly utilizing the provided 9-step analytical API framework.
    """

    def __init__(self):
        # API Base URLs
        self.BASE_URL_UPLOAD = "http://100.50.71.115:5025/uploadDocxPDF"
        self.BASE_URL_ANALYSIS = "http://34.233.64.193:5045"
        
        # Credentials
        self.aws_access_key_id = get_env_robust("AWS_ACCESS_KEY")
        self.aws_secret_access_key = get_env_robust("AWS_SECRET_KEY")
        self.bucket_name = get_env_robust("BUCKET")
        self.region = get_env_robust("AWS_REGION", "ap-south-1")
        self.user_id = get_env_robust("USER_ID", "test_user")
        self.api_key = get_env_robust("OPENAI_API_KEY") 

        logger.info(f"ThesisAnalyzerAgent initialized with STRICT API MODE.")

        try:
            self.s3_client = boto3.client(
                's3',
                aws_access_key_id=self.aws_access_key_id,
                aws_secret_access_key=self.aws_secret_access_key,
                region_name=self.region
            )
        except Exception as e:
            logger.error(f"S3 Client Error: {e}")

    def _safe_json(self, response: requests.Response) -> Dict:
        """Safely parse JSON from response."""
        try:
            return response.json()
        except Exception as e:
            logger.error(f"JSON Error for {response.url}: {e}. Text: {response.text[:200]}")
            return {"error": "Invalid JSON", "raw": response.text[:200]}

    def generate_secure_url(self, s3_url: str) -> str:
        """Generates pre-signed URL for S3 objects."""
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
            logger.error(f"Presigning failed: {e}")
            return s3_url

    def _load_macropoints(self, subject: str = "General") -> Dict[str, List[Dict[str, str]]]:
        """Step 0: Load Evaluation Framework."""
        csv_path = f"thesis_{subject.lower()}.csv"
        if not os.path.exists(csv_path): csv_path = "thesis_general.csv"
        if os.path.exists(csv_path):
            try:
                result = {}
                with open(csv_path, mode='r', encoding='utf-8') as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        mp = row.get("Macropoint")
                        if mp not in result: result[mp] = []
                        result[mp].append(row)
                return result
            except Exception as e:
                logger.error(f"CSV Load Error: {e}")
        return {}

    def create_user_folder(self):
        """Step 1: Create Folder."""
        url = f"{self.BASE_URL_UPLOAD}/create_folder_for_user"
        payload = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key
        }
        response = requests.post(url, json=payload, timeout=60)
        return self._safe_json(response)

    def upload_thesis_to_s3(self, file_path: str, s3_file_name: str):
        """Step 2: Upload to S3."""
        url = f"{self.BASE_URL_UPLOAD}/upload_to_s3"
        data = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key,
            "s3_file_name": s3_file_name
        }
        with open(file_path, "rb") as f:
            files = {"file": (s3_file_name, f, "application/pdf")}
            response = requests.post(url, data=data, files=files, timeout=300)
        result = self._safe_json(response)
        if "s3_url" in result: result["s3_url"] = self.generate_secure_url(result["s3_url"])
        return result

    def extract_toc(self, pdf_path: str):
        """Step 3: Extract TOC (API 3)."""
        url = f"{self.BASE_URL_ANALYSIS}/toc_api/direct_extract_toc"
        payload = {"PDF_PATH": self.generate_secure_url(pdf_path), "api_key": self.api_key}
        logger.info(f"POST to {url}")
        response = requests.post(url, json=payload, timeout=120)
        return self._safe_json(response)

    def format_toc(self, api3_response: Dict):
        """Step 4: Clean TOC (API 4)."""
        url = f"{self.BASE_URL_ANALYSIS}/sections_analyzer_api/clean_toc"
        payload = {
            "doc_type": "Thesis",
            "toc_data": api3_response,
            "api_key": self.api_key
        }
        logger.info(f"POST to {url}")
        response = requests.post(url, json=payload, timeout=120)
        return self._safe_json(response)

    def extract_section_details_regex(self, pdf_path: str, api4_response: Dict):
        """Step 5: Extract Section Details Regex (API 5)."""
        url = f"{self.BASE_URL_ANALYSIS}/sections_analyzer_api/extract_regex"
        payload = {
            "PDF_PATH": self.generate_secure_url(pdf_path),
            "toc_json": api4_response,
            "api_key": self.api_key
        }
        logger.info(f"POST to {url}")
        response = requests.post(url, json=payload, timeout=180)
        return self._safe_json(response)

    def extract_missing_llm(self, pdf_path: str, section_name: str):
        """Step 6: Required sections Extraction (API 6)."""
        url = f"{self.BASE_URL_ANALYSIS}/sections_analyzer_api/extract_missing_llm"
        payload = {
            "PDF_PATH": self.generate_secure_url(pdf_path),
            "api_key": self.api_key,
            "section": section_name.title()
        }
        logger.info(f"POST to {url} (Section: {section_name})")
        response = requests.post(url, json=payload, timeout=180)
        return self._safe_json(response)

    def detect_macropoints(self, chapter_section: Dict, macropoints_list: List[str]):
        """Step 7: Detect Macropoints (API 7)."""
        url = f"{self.BASE_URL_ANALYSIS}/thesis_quality_api/detect_macropoints"
        payload = {
            "api_key": self.api_key,
            "chapter_section": chapter_section,
            "macropoints_list": macropoints_list
        }
        logger.info(f"POST to {url} (Detect MP)")
        response = requests.post(url, json=payload, timeout=120)
        return self._safe_json(response)

    def meta_prompt_analyzer(self, macropoint: str, checkpoints: List, context_snippets: str):
        """Step 8: Meta-Prompt Analyzer (API 8)."""
        url = f"{self.BASE_URL_ANALYSIS}/thesis_quality_api/prompt_maker"
        payload = {
            "api_key": self.api_key,
            "macropoint": macropoint,
            "checkpoints": checkpoints,
            "context_snippets": context_snippets
        }
        logger.info(f"POST to {url} (Meta-Prompt)")
        response = requests.post(url, json=payload, timeout=120)
        return self._safe_json(response)

    def in_depth_analyzer(self, macropoint: str, checkpoints: List, chapter_snippet: str, macropoint_prompt: str):
        """Step 9: In-depth Analyzer (API 9)."""
        url = f"{self.BASE_URL_ANALYSIS}/thesis_quality_api/analyze_macropoint"
        payload = {
            "api_key": self.api_key,
            "macropoint": macropoint,
            "checkpoints": checkpoints,
            "chapter_snippet": chapter_snippet,
            "macropoint_prompt": macropoint_prompt
        }
        logger.info(f"POST to {url} (In-depth)")
        response = requests.post(url, json=payload, timeout=180)
        return self._safe_json(response)

    def run_full_evaluation(self, file_path: str, s3_file_name: str, subject: str = "General", target_sections: List[str] = None):
        """Strictly follow the 9-step pipeline."""
        logger.info(f"Starting targeted evaluation for {s3_file_name} (Subject: {subject})")
        
        if not target_sections: target_sections = ["Introduction"]
            
        macropoints_data = self._load_macropoints(subject)
        macropoints_list = list(macropoints_data.keys())
        
        self.create_user_folder()
        upload_res = self.upload_thesis_to_s3(file_path, s3_file_name)
        s3_url = upload_res.get("s3_url")
        if not s3_url: return {"error": "Upload failed", "details": upload_res}
        
        # 3. Extract TOC
        api3_res = self.extract_toc(s3_url)
        
        # 4. Clean TOC
        api4_res = self.format_toc(api3_res)
        
        # 5. Extract Regex
        api5_res = self.extract_section_details_regex(s3_url, api4_res)
        
        all_evaluations = []
        total_score = 0
        
        for target in target_sections:
            logger.info(f"Target Section: {target}")
            
            # 6. Extract Target (LLM)
            api6_res = self.extract_missing_llm(s3_url, target)
            
            # Key lookup for content
            section_content = api6_res.get(target.title()) or api6_res.get(target.lower())
            if not section_content and "results" in api6_res:
                res_dict = api6_res.get("results", {})
                section_content = res_dict.get(target.title()) or res_dict.get(target.lower())
                
            if not section_content:
                logger.warning(f"Could not extract {target}. Skip evaluation. API 6 Response: {api6_res}")
                continue
                
            chapter_section = {
                "order": "1",
                "title": target,
                "sections": [],
                "description": section_content
            }
            
            # 7. Detect MP
            api7_res = self.detect_macropoints(chapter_section, macropoints_list)
            detected_mps = api7_res.get("results", {}).get("Detected_Macropoints", [])
            chunks = api7_res.get("results", {}).get("Retrieved_Chunks", {})
            
            for mp_name in detected_mps:
                checkpoints = macropoints_data.get(mp_name, [])
                context = chunks.get(mp_name, "")
                
                # 8. Meta-Prompt
                api8_res = self.meta_prompt_analyzer(mp_name, checkpoints, context)
                mp_prompt = api8_res.get("results", "")
                
                # 9. In-depth
                api9_res = self.in_depth_analyzer(mp_name, checkpoints, context, mp_prompt)
                
                all_evaluations.append({
                    "section": target,
                    "macropoint": mp_name,
                    "results": api9_res
                })
                
                # Score tracking
                try:
                    score_val = api9_res.get("results", {}).get("Section_Score_After", "0")
                    total_score += float(score_val)
                except: pass
                    
        return {
            "status": "completed",
            "total_thesis_score": total_score,
            "evaluation_report": all_evaluations,
            "target_sections": target_sections
        }
