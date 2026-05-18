import json
import logging
import asyncio
from typing import List, Dict, Optional, Any, Annotated
from livekit.agents import llm
from pydantic import BaseModel, Field


logger = logging.getLogger(__name__)

class VoiceAIUnifiedTools:
    """Unified implementation for both Voice (LiveKit) and Text."""
    
    def __init__(self, room=None):
        self.room = room

    async def _publish_to_ui(self, action: str, parameters: dict, message: str, say: str | None = None):
        """Broadcast UI commands or return action JSON if no room is available.
        `say` is the exact transcription to display as the user's spoken text.
        """
        payload = {
            "type": "ui_command",
            "action": action,
            "parameters": parameters,
            "message": message
        }
        if say is not None:
            payload["say"] = say

        # 1. Ensure room is ready (wait up to 2 seconds for local participant)
        if self.room:
            for _ in range(20): # 2s wait max
                if self.room.local_participant: break
                await asyncio.sleep(0.1)

        # 2. Attempt publication
        if self.room and self.room.local_participant:
            try:
                # We also include a 'type' property as a backup since some UIs filter by it
                payload_json = json.dumps(payload).encode("utf-8")
                await self.room.local_participant.publish_data(
                    payload=payload_json,
                    topic="lk.ui_command"
                )
                logger.info(f"✅ Published UI Action '{action}' with message: {message}")
                return f"Successfully executed {action}."
            except Exception as e:
                logger.error(f"❌ Failed to publish {action}: {e}")
                return f"Error publishing {action}: {e}"

        logger.warning(f"⚠️ Room or local_participant not ready for action {action}")
        return payload

    @llm.function_tool(description="Navigate the user to a specific page on the dashboard. Page names: dashboard, research_area, title_generator, literature_review, doi_finder, thesis_analyzer.")
    async def navigate_page(self, target_page: str):
        """Update the UI state to a specific page."""
        return await self._publish_to_ui("navigate_page", {"target_page": target_page}, f"Navigating to {target_page}")

    @llm.function_tool(description="Navigate the user to the Thesis Review & Analyzer page.")
    async def navigate_to_thesis_analyzer(self):
        """Update the UI state to the thesis analyzer page."""
        return await self._publish_to_ui("navigate_page", {"target_page": "thesis_analyzer"}, "Navigating to Thesis Review & Analyzer.")

    @llm.function_tool(description="Start the full thesis audit and evaluation process. Call this when the user wants to analyze their thesis document.")
    async def run_thesis_audit(self, subject: str, target_sections: str):
        """
        Triggers the 9-step thesis analysis pipeline.
        Args:
            subject: The subject area of the thesis (e.g., 'General', 'Computer Science').
            target_sections: A comma-separated list of sections the user wants to analyze (e.g., 'Introduction, Methodology').
        """
        msg = f"Initiating the targeted academic audit for your {subject} thesis. I'll focus specifically on the {target_sections} sections to generate a granular quality assessment."
        return await self._publish_to_ui("run_thesis_audit", {"subject": subject, "target_sections": target_sections}, msg)


    @llm.function_tool(description="Submit the current research profile form to get suggestions. ONLY call this after Qualification, Specialization, and Interests have been collected from the user.")
    async def submit_research_profile(self):
        """
        Triggers the 'Get Suggestions' button on the Research Area page.
        """
        msg = "I'm submitting your profile to get research area suggestions now."
        return await self._publish_to_ui("submit_research_form", {}, msg)

    @llm.function_tool(description="Generate Instant Research Titles. Use this when the user says 'Instant Search', 'Get instant titles', or provides details (subject, spec, keywords).")
    async def generate_instant_titles(
        self, 
        subject: str, 
        specialization: str, 
        keywords: List[str],
        highest_qualification: Optional[str] = None,
        course: Optional[str] = None
    ):
        """
        Args:
            subject: The main subject area (e.g., Computer Science).
            specialization: The domain (e.g., Data Science).
            keywords: List of core keywords.
            highest_qualification: Optional.
            course: Optional.
        """
        data = {
            "subject": subject,
            "specialization": specialization,
            "keywords": keywords,
            "highest_qualification": highest_qualification,
            "course": course
        }
        msg = f"Crafting instant research titles for your work in {subject} ({specialization})..."
        return await self._publish_to_ui("generate_instant_titles", data, msg)

    @llm.function_tool(description="Start a Simple Search for papers. You can optionally provide the subject and title directly to skip form filling.")
    async def run_simple_paper_search(self, subject: Optional[str] = None, title: Optional[str] = None):
        """
        Args:
            subject: The general subject area.
            title: The specific research title/topic.
        """
        params = {}
        if subject: params["subject"] = subject
        if title: params["title"] = title
        
        msg = "I'm starting a simple search for relevant publications now."
        return await self._publish_to_ui("run_simple_search", params, msg)

    @llm.function_tool(description="Start a Deep Intelligence Scan for papers. You can optionally provide the subject, specialization, and keywords.")
    async def run_deep_paper_search(self, subject: Optional[str] = None, specialization: Optional[str] = None, keywords: Optional[List[str]] = None):
        """
        Args:
            subject: The general subject area.
            specialization: Specific sub-field.
            keywords: 3-5 core keywords.
        """
        params = {}
        if subject: params["subject"] = subject
        if specialization: params["specialization"] = specialization
        if keywords: params["keywords"] = keywords
        
        msg = "I'm starting a deep intelligence scan for you now."
        return await self._publish_to_ui("run_deep_search", params, msg)

    @llm.function_tool(description="Update a single field of the research data form globally.")
    async def update_research_field(self, field_name: str, value: str):
        """
        Args:
            field_name: The field to update (e.g., 'subject', 'title', 'specialization', 'domain', 'keywords', 'qualification', 'interests', 'career_goals').
            value: The new value for the field.
        """
        msg = f"Updating {field_name} to {value}."
        return await self._publish_to_ui("update_research_field", {"field_name": field_name, "value": value}, msg)

    @llm.function_tool(description="Fill multiple fields of the research profile at once.")
    async def fill_research_form(self, qualification: Optional[str] = None, specialization: Optional[str] = None, interests: Optional[List[str]] = None, career_goals: Optional[str] = None):
        """
        Args:
            qualification: Highest qualification.
            specialization: Field of study.
            interests: A list of research interests.
            career_goals: Career objectives.
        """
        fields = {}
        if qualification: fields["qualification"] = qualification
        if specialization: fields["specialization"] = specialization
        if interests: fields["interests"] = ", ".join(interests)
        if career_goals: fields["career_goals"] = career_goals
        
        msg = "I've updated your research profile with the details you provided."
        
        return await self._publish_to_ui("fill_research_form", {"fields": fields}, msg)

    @llm.function_tool(description="ONLY USE THIS FOR TITLE GENERATOR. Change the generation path or search mode on the title generator page. Do NOT use this for Literature Review searches.")
    async def set_generation_path(self, path: str):
        """
        Args:
            path: Target path: 'instant', 'advanced_choice', 'simple_search', or 'deep_search'.
        """
        msg = f"Switching to {path.replace('_', ' ')} mode."
        return await self._publish_to_ui("set_generation_path", {"path": path}, msg)

    @llm.function_tool(description="Show or hide the 'Agent Thinking' swirling loading animation on the UI.")
    async def set_processing_state(self, is_loading: bool, label: str = "Generating..."):
        """
        Args:
            is_loading: True to show the swirl, False to hide it.
            label: The text to show next to the swirl (e.g., 'Searching papers...').
        """
        return await self._publish_to_ui("set_processing_state", {"is_loading": is_loading, "label": label}, f"Processing state set to {is_loading}")

    @llm.function_tool(description="Reset the current form or the entire session to start a new search or profile.")
    async def reset_form(self):
        """
        No arguments required. Call this when the user says 'start fresh', 'new search', 'clear everything', or 'reset'.
        """
        msg = "I've cleared the form for you. What would you like to start with?"
        return await self._publish_to_ui("reset_form", {}, msg)

    @llm.function_tool(description="Reset the research profile form to start a new search.")
    async def reset_research_form(self):
        """
        No arguments required. Call this when the user says 'start new research' or 'clear the form'.
        """
        msg = "Form reset. Let's start a new research search."
        return await self._publish_to_ui("reset_research_form", {}, msg)

    @llm.function_tool(description="Fill the research title generation form with user details. This does NOT start the generation yet.")
    async def fill_title_form(
        self,
        subject: str,
        specialization: str,
        keywords: List[str],
        highest_qualification: Optional[str] = None,
        course: Optional[str] = None,
        scope_work: Optional[str] = None
    ):
        """
        Args:
            subject: The general subject area.
            specialization: Specific sub-field.
            keywords: 3-5 core keywords.
            highest_qualification: Optional.
            course: Optional.
            scope_work: Optional.
        """
        fields = {
            "subject": subject,
            "specialization": specialization,
            "keywords": keywords,
            "highest_qualification": highest_qualification,
            "course": course,
            "scope_work": scope_work
        }
        msg = "I've filled in the title generation details for you. Should we go with instant titles or a deep literature search?"
        return await self._publish_to_ui("fill_title_form", {"fields": fields}, msg)

    @llm.function_tool(description="Expand the card of a research paper to show its full summary/abstract. This is like clicking on the paper title.")
    async def expand_paper_summary(self, identifier: str):
        """
        Args:
            identifier: The title or the position (e.g., 'first paper') of the paper to expand.
        """
        msg = f"Expanding the summary for {identifier} for you."
        return await self._publish_to_ui("expand_paper_summary", {"index": identifier}, msg)

    @llm.function_tool(description="Open the original source link of a specific research paper in a new tab. Use this when the user says 'open the link', 'view paper'.")
    async def open_paper_link(self, identifier: str):
        """
        Args:
            identifier: The title or the position (e.g., 'first paper') of the research paper to open.
        """
        msg = f"Opening the source link for {identifier} now."
        return await self._publish_to_ui("open_link", {"identifier": identifier}, msg)

    @llm.function_tool(description="Select one or more research papers from the search results. Note: Ideally 3 papers are needed for deep analysis. If 1 or 2 are selected, ask the user if they'd like to add another, if 3 are selected, the system will automatically proceed.")
    async def select_research_papers(self, identifiers: List[str]):
        """
        Args:
            identifiers: List of paper titles or positions (e.g. ["Deep neural network...", "first paper", "2nd one"]).
        """
        msg = f"I've selected the requested papers for you. You can see them in your selection list now. Should we proceed with the analysis?"
        return await self._publish_to_ui("select_research_papers", {"identifiers": identifiers}, msg)

    @llm.function_tool(description="Confirm the current selection of research papers and proceed to the workspace mode selection (Single vs Batch). Call this when the user says 'proceed with these papers', 'I've selected my papers', or 'next step'.")
    async def add_papers_to_review(self):
        """
        No arguments required. Finalizes selection and moves to the mode choice screen.
        """
        msg = "I've added those papers to your workspace. Would you like to proceed with a single paper analysis or a multi-paper batch upload?"
        return await self._publish_to_ui("confirm_selection", {}, msg)

    @llm.function_tool(description="Start the deep analytical scan of the selected research papers in Title Generator. ONLY use this when papers are selected on the Title Generator page. Use when user says 'start analysis', 'click next', 'analyze selections'.")
    async def run_paper_analysis(self):
        """
        No arguments required. Proceed to the detailed analysis screen in the Title Generator flow.
        """
        msg = "I'm starting the deep review analysis of your selected publications now."
        return await self._publish_to_ui("run_paper_analysis", {}, msg)

    @llm.function_tool(description="Start the Stage 2/2 Title Synthesis to generate master research titles from the analysis results.")
    async def run_title_synthesis(self):
        """
        No arguments required. Call this when the user says 'generate final titles' or 'proceed to synthesis'.
        """
        msg = "Synthesizing master research titles now..."
        return await self._publish_to_ui("run_title_synthesis", {}, msg)

    @llm.function_tool(description="Open the feedback form for a specific research title. Use this when the user says 'I want to improve a title' or 'let's refine title 1'.")
    async def show_improvement_ui(self, index: int):
        """
        Args:
            index: The 0-indexed position of the title to improve (e.g., 0 for the first title).
        """
        msg = f"Opening the refinement form for title number {index + 1}. What specific changes or feedback do you have?"
        return await self._publish_to_ui("show_improvement_ui", {"index": index}, msg)

    @llm.function_tool(description="Submit refinement feedback to improve a research title. Call this once you have collected the user's remarks.")
    async def improve_research_title(self, index: int, feedback: str):
        """
        Args:
            index: The 0-indexed position of the title to improve.
            feedback: The user's detailed instructions for the improvement.
        """
        msg = f"Applying your feedback to title {index + 1} now..."
        return await self._publish_to_ui("improve_research_title", {"index": index, "feedback": feedback}, msg)

    @llm.function_tool(description="Show the original version of a title that was previously improved. Use this when the user says 'I want to see the original title', 'show me the original version of title 1', 'reset title 2', etc.")
    async def view_original_title(self, index: int):
        """
        Args:
            index: The 0-indexed position of the title (e.g., 0 for the first title).
        """
        msg = f"Switching title {index + 1} to show the original version."
        return await self._publish_to_ui("view_original_title", {"index": index}, msg)

    @llm.function_tool(description="Show the improved version of a title. Use this when the user says 'show me the improved title', 'view the improved version of title 1', 'switch back to improved', etc.")
    async def view_improved_title(self, index: int):
        """
        Args:
            index: The 0-indexed position of the title (e.g., 0 for the first title).
        """
        msg = f"Switching title {index + 1} to show the improved version."
        return await self._publish_to_ui("view_improved_title", {"index": index}, msg)

    @llm.function_tool(description="Select one or more research titles from the generated results list. Use this when the user says things like 'select title 1 and 3', 'pick the first and second title', 'choose titles 2, 4'.")
    async def select_research_titles(self, indices: List[int]):
        """
        Args:
            indices: List of 1-based title positions to select (e.g. [1, 3] to select the first and third titles).
        """
        msg = f"I've selected title(s) {', '.join(str(i) for i in indices)} for you."
        return await self._publish_to_ui("select_research_titles", {"indices": indices}, msg)

    @llm.function_tool(description="Trigger specialized title generation based on the currently selected titles. Use this when the user says 'generate from selected', 'improve my selected titles', 'generate based on my favorites', 'branch from selected titles'.")
    async def generate_from_selected_titles(self):
        """
        No arguments required. Triggers the 'Generate Based on Selected Title' workflow for all currently selected titles.
        """
        msg = "Generating specialized titles based on your selection now..."
        return await self._publish_to_ui("generate_from_selected_titles", {}, msg)


    @llm.function_tool(description="Create a dedicated storage folder for a user to upload research papers. Requires user identification and AWS credentials.")
    async def create_user_review_folder(
        self, 
        user_id: str, 
        bucket_name: str = "literature-review-papers",
        aws_access_key_id: Optional[str] = None,
        aws_secret_access_key: Optional[str] = None
    ):
        """
        Args:
            user_id: Unique identifier for the user (uuid or string).
            bucket_name: Name of the S3 bucket to create the folder in.
            aws_access_key_id: AWS Access Key ID for authentication.
            aws_secret_access_key: AWS Secret Access Key for authentication.
        """
        data = {
            "user_id": user_id,
            "bucket_name": bucket_name,
            "aws_access_key_id": aws_access_key_id,
            "aws_secret_access_key": aws_secret_access_key
        }
        msg = f"Initializing secure storage for your research papers under user ID {user_id}..."
        return await self._publish_to_ui("create_user_folder", data, msg)

    @llm.function_tool(description="Start the literature review extraction and deconstruction process for a specific paper. Use this when the user says 'extract the first paper', 'analyze my document', 'start the deconstruction'.")
    async def extract_paper(self, identifier: str):
        """
        Args:
            identifier: The title or the position (e.g., 'first paper', 'second one') of the paper to extract and analyze.
        """
        msg = f"Starting the deep extraction for {identifier} now."
        return await self._publish_to_ui("extract_paper", {"identifier": identifier}, msg)

    @llm.function_tool(description="Open or view a specific uploaded paper. Use when the user says 'open the uploaded paper', 'view the first document', 'open cyber security paper', etc.")
    async def view_uploaded_paper(self, identifier: str):
        """
        Args:
            identifier: The title or the position (e.g., 'first paper', 'cyber security') of the paper to view.
        """
        msg = f"Opening {identifier} for you to view."
        return await self._publish_to_ui("view_uploaded_paper", {"identifier": identifier}, msg)

    @llm.function_tool(description="Set the literature review analysis mode. Use 'single' for a deep methodology deconstruction of one paper, 'multiple' for batch synthesis of multiple papers, or 'choice' to change the upload mode. Use this when the user wants to analyze existing papers for a review.")
    async def set_lit_review_mode(self, mode: str):
        """
        Args:
            mode: 'single', 'multiple', or 'choice'.
        """
        msg = f"Switching to {mode} paper review mode." if mode != 'choice' else "Opening the upload selection menu for you."
        return await self._publish_to_ui("set_lit_review_mode", {"mode": mode}, msg)

    @llm.function_tool(description="Switch the literature review search type between Simple and Deep search.")
    async def set_lit_review_search_type(self, type: str):
        """
        Args:
            type: 'simple' or 'deep'.
        """
        msg = f"Switching to {type} search."
        return await self._publish_to_ui("set_lit_review_search_type", {"type": type}, msg)

    @llm.function_tool(description="Trigger the literature review database discovery process. Call this only after the user confirms their inputs.")
    async def run_lr_discovery(self, type: str):
        """
        Args:
            type: 'simple' or 'deep'.
        """
        msg = f"Starting the {type} research database scan now. This will take a few moments."
        return await self._publish_to_ui("run_lr_discovery", {"type": type}, msg)

    @llm.function_tool(description="Download a specific uploaded paper to the user's local machine. Use when the user says 'download the uploaded paper', 'download the first document', etc.")
    async def download_uploaded_paper(self, identifier: str):
        """
        Args:
            identifier: The title or the position (e.g., 'first paper', 'second document') of the paper to download.
        """
        msg = f"Initiating download for {identifier}."
        return await self._publish_to_ui("download_uploaded_paper", {"identifier": identifier}, msg)

    @llm.function_tool(description="Switch the Batch Synthesis Workspace view mode. Use this when the user says 'Switch to summary view', 'Show consolidated LR', 'Open synthesis', etc.")
    async def set_analysis_view_mode(self, mode: str):
        """
        Args:
            mode: Target view mode ('papers', 'summary', or 'synthesis').
        """
        msg = f"Switching to {mode} view."
        return await self._publish_to_ui("set_analysis_view_mode", {"mode": mode}, msg)

    @llm.function_tool(description="Add or remove a column in the Summary View table. Applicable columns: 'Research Summary', 'Findings', 'DataSourceOfMethodology', 'Methodology', 'Tools', 'Novelty', 'Statistical Tools', 'Study Objectives', 'Citations', 'Context'.")
    async def toggle_summary_column(self, column_name: str, show: bool):
        """
        Args:
            column_name: The precise name of the column to toggle.
            show: True to add the column, False to hide it.
        """
        action_word = "Adding" if show else "Removing"
        msg = f"{action_word} {column_name} from your summary table."
        return await self._publish_to_ui("toggle_summary_column", {"column_name": column_name, "show": show}, msg)


    @llm.function_tool(description="Generate and expand the full comprehensive summary for a specific paper in the Pipeline tracker.")
    async def generate_paper_summary(self, identifier: str):
        """
        Args:
            identifier: Paper index (e.g. 'first') or title snippet to generate the summary for.
        """
        msg = f"Generating the complete analysis for {identifier} now."
        return await self._publish_to_ui("generate_paper_summary", {"identifier": identifier}, msg)

    @llm.function_tool(description="Hide the comprehensive summary for a specific paper.")
    async def hide_paper_summary(self, identifier: str):
        """
        Args:
            identifier: Paper index (e.g. 'first') or title snippet to (toggle of)close the summary for.
        """
        msg = f"Hiding the analysis block for {identifier}."
        return await self._publish_to_ui("hide_paper_summary", {"identifier": identifier}, msg)

    @llm.function_tool(description="Start generating insights and reviews for all uploaded papers sequentially. Use this when the user says 'Generate all reviews' or 'Analyze all papers'.")
    async def generate_all_reviews(self):
        """
        No arguments required.
        """
        msg = "Starting the batch synthesis for all your queued documents now."
        return await self._publish_to_ui("generate_all_reviews", {}, msg)

    @llm.function_tool(description="Generate  Consolidated Report for the entire batch of research papers. Use this when the user asks for a 'Consolidated report'.")
    async def generate_consolidated_report(self):
        """
        No arguments needed. Triggers the final global consolidation API.
        """
        msg = "I'm synthesizing your master consolidated report now. I'll merge the methodologies and reviews from all papers into one unified document for you."
        return await self._publish_to_ui("navigate_page", {"target_page": "literature_review_consolidated"}, msg)

    @llm.function_tool(description="Trigger the Generate Summary button for the single uploaded paper in Literature Review. Use this when the user says 'show me the summary', 'generate the summary', 'I want to see the summary', 'give me a summary', or 'summarize the paper'.")
    async def generate_single_paper_summary(self):
        """
        No arguments needed — single upload mode always has exactly one paper.
        """
        msg = "Generating the comprehensive summary for your paper now. Please hold on."
        return await self._publish_to_ui("trigger_single_summary", {}, msg)

    @llm.function_tool(description="Open or close the metrics selection selection dropdown menu in the Comparison Matrix. Use this when the user says 'Show metrics', 'Select Metrics', or 'Open the metrics list'.")
    async def toggle_matrix_dropdown(self, show: bool):
        """
        Args:
            show: True to open the metrics list, False to close it.
        """
        verb = "Opening" if show else "Closing"
        msg = f"{verb} the metrics selection menu."
        return await self._publish_to_ui("toggle_matrix_dropdown", {"show": show}, msg)

    @llm.function_tool(description="Search for a paper's DOI and metadata by its title. Use this on the DOI Finder page.")
    async def search_doi_by_title(self, title: str):
        """
        Args:
            title: The full title of the research paper to look up.
        """
        msg = f"Searching for the DOI and publication details of '{title}'..."
        return await self._publish_to_ui("search_doi_by_title", {"title": title}, msg)

    @llm.function_tool(description="Update the title/DOI query field on the DOI Finder page without starting the search.")
    async def set_doi_query(self, query: str):
        """
        Args:
            query: The paper title or DOI string to set.
        """
        msg = f"Setting the DOI search query to '{query}'."
        return await self._publish_to_ui("set_doi_query", {"query": query}, msg)

    @llm.function_tool(description="Navigate the user to the Citation Generator page.")
    async def navigate_to_citation_generator(self):
        """Update the UI state to the citation generator page."""
        return await self._publish_to_ui("navigate_page", {"target_page": "citation_generator"}, "Navigating to Citation Generator")

    # @llm.function_tool(description="Set the paper URL for citation generation.")
    # async def set_citation_url(self, url: str):
    #     """
    #     Args:
    #         url: The URL of the research paper.
    #     """
    #     return await self._publish_to_ui("set_citation_url", {"url": url}, f"Setting paper URL to {url}")

    @llm.function_tool(description="Set the citation style (e.g., 'IEEE', 'APA', 'MLA').")
    async def set_citation_style(self, style: str):
        """
        Args:
            style: The academic citation style to use.
        """
        return await self._publish_to_ui("set_citation_style", {"style": style}, f"Setting citation style to {style}")

    @llm.function_tool(description="Select the publisher source for the citation (e.g., 'arxiv', 'pubmed', 'ieee').")
    async def set_citation_publisher(self, publisher: str):
        """
        Args:
            publisher: The name of the publisher (arxiv, pubmed, springer, core, ieee, wiley, general).
        """
        return await self._publish_to_ui("set_citation_publisher", {"publisher": publisher}, f"Selecting {publisher} as source.")

    @llm.function_tool(description="Switch between 'link', 'upload', or 'article' mode for generating a citation.")
    async def set_citation_input_type(self, type: str):
        """
        Args:
            type: 'link' to paste a research paper URL, 'upload' for a PDF, or 'article' for a general web article URL.
        """
        return await self._publish_to_ui("set_citation_input_type", {"type": type}, f"Switching citation mode to {type}.")

    @llm.function_tool(description="Trigger the initial metadata extraction for a citation. Use this after setting the URL and source.")
    async def extract_citation_metadata(self):
        """Invoke the extractor to get metadata from the current input (URL, Upload, or Article)."""
        return await self._publish_to_ui("generate_citation", {}, "Extracting metadata for your citation...")


    @llm.function_tool(description="Confirm the extracted metadata and generate the final citation. Use this when the user says 'looks good', 'confirm', or 'generate the citation now'.")
    async def confirm_and_generate_citation(self):
        """Finalize the citation after the validation step."""
        return await self._publish_to_ui("finalize_citation", {}, "Generating your final citation now.")

    @llm.function_tool(description="Convert an existing citation to a different academic style (e.g., 'Switch to APA', 'Convert to IEEE').")
    async def convert_citation_style(self, style: str):
        """
        Args:
            style: The target citation style (APA, IEEE, MLA, Chicago, Harvard, AMA, Vancouver).
        """
        return await self._publish_to_ui("convert_citation_style", {"style": style}, f"Converting your citation to {style} style.")

    @llm.function_tool(description="Update a specific field in the Research Methodology form. Fields: 'discipline', 'domain', 'subject', 'title', 'researchIdea', 'keywords'.")
    async def set_methodology_field(self, field_name: str, value: str):
        """
        Args:
            field_name: The field to update (discipline, domain, subject,title, researchIdea, keywords).
            value: The value to set.
        """
        msg = f"Updating methodology {field_name} to {value}."
        return await self._publish_to_ui("set_methodology_field", {"field_name": field_name, "value": value}, msg)

    @llm.function_tool(description="Switch the Research Methodology search mode between 'simple' and 'deep'.")
    async def set_methodology_search_mode(self, mode: str):
        """
        Args:
            mode: 'simple' for rapid search, 'deep' for comprehensive scan with keywords.
        """
        msg = f"Switching to {mode} search mode."
        return await self._publish_to_ui("set_methodology_search_mode", {"mode": mode}, msg)

    @llm.function_tool(description="Start the initial paper discovery search for the Research Methodology. You can optionally provide the subject, discipline, domain, title, and keywords directly.")
    async def run_methodology_search(
        self, 
        search_mode: str = "simple",
        subject: Optional[str] = None,
        discipline: Optional[str] = None,
        domain: Optional[str] = None,
        title: Optional[str] = None,
        keywords: Optional[List[str]] = None
    ):
        """
        Args:
            search_mode: 'simple' or 'deep' search mode.
            subject: The general subject area.
            discipline: The academic discipline.
            domain: The specific domain.
            title: The research title or idea.
            keywords: List of core keywords (for deep search).
        """
        params = {"search_mode": search_mode}
        if subject: params["subject"] = subject
        if discipline: params["discipline"] = discipline
        if domain: params["domain"] = domain
        if title: params["title"] = title
        if keywords: params["keywords"] = keywords

        msg = f"Starting a {search_mode} search for your methodology base papers."
        return await self._publish_to_ui("run_methodology_search", params, msg)

    @llm.function_tool(description="Generate the Scope, Objectives, and Hypotheses for the research methodology based on discovered papers.")
    async def generate_methodology_scope(self):
        """Triggers the synthesis of the research framework (Phase 2)."""
        msg = "Synthesizing your research scope, objectives, and hypotheses now."
        return await self._publish_to_ui("generate_methodology_scope", {}, msg)

    @llm.function_tool(description="Trigger the 4-agent build of the 33-point comprehensive Research Methodology. Use this after the scope has been generated.")
    async def run_33_point_methodology(self):
        """Triggers the 4-agent sequential workflow (Phase 3)."""
        msg = "Initiating the 4-agent workflow to build your 33-point research methodology. Please watch the screen as I build each section."
        return await self._publish_to_ui("run_33_point_methodology", {}, msg)

    @llm.function_tool(description="Switch the Research Idea Generator mode between 'simple', 'deep', or 'upload'. Use this ONLY when the user explicitly wants to generate NEW research ideas or groundbreaking concepts, NOT for standard literature review analysis.")
    async def set_research_idea_mode(self, mode: str):
        """
        Args:
            mode: 'simple', 'deep', or 'upload'.
        """
        msg = f"Switching research idea mode to {mode}."
        return await self._publish_to_ui("set_research_idea_mode", {"mode": mode}, msg)

    @llm.function_tool(description="Trigger the file upload prompt for PDF papers in the Research Idea Generator.")
    async def upload_research_idea_papers(self):
        """Invoke the file input click in upload mode."""
        return await self._publish_to_ui("upload_research_idea_papers", {}, "Please select your PDF papers to upload.")

    @llm.function_tool(description="Start the paper synthesis and literature review extraction process in the Research Idea Generator.")
    async def start_idea_extraction(self):
        """Trigger the literature synthesis pipeline."""
        return await self._publish_to_ui("start_idea_extraction", {}, "Starting the literature synthesis now.")

    @llm.function_tool(description="Generate the 10 research ideas based on the consolidated literature review.")
    async def generate_research_ideas(self):
        """Trigger the ideation process after synthesis."""
        return await self._publish_to_ui("generate_research_ideas", {}, "Generating 10 unique research ideas for you.")

    @llm.function_tool(description="Select a generated research idea by its index (1-10) to explore further.")
    async def select_research_idea(self, index: int):
        """
        Args:
            index: The 1-based index of the idea to select.
        """
        return await self._publish_to_ui("select_research_idea", {"index": index}, f"Selecting idea number {index}.")

    @llm.function_tool(description="Submit the Subject of Study for the selected research idea.")
    async def submit_idea_subject(self, subject: str):
        """
        Args:
            subject: The Subject of Study provided by the user.
        """
        return await self._publish_to_ui("submit_idea_subject", {"subject": subject}, f"Setting subject to {subject}.")

    @llm.function_tool(description="Generate the methodology flowchart for the selected research idea and subject.")
    async def generate_idea_flowchart(self):
        """Trigger the flowchart generation."""
        return await self._publish_to_ui("generate_idea_flowchart", {}, "Generating the methodology flowchart.")

    # --- ARTGRS (SCIENTIFIC VALIDATION) TOOLS ---

    @llm.function_tool(description="Select an Anchor Title for scientific validation. Index 1-5.")
    async def select_anchor_title(self, index: int):
        """
        Args:
            index: The 1-based index of the title to use as the anchor for ARTGRS validation.
        """
        msg = f"Selecting title {index} as your anchor for scientific validation."
        return await self._publish_to_ui("select_scientific_anchor", {"identifier": str(index)}, msg)

    @llm.function_tool(description="Start the ARTGRS Phase 2: Deep Literature Analysis (5 Papers). Use this after an anchor title is selected.")
    async def run_scientific_lit_analysis(self):
        """Triggers the 5-paper deep literature review analysis."""
        msg = "Initiating deep literature analysis of 5 relevant papers to ground your research anchor. This will take a few moments."
        return await self._publish_to_ui("run_scientific_lit_analysis", {}, msg)

    @llm.function_tool(description="Generate the Tier-II Refined Titles (Numerical Validation). Use this after the 5-paper analysis is complete.")
    async def generate_tier2_titles(self):
        """Triggers Phase 3: Rank Gaps and Generate Refined Titles."""
        msg = "Generating your Tier-II refined titles based on the identified research gaps and novelty keyliners."
        return await self._publish_to_ui("generate_tier2_titles", {}, msg)

    @llm.function_tool(description="Run the ARTGRS Scientific Matrix Scoring (Phase 4). Scores each title out of 100 against 11 parameters.")
    async def run_scientific_scoring(self):
        """Triggers the 11-parameter matrix validation for the 6 refined titles."""
        msg = "Executing the 11-parameter scientific scoring matrix. I am calculating feasibility, impact, and alignment for each title."
        return await self._publish_to_ui("run_scientific_scoring", {}, msg)

    @llm.function_tool(description="Run the ARTGRS Patentable Validation (Phase 5). Validates titles against Indian Patent Rules.")
    async def run_patent_validation(self):
        """Triggers the patentability check and report generation."""
        msg = "Initiating patentability validation against Indian Patent Rules. I am assessing novelty, non-obviousness, and utility."
        return await self._publish_to_ui("run_patent_validation", {}, msg)


    # --- ARTGRS (SCIENTIFIC VALIDATION) VOICE FLOW TOOLS ---

    @llm.function_tool(description="Navigate to the Scientific Title Validation page and begin the 5-phase audit process.")
    async def navigate_to_scientific_validation(self):
        """Update the UI state to the scientific title page."""
        return await self._publish_to_ui("navigate_page", {"target_page": "scientific_title"}, "Navigating to Scientific Title Validation.")

    @llm.function_tool(description="Set the generation mode for the Scientific Title workflow. Modes: 'instant', 'advanced', 'upload'.")
    async def set_scientific_generation_mode(self, mode: str):
        """
        Args:
            mode: 'instant' for quick results, 'advanced' for deep search, 'upload' to start from a PDF.
        """
        msg = f"Switching to {mode} mode in the Scientific Title Generator."
        return await self._publish_to_ui("set_scientific_title_mode", {"mode": mode}, msg)

    @llm.function_tool(description="Select between Simple or Deep search for Advanced Scientific Title generation, or Single/Multi for Upload.")
    async def set_scientific_sub_mode(self, path: str):
        """
        Args:
            path: 'simple_search' or 'advanced_deep' (for Advanced mode), or 'single_upload' or 'multi_upload' (for Upload mode).
        """
        msg = f"Setting the scientific search path to {path.replace('_', ' ')}."
        return await self._publish_to_ui("set_scientific_title_path", {"path": path}, msg)

    @llm.function_tool(description="Fill the Scientific Title Generator form with user details. This is the starting point for validation.")
    async def fill_scientific_title_form(
        self,
        subject: str,
        specialization: str,
        keywords: List[str],
        education: Optional[str] = None,
        course: Optional[str] = None,
        scope_work: Optional[str] = None
    ):
        """
        Args:
            subject: The general subject area.
            specialization: Specific sub-field.
            keywords: 3-5 core keywords.
            education: User's highest qualification (Master's, PhD).
            course: Specific course name.
            scope_work: Optional scope of work.
        """
        fields = {
            "subject": subject,
            "specialization": specialization,
            "keywords": keywords,
            "education": education,
            "course": course,
            "scope_work": scope_work
        }
        msg = "I've filled in your scientific validation details. Shall we proceed to generate the Tier-I titles?"
        return await self._publish_to_ui("fill_scientific_title_form", {"fields": fields}, msg)

    @llm.function_tool(description="Generate the 5 Tier-I base titles for Scientific Validation. Call this after the form details are filled.")
    async def generate_scientific_tier1(self):
        """Triggers the Phase 1: Tier-I title generation."""
        msg = "Initiating Tier-I title generation. I'm crafting 5 base titles for your research context..."
        return await self._publish_to_ui("generate_scientific_tier1", {}, msg)

    @llm.function_tool(description="Confirm and proceed to the next phase of the Scientific Validation (e.g. Phase 2, Phase 3, Phase 4, or Phase 5). Use when the user says 'continue', 'next phase', 'proceed', or 'yes'.")
    async def scientific_continue_to_next_phase(self):
        """
        Triggers the transition to the next stage of the 5-phase scientific audit.
        """
        return await self._publish_to_ui("scientific_next_phase", {}, "Proceeding to the next phase of scientific validation.")

    @llm.function_tool(description="Download the final scientific research report (e.g. from Phase 5).")
    async def download_scientific_report(self):
        """Triggers the download of the comprehensive scientific validation report."""
        return await self._publish_to_ui("download_report", {"type": "scientific_title"}, "Preparing your comprehensive scientific validation report for download.")


