import requests
import os
from dotenv import load_dotenv
import logging

load_dotenv()

logger = logging.getLogger(__name__)

class CitationAgent:
    def __init__(self):
        self.crawl_url = "http://100.50.71.115:5029/crawl4ai_publishers"
        self.citation_url = "http://100.50.71.115:5025/phase2/citation/links_details"
        self.api_key = os.getenv("OPENAI_API_KEY")
        self.aws_access_key_id = os.getenv("AWS_ACCESS_KEY") or os.getenv("AWS_ACCESS_KEY_ID", "")
        self.aws_secret_access_key = os.getenv("AWS_SECRET_KEY") or os.getenv("AWS_SECRET_ACCESS_KEY", "")
        self.bucket_name = os.getenv("BUCKET") or os.getenv("BUCKET_NAME", "")
        self.user_id = os.getenv("USER_ID", "test_user")


    def generate_citation_details(self, paper_url: str, publication: str):
        """
        Gets citation JSON details from the citation service.
        """
        try:
            payload = {
                "paper_url": paper_url,
                "publications": publication,
                "openapikey": self.api_key
            }
            response = requests.post(self.citation_url, json=payload, timeout=60)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Error generating citation details: {e}")
            return {"error": str(e)}

    def create_user_folder(self):
        url = "http://100.50.71.115:5025/uploadDocxPDF/create_folder_for_user"
        payload = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key
        }
        try:
            response = requests.post(url, json=payload, timeout=60)
            return response.json()
        except Exception as e:
            logger.error(f"Error creating user folder: {e}")
            return {"error": str(e)}

    def upload_to_s3(self, file_path: str, s3_file_name: str = None):
        if not s3_file_name:
            s3_file_name = os.path.basename(file_path)
        url = "http://100.50.71.115:5025/uploadDocxPDF/upload_to_s3"
        data = {
            "user_id": self.user_id,
            "bucket_name": self.bucket_name,
            "aws_access_key_id": self.aws_access_key_id,
            "aws_secret_access_key": self.aws_secret_access_key,
            "s3_file_name": s3_file_name
        }
        try:
            with open(file_path, "rb") as f:
                files = {"file": (s3_file_name, f)}
                response = requests.post(url, data=data, files=files, timeout=300)
            
            result = response.json()
            # Generate pre-signed URL to avoid 403 in extraction step
            if "s3_url" in result:
                import boto3
                from urllib.parse import urlparse, unquote
                try:
                    s3_client = boto3.client(
                        's3',
                        aws_access_key_id=self.aws_access_key_id,
                        aws_secret_access_key=self.aws_secret_access_key,
                        region_name=os.getenv("AWS_REGION", "ap-south-1")
                    )
                    parsed = urlparse(result["s3_url"])
                    key = unquote(parsed.path.lstrip('/'))
                    if key.startswith(self.bucket_name + "/"):
                        key = key.replace(self.bucket_name + "/", "", 1)
                    
                    presigned_url = s3_client.generate_presigned_url(
                        'get_object',
                        Params={'Bucket': self.bucket_name, 'Key': key},
                        ExpiresIn=3600
                    )
                    result["s3_url"] = presigned_url
                except Exception as ex:
                    logger.error(f"Failed to sign url: {ex}")
            return result
        except Exception as e:
            logger.error(f"Error uploading to S3: {e}")
            return {"error": str(e)}

    def pdf_details(self, pdf_url: str):
        url = "http://100.50.71.115:5025/phase2/citation/pdf_details"
        payload = {
            "pdf": pdf_url,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            logger.error(f"Error getting pdf details: {e}")
            return {"error": str(e)}

    def cited_papers(self, citation_format: str, final_json: dict):
        url = "http://100.50.71.115:5025/phase2/citation/cited_papers"
        payload = {
            "citation_format": citation_format,
            "final_json": final_json,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            logger.error(f"Error getting cited papers: {e}")
            return {"error": str(e)}

    def article_details(self, article_url: str, citation_format: str):
        url = "http://100.50.71.115:5025/phase2/citation/article_details"
        payload = {
            "article_url": article_url,
            "citation_format": citation_format,
            "openapikey": self.api_key
        }
        try:
            response = requests.post(url, json=payload, timeout=120)
            return response.json()
        except Exception as e:
            logger.error(f"Error getting article details: {e}")
            return {"error": str(e)}

    # def citation_converter(self, original_style: str, desired_style: str, authors: str, citation: str):
    #     url = "http://100.50.71.115:5025/phase2/converter/citation_converter"
    #     payload = {
    #         "Original_citation_style": original_style,
    #         "Desired_citation_style": desired_style,
    #         "authors": authors,
    #         "citation": citation,
    #         "openapikey": self.api_key
    #     }
    #     try:
    #         response = requests.post(url, json=payload, timeout=60)
    #         return response.json()
    #     except Exception as e:
    #         logger.error(f"Error converting citation: {e}")
    #         return {"error": str(e)}
