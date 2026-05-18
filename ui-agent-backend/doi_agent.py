import re
import requests
import logging
import json
import os
from typing import Dict, Optional, List

# Try to import pypdf for PDF text extraction
try:
    from pypdf import PdfReader
    PYPDF_AVAILABLE = True
except ImportError:
    PYPDF_AVAILABLE = False
    logging.warning("pypdf not found. PDF text extraction will be unavailable.")

logger = logging.getLogger(__name__)

class DOIAgent:
    def __init__(self):
        self.CROSSREF_WORKS_URL = "https://api.crossref.org/works/"
        self.CROSSREF_QUERY_URL = "https://api.crossref.org/works?query.title={title}&rows=5"
        # DOI Regex: 10.xxxx/...
        self.doi_pattern = re.compile(r"10\.\d{4,9}/[-._;()/:A-Z0-9]+", re.IGNORECASE)

    def extract_text_from_pdf(self, file_path: str) -> str:
        if not PYPDF_AVAILABLE:
            return ""
        try:
            reader = PdfReader(file_path)
            text = ""
            # Extract from first few pages (usually DOI is on the first page)
            for i in range(min(5, len(reader.pages))):
                text += reader.pages[i].extract_text() + "\n"
            return text
        except Exception as e:
            logger.error(f"Error extracting text from PDF: {e}")
            return ""

    def find_doi_in_text(self, text: str) -> Optional[str]:
        match = self.doi_pattern.search(text)
        if match:
            return match.group(0)
        return None

    def lookup_doi(self, doi: str) -> Dict:
        # Clean DOI (sometimes has trailing punctuation if matched from text)
        doi = doi.strip().rstrip(".,;:")
        url = f"{self.CROSSREF_WORKS_URL}{doi}"
        try:
            logger.info(f"Looking up DOI: {doi}")
            response = requests.get(url, timeout=30)
            if response.status_code == 200:
                data = response.json()
                item = data.get("message", {})
                return self.format_metadata(item)
            return {"error": f"DOI not found on Crossref (Status {response.status_code})", "doi": doi}
        except Exception as e:
            logger.error(f"Crossref lookup error: {e}")
            return {"error": str(e), "doi": doi}

    def search_by_title(self, title: str) -> Dict:
        if not title:
            return {"error": "Title is required for search"}
        
        encoded_title = requests.utils.quote(title)
        url = self.CROSSREF_QUERY_URL.format(title=encoded_title)
        try:
            logger.info(f"Searching by title: {title}")
            response = requests.get(url, timeout=30)
            if response.status_code == 200:
                data = response.json()
                items = data.get("message", {}).get("items", [])
                if items:
                    results = [self.format_metadata(item) for item in items]
                    return {"results": results}
                return {"error": "No matches found for title"}
            return {"error": f"Crossref API error: {response.status_code}"}
        except Exception as e:
            logger.error(f"Crossref title search error: {e}")
            return {"error": str(e)}

    def format_metadata(self, item: Dict) -> Dict:
        title = item.get("title", ["Unknown Title"])[0]
        authors = []
        for author in item.get("author", []):
            given = author.get('given', '')
            family = author.get('family', '')
            if given or family:
                authors.append(f"{given} {family}".strip())
        
        publisher = item.get("publisher", "Unknown Publisher")
        doi = item.get("DOI", "")
        
        # Get publication year
        year = "N/A"
        date_fields = ["published-print", "published-online", "issued", "created"]
        for field in date_fields:
            published = item.get(field)
            if published:
                date_parts = published.get("date-parts", [[]])[0]
                if date_parts and len(date_parts) > 0:
                    year = str(date_parts[0])
                    break

        return {
            "doi": doi,
            "title": title,
            "authors": ", ".join(authors) if authors else "N/A",
            "publisher": publisher,
            "year": year,
            "full_metadata": item # Keeping the requirement "and Metadata"
        }

    def process_file(self, file_path: str) -> Dict:
        """Process an uploaded PDF to find DOI and metadata."""
        text = self.extract_text_from_pdf(file_path)
        if not text:
            return {"error": "Could not extract text from PDF or PDF is empty"}

        doi = self.find_doi_in_text(text)
        if doi:
            logger.info(f"Found DOI in PDF: {doi}")
            return self.lookup_doi(doi)
        
        # Fallback: Extract title from first line of text
        # Usually titles are in the first few lines
        lines = [line.strip() for line in text.split('\n') if line.strip()]
        if lines:
            probable_title = lines[0]
            # If title is too short, try combining first two lines
            if len(probable_title) < 20 and len(lines) > 1:
                probable_title += " " + lines[1]
            
            logger.info(f"DOI not found. Falling back to title search: {probable_title}")
            return self.search_by_title(probable_title)
        
        return {"error": "Could not find DOI or extract title from PDF"}
