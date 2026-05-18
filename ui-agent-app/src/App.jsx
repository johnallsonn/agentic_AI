import React, { useState, useEffect, useRef } from 'react';
import {
  LiveKitRoom,
  useDataChannel,
  RoomAudioRenderer,
  useRoomContext
} from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import {
  LayoutDashboard,
  Search,
  Type,
  BookOpen,
  GitBranch,
  FileText,
  Mail,
  Mic,
  MicOff,
  Plus,
  Info,
  ChevronDown,
  Sparkles,
  ExternalLink,
  Download,
  RefreshCw,
  FileDown,
  Check,
  CheckCircle,
  Trash2,
  Target,
  Zap,
  Pin,
  FileUp,
  Upload,
  List,
  Link2,
  Brain,
  BarChart2,
  CheckSquare,
  Table,
  Lightbulb,
  ShieldCheck,
  ChevronRight,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import CitationGenerator from './CitationGenerator';
import ScientificTitleGenerator from './ScientificTitleGenerator';
import ResearchMethodology from './ResearchMethodology';
import ResearchIdeaGenerator from './ResearchIdeaGenerator';
import ThesisReview from './ThesisReview';

// --- AGENT INTERFACE ---
function StateBroadcaster({ page, loading, uploadedPapers, workspaceInitialized }) {
  const { send } = useDataChannel('lk.ui_state');
  const prevLoading = React.useRef(loading);
  const prevIsUploading = React.useRef(false);

  useEffect(() => {
    if (!send) return;
    const interval = setInterval(() => {
      const isUploading = uploadedPapers.some(p => p.status === 'extracting');
      const state = {
        type: 'ui_state',
        page: page,
        is_analyzing: loading,
        is_uploading: isUploading,
        workspace_ready: workspaceInitialized,
        completedCount: uploadedPapers.filter(p => p.status === 'complete').length,
        totalCount: uploadedPapers.length
      };
      try {
        const encoder = new TextEncoder();
        send(encoder.encode(JSON.stringify(state)), { reliable: true });
      } catch (e) { }
    }, 3000);

    return () => clearInterval(interval);
  }, [page, loading, uploadedPapers, send, workspaceInitialized]);

  useEffect(() => {
    if (!send) return;
    const isUploadingNow = uploadedPapers.some(p => p.status === 'extracting');

    // Detect Upload START
    if (isUploadingNow && !prevIsUploading.current) {
      try {
        const encoder = new TextEncoder();
        send(encoder.encode(JSON.stringify({
          type: 'system_alert',
          message: 'I am uploading those papers for you now. Just a moment while I secure them.'
        })), { reliable: true });
      } catch (e) { }
    }
    prevIsUploading.current = isUploadingNow;

    // Detect Analysis FINISHED
    if (prevLoading.current && !loading) {
      try {
        const encoder = new TextEncoder();
        send(encoder.encode(JSON.stringify({
          type: 'system_alert',
          message: 'Process finished. The analysis is now available on the screen.'
        })), { reliable: true });
      } catch (e) { }
    }
    prevLoading.current = loading;
  }, [loading, uploadedPapers, send]);

  useEffect(() => {
    const handleVoiceAlert = (e) => {
      if (!send) return;
      try {
        const encoder = new TextEncoder();
        send(encoder.encode(JSON.stringify({
          type: 'system_alert',
          message: e.detail
        })), { reliable: true });
      } catch (err) { }
    };

    window.addEventListener('voice_alert', handleVoiceAlert);
    return () => window.removeEventListener('voice_alert', handleVoiceAlert);
  }, [send]);

  return null;
}

function AgentProxy({ onCommand, onTranscription }) {
  const room = useRoomContext();
  const onCommandRef = React.useRef(onCommand);
  const onTranscriptionRef = React.useRef(onTranscription);

  React.useEffect(() => { onCommandRef.current = onCommand; }, [onCommand]);
  React.useEffect(() => { onTranscriptionRef.current = onTranscription; }, [onTranscription]);

  React.useEffect(() => {
    if (!room) return;

    const handleData = (payload, participant, kind, topic) => {
      try {
        const text = new TextDecoder().decode(payload);
        const data = JSON.parse(text);

        console.log(`[DATA RECEIVED] Topic: ${topic}, Type: ${data.type}`, data);

        if (topic === 'lk.transcription' || data.type === 'transcription') {
          if (onTranscriptionRef.current) {
            onTranscriptionRef.current(data.text, data.is_final);
          }
        } else if (topic === 'lk.ui_command' || data.type === 'ui_command') {
          if (onCommandRef.current) {
            onCommandRef.current(data.action, data.parameters, data.message);
          }
        }
      } catch (e) {
        console.error("Failed to parse incoming data:", e);
      }
    };

    room.on(RoomEvent.DataReceived, handleData);
    return () => {
      room.off(RoomEvent.DataReceived, handleData);
    };
  }, [room]);

  return null;
}

// --- DATA CONSTANTS ---
const metrics = [
  { id: 'formatted_citation', label: 'Citations' },
  { id: 'original_summary', label: 'Research Summary' },
  { id: 'key_findings', label: 'Key Findings' },
  { id: 'methodology', label: 'Methodology' },
  { id: 'novelty', label: 'Novelty' },
  { id: 'statistical_tools', label: 'Statistical Tools' },
  { id: 'data_source', label: 'Data Source' },
  { id: 'gaps', label: 'Research Gaps' },
  { id: 'objectives', label: 'Study Objectives' }
];

// --- MAIN DASHBOARD APP ---
export default function App() {
  const [page, setPage] = useState('dashboard');
  const [lkToken, setLkToken] = useState(null);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("");
  const [loadingSublabel, setLoadingSublabel] = useState("");

  // 1. Research Area State
  const [researchData, setResearchData] = useState({
    qualification: '', specialization: '', interests: [], currentInterest: '', career_goals: ''
  });
  const [highlightQualification, setHighlightQualification] = useState(false);
  const [researchResult, setResearchResult] = useState('');

  // 2. Title Generator State
  const [titleData, setTitleData] = useState({
    education: '', course: '', areaOfInterest: '', domain: '', keywords: [], currentKeyword: '', scopeOfWork: ''
  });
  const [genPath, setGenPath] = useState('instant');
  const [paperResults, setPaperResults] = useState(null);
  const [selectedPapers, setSelectedPapers] = useState([]);
  const fileInputRef = React.useRef(null);
  const [titleResults, setTitleResults] = useState(null);
  const [analysisResults, setAnalysisResults] = useState(null);
  const [proposedTitles, setProposedTitles] = useState(null);
  const [workspaceInitialized, setWorkspaceInitialized] = useState(false);
  const [uploadedPapers, setUploadedPapers] = useState([]);
  const uploadedPapersRef = useRef(uploadedPapers);

  useEffect(() => {
    uploadedPapersRef.current = uploadedPapers;
  }, [uploadedPapers]);
  const [lrStep, setLrStep] = useState(1);
  const [litReviewSearchType, setLitReviewSearchType] = useState('deep');
  const [lrSearchData, setLrSearchData] = useState({
    subject: '', specialization: '', keywords: [], currentKeyword: '', topic: ''
  });
  const [lrSearchResults, setLrSearchResults] = useState(null);
  const [lrExpandedAbstracts, setLrExpandedAbstracts] = useState([]);
  const [lrSelectedResults, setLrSelectedResults] = useState([]);

  const [selectedTitles, setSelectedTitles] = useState([]);
  const [improvingIndex, setImprovingIndex] = useState(null);
  const [improveFeedback, setImproveFeedback] = useState('');
  const [improvedTitles, setImprovedTitles] = useState({});
  const [improvingLoading, setImprovingLoading] = useState(false);
  const [viewingOriginal, setViewingOriginal] = useState(new Set());
  const [liveTranscript, setLiveTranscript] = useState('');
  const [expandedPaper, setExpandedPaper] = useState(null);

  const voiceUploadInputRef = React.useRef(null);
  const voiceFileInputRef = React.useRef(null);
  const [litReviewMode, setLitReviewMode] = useState('choice'); // 'choice', 'single', 'multiple'
  const [analysisViewMode, setAnalysisViewMode] = useState('papers'); // 'papers', 'summary'
  const [selectedMetrics, setSelectedMetrics] = useState(['original_summary', 'key_findings', 'methodology']);
  const [showColumnDropdown, setShowColumnDropdown] = useState(false);
  const [globalSynthesis, setGlobalSynthesis] = useState({
    narrative: null,
    methodology: null,
    loading: false
  });

  // 3. DOI Finder State
  const [doiQuery, setDoiQuery] = useState('');
  const [doiResult, setDoiResult] = useState(null);
  const [doiResults, setDoiResults] = useState([]);
  const [doiHistory, setDoiHistory] = useState([]);

  // 4. Scientific Title (Validation) State
  const [scientificStep, setScientificStep] = useState(1); // 1: Title Gen, 2: LR, 3: Validation
  const [scientificTitleAnchor, setScientificTitleAnchor] = useState(null);
  const [scientificTitleTable, setScientificTitleTable] = useState(null);
  const [scientificTitleRefinedTitles, setScientificTitleRefinedTitles] = useState(null);
  const [scientificTitleScientificScores, setScientificTitleScientificScores] = useState(null);
  const [scientificTitlePatentScores, setScientificTitlePatentScores] = useState(null);
  const [scientificTitleValidatedGaps, setScientificTitleValidatedGaps] = useState([]);
  const [titleInput, setTitleInput] = useState('');

  // Scientific Title Generator – INDEPENDENT state (never shares with title_generator)
  const [sciGenMode, setSciGenMode] = useState(null); // null | 'instant' | 'advanced' | 'upload'
  const [sciGenPath, setSciGenPath] = useState('inputs'); // 'inputs' | 'simple_search' | 'advanced_deep' | 'single_upload' | 'multi_upload'
  const [sciTitleData, setSciTitleData] = useState({
    education: '', course: '', subject: '', title: '', specialization: '', keywords: [], currentKeyword: '', scopeOfWork: ''
  });
  const [sciPaperResults, setSciPaperResults] = useState(null);
  const [sciSelectedPapers, setSciSelectedPapers] = useState([]);
  const [sciTitleResults, setSciTitleResults] = useState(null);
  const [sciSelectedTitles, setSciSelectedTitles] = useState([]);
  const [sciImprovingIndex, setSciImprovingIndex] = useState(null);
  const [sciImproveFeedback, setSciImproveFeedback] = useState('');
  const [sciImprovedTitles, setSciImprovedTitles] = useState({});
  const [sciViewingOriginal, setSciViewingOriginal] = useState(new Set());
  const [sciOriginalTitleResults, setSciOriginalTitleResults] = useState(null);
  const [sciImprovedTitleSet, setSciImprovedTitleSet] = useState(null);
  const [sciIsBulkView, setSciIsBulkView] = useState(false);
  const [sciViewingBulkOriginal, setSciViewingBulkOriginal] = useState(false);
  const sciFileInputRef = React.useRef(null);


  const doiFileInputRef = React.useRef(null);

  const extractAfter = (text, keywords) => {
    const lowerText = text.toLowerCase();
    for (const kw of keywords) {
      const idx = lowerText.indexOf(kw.toLowerCase());
      if (idx !== -1) {
        return text.substring(idx + kw.length).trim();
      }
    }
    return null;
  };

  // --- LOGGING ---
  const addLog = (type, message) => {
    setLogs(prev => [...prev.slice(-4), { type, message, time: new Date().toLocaleTimeString() }]);

    // SYNC logs with the Voice Agent
    if (type === 'system' || type === 'agent') {
      window.dispatchEvent(new CustomEvent('voice_alert', { detail: message }));
    }
  };

  const find_list_in_obj = (obj) => {
    if (!obj) return [];
    if (Array.isArray(obj)) return obj;
    const searchKeys = ['enhanced_titles', 'research_titles', 'titles', 'proposals', 'results', 'result', 'data', 'papers'];
    for (const key of searchKeys) {
      if (obj[key] && Array.isArray(obj[key])) return obj[key];
      if (obj[key] && typeof obj[key] === 'object') {
        const nested = find_list_in_obj(obj[key]);
        if (nested && nested.length > 0) return nested;
      }
    }
    // Fallback: find any array
    for (const val of Object.values(obj)) {
      if (Array.isArray(val) && val.length > 0) return val;
    }
    return [];
  };

  const formatSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // --- REAL-TIME VOICE TRANSCRIPTION → FORM FILL ---
  const handleTranscription = (text, isFinal) => {
    if (!text) return;
    const lowerText = text.toLowerCase();
    console.log("Transcription:", lowerText); // Debugging

    // --- PAGE-AWARE FORM FILLING ---
    if (page === 'research_area') {
      // Qualification (Research Area)
      if (lowerText.includes("master's") || lowerText.includes("masters") || lowerText.includes("master degree")) {
        setResearchData(prev => ({ ...prev, qualification: "Master's" }));
        setHighlightQualification(true);
        if (isFinal) addLog('system', "Research Profile: Qualification set to Master's");
        setTimeout(() => setHighlightQualification(false), 2000);
      } else if (lowerText.includes("phd") || lowerText.includes("p h d") || lowerText.includes("doctorate")) {
        setResearchData(prev => ({ ...prev, qualification: "PhD" }));
        setHighlightQualification(true);
        if (isFinal) addLog('system', "Research Profile: Qualification set to PhD");
        setTimeout(() => setHighlightQualification(false), 2000);
      }

      // Specialization (Research Area)
      const spec = extractAfter(text, ['specialization is', 'specializing in', 'my field is', 'my expertise is']);
      if (spec && spec.trim().length > 0) {
        setResearchData(prev => ({ ...prev, specialization: spec.trim() }));
        if (isFinal) addLog('system', `Research Profile: Specialization set to ${spec}`);
      }
    }

    if (page === 'title_generator') {
      // Education (Title Generator)
      if (lowerText.includes("master's") || lowerText.includes("masters") || lowerText.includes("master degree")) {
        setTitleData(prev => ({ ...prev, education: "Master's" }));
        if (isFinal) addLog('system', "Title Generator: Education set to Master's");
      } else if (lowerText.includes("phd") || lowerText.includes("p h d") || lowerText.includes("doctorate")) {
        setTitleData(prev => ({ ...prev, education: "PhD" }));
        if (isFinal) addLog('system', "Title Generator: Education set to PhD");
      }

      // Course (Title Generator)
      const course = extractAfter(text, ['course is', 'my course is', 'studying', 'studying in', 'enrolled in', 'pursuing']);
      if (course) setTitleData(prev => ({ ...prev, course }));

      // Area of Interest (Title Generator) - Maps to subject in backend
      const area = extractAfter(text, ['area of interest is', 'interest is', 'my interest is', 'interest', 'subject is', 'my subject', 'my topic is', 'researching on']);
      if (area && area.trim().length > 0) {
        setTitleData(prev => ({ ...prev, areaOfInterest: area.trim() }));
      }

      // Domain (Title Generator) - Maps to specialization in backend
      const domainVal = extractAfter(text, ['specialization is', 'specializing in', 'domain is', 'my domain']);
      if (domainVal) {
        const lowerDom = domainVal.toLowerCase();
        if (lowerDom.includes("science") || lowerDom.includes("technology")) {
          setTitleData(prev => ({ ...prev, domain: "Science & Technology" }));
        } else if (lowerDom.includes("medical") || lowerDom.includes("health")) {
          setTitleData(prev => ({ ...prev, domain: "Medical & Health" }));
        } else if (lowerDom.includes("social")) {
          setTitleData(prev => ({ ...prev, domain: "Social Sciences" }));
        } else if (lowerDom.includes("arts") || lowerDom.includes("humanities")) {
          setTitleData(prev => ({ ...prev, domain: "Arts & Humanities" }));
        } else if (lowerDom.includes("business") || lowerDom.includes("management")) {
          setTitleData(prev => ({ ...prev, domain: "Business & Management" }));
        } else {
          setTitleData(prev => ({ ...prev, domain: domainVal }));
        }
      }
    }

    // Research Interests (Research Area)
    const interest = extractAfter(text, ['add interest', 'i am interested in', 'research interest is', 'add topic']);
    if (interest && isFinal && interest.trim().length > 0) {
      setResearchData(prev => ({ ...prev, interests: [...prev.interests, interest.trim()] }));
      addLog('system', `Added interest: ${interest.trim()}`);
    }

    // Show live transcript in UI for real‑time feedback
    setLiveTranscript(text);

    // If final, log the transcription and reset live view
    if (isFinal) {
      addLog('user', text);
      setLiveTranscript('');
    }


    if (page === 'research_area') {
      const goals = extractAfter(text, ['career goal is', 'my goal is', 'future goal', 'i want to']);
      if (goals) setResearchData(prev => ({ ...prev, career_goals: goals }));
    }

    if (page === 'title_generator') {
      // Scope
      const scope = extractAfter(text, ['scope is', 'scope of work', 'focusing on', 'scope of research']);
      if (scope) setTitleData(prev => ({ ...prev, scopeOfWork: scope }));

      // Keywords
      const kw = extractAfter(text, ['keywords are', 'keywords', 'key words', 'key terms']);
      if (kw) {
        const list = kw.split(/[;,]/).map(k => k.trim()).filter(Boolean);
        if (list.length) {
          setTitleData(prev => ({ ...prev, keywords: list }));
        }
      }
    }
  };

  // --- VOICE CONNECTION ---
  const connectToVoice = async () => {
    if (isVoiceActive) {
      setIsVoiceActive(false);
      setLkToken(null);
      return;
    }
    try {
      const resp = await fetch('/api/get-token?roomName=research-room&participantName=user');
      const data = await resp.json();
      setLkToken(data.token);
      setIsVoiceActive(true);
      addLog('system', 'Voice AI initialized');
    } catch (e) {
      addLog('system', 'Connection failed');
    }
  };

  // --- AGENT ACTIONS ---
  const handleAgentAction = (action, params, message) => {
    if (message && action !== 'set_processing_state') addLog('agent', message);

    switch (action) {
      case 'navigate_page':
        const target = params.target_page.toLowerCase().replace(/ /g, '_');
        if (target === 'dashboard' || target === 'home') setPage('dashboard');
        else if (target.includes('methodology')) {
          if (page === 'scientific_title') {
            addLog('system', "Navigation to Methodology blocked to preserve your Scientific Validation progress.");
          } else {
            setPage('research_methodology');
          }
        }
        else if (target.includes('research_area') || (target.includes('research') && !target.includes('idea'))) setPage('research_area');
        else if (target === 'scientific_title' || target === 'scientific_validation') {
          setPage('scientific_title');
          setScientificStep(1);
          setSciGenMode(null);
          setSciGenPath('inputs');
          setSciTitleResults(null);
          setSciPaperResults(null);
          setSciSelectedPapers([]);
        }
        else if (target.includes('title')) setPage('title_generator');
        else if (target.includes('literature') || target.includes('lr') || ((target.includes('single') || target.includes('upload')) && !target.includes('idea'))) {
          setPage('literature_review');
          if (target.includes('single')) {
            setLitReviewMode('single');
            setLrStep(3);
          } else if (target.includes('multiple') || target.includes('batch')) {
            setLitReviewMode('multiple');
            setLrStep(3);
          } else if (target.includes('discovery') || target.includes('search')) {
            setLitReviewMode('choice');
            setLrStep(1);
          } else if (target.includes('consolidated') || target.includes('synthesis')) {
            setAnalysisViewMode('synthesis');
            handleFullSynthesis();
          } else if (target.includes('upload')) {
            setLitReviewMode('upload_choice');
            setLrStep(1);
          }
        }
        else if (target.includes('research_idea') || target.includes('idea')) {
          setPage('research_idea');
          if (target.includes('upload')) {
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent('research_idea_action', { detail: { action: 'set_research_idea_mode', params: { mode: 'upload' } } }));
            }, 250);
          } else if (target.includes('deep')) {
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent('research_idea_action', { detail: { action: 'set_research_idea_mode', params: { mode: 'deep' } } }));
            }, 250);
          }
        }
        else if (target.includes('doi')) {
          setPage('doi_finder');
        }
        else if (target.includes('citation')) {
          setPage('citation_generator');
        }
        else if (target.includes('thesis')) {
          setPage('thesis_analyzer');
        }
        break;

      case 'scientific_next_phase':
        if (genPath === 'scientific_title_phase2_complete') handleGenerateTier2Titles();
        else if (genPath === 'scientific_title_phase3_complete') handleRunScientificScoring();
        else if (genPath === 'scientific_title_phase4_complete') handleRunPatentValidation();
        else addLog('agent', "I don't see a pending phase to continue. We might need to complete the current analysis first.");
        break;

      case 'search_doi_by_title':
        setPage('doi_finder');
        if (params.title) {
          setDoiQuery(params.title);
          // Wait briefly for state to update then search
          setTimeout(() => handleDoiLookup('title'), 100);
        }
        break;

      case 'set_doi_query':
        setPage('doi_finder');
        if (params.query) setDoiQuery(params.query);
        break;

      case 'scroll_page':
        const amount = params.amount || 500;
        const mainEl = document.querySelector('main');
        if (mainEl) {
          mainEl.scrollBy({ top: params.direction === 'up' ? -amount : amount, behavior: 'smooth' });
        }
        break;

      case 'submit_research_form':
        submitResearch();
        break;

      case 'set_research_idea_mode':
      case 'upload_research_idea_papers':
      case 'start_idea_extraction':
      case 'generate_research_ideas':
      case 'select_research_idea':
      case 'submit_idea_subject':
      case 'generate_idea_flowchart':
        setPage('research_idea');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('research_idea_action', { detail: { action, params } }));
        }, 250);
        break;

      case 'set_citation_url':
      case 'set_citation_style':
      case 'set_citation_publisher':
      case 'set_citation_input_type':
      case 'generate_citation':
      case 'finalize_citation':
      case 'convert_citation_style':
        setPage('citation_generator');
        setTimeout(() => {
          const detail = params.url || params.style || params.publisher || params.type || params.mode || params;
          window.dispatchEvent(new CustomEvent(action, { detail }));
        }, 250);
        break;

      case 'display_direct_titles':
      case 'display_improved_titles':
        setPage('title_generator');
        setPaperResults(null);

        let extractedTitles = [];
        if (params.result) {
          const res = params.result;
          let list = res.results?.research_titles || res.result?.research_titles || res.research_titles || res.titles || res.result?.titles || res.proposed_titles || res.proposals || res.results || res.result;

          if (!list || !Array.isArray(list)) {
            const firstArray = Object.values(res).find(val => Array.isArray(val));
            if (firstArray) list = firstArray;
          }
          if (!list && Array.isArray(res)) list = res;

          if (Array.isArray(list)) {
            extractedTitles = list.map(t => {
              if (typeof t === 'string') return { title: t };
              if (typeof t === 'object' && t !== null) {
                return { ...t, title: t.title || t.Title || t.text || t.name };
              }
              return { title: String(t) };
            });
          }
        }
        setTitleResults(extractedTitles);
        setLoading(false);
        break;

      case 'set_generation_path':
        if (page === 'scientific_title') {
          // If we are on scientific page, map these to the scientific sub-paths
          if (['instant', 'advanced', 'upload'].includes(params.path)) setSciGenMode(params.path);
          else setSciGenPath(params.path);
        } else {
          setPage('title_generator');
          setGenPath(params.path);
        }
        break;

      case 'set_scientific_title_mode':
        setPage('scientific_title');
        setScientificStep(1);
        setSciGenMode(params.mode);
        setSciGenPath('inputs');
        break;

      case 'set_scientific_title_path':
        setPage('scientific_title');
        setScientificStep(1);
        setSciGenPath(params.path);
        break;

      case 'run_thesis_audit':
        setPage('thesis_analyzer');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('run_thesis_audit', { detail: params }));
        }, 250);
        break;

      case 'fill_scientific_title_form':
        setPage('scientific_title');
        setScientificStep(1);
        setSciGenMode('instant');
        if (params.fields) {
          setSciTitleData(prev => ({
            ...prev,
            education: params.fields.education || prev.education,
            course: params.fields.course || prev.course,
            subject: params.fields.subject || prev.subject,
            specialization: params.fields.specialization || prev.specialization,
            keywords: params.fields.keywords || prev.keywords,
            scopeOfWork: params.fields.scope_work || prev.scopeOfWork
          }));
        }
        break;

      case 'update_research_field': {
        const { field_name, value } = params;
        const normalizedField = field_name.toLowerCase().replace(/ /g, '_');

        if (page === 'scientific_title') {
          setSciTitleData(prev => {
            const next = { ...prev };
            if (normalizedField === 'subject') next.subject = value;
            else if (normalizedField === 'title') next.title = value;
            else if (normalizedField === 'specialization') next.specialization = value;
            else if (normalizedField === 'qualification' || normalizedField === 'education') next.education = value;
            else if (normalizedField === 'course') next.course = value;
            else if (normalizedField === 'scope_of_work' || normalizedField === 'scope') next.scopeOfWork = value;
            else if (normalizedField === 'keywords') next.keywords = value.split(/[;,]/).map(k => k.trim()).filter(Boolean);
            return next;
          });
        } else if (page === 'title_generator') {
          setTitleData(prev => {
            const next = { ...prev };
            if (normalizedField === 'subject' || normalizedField === 'area_of_interest') next.areaOfInterest = value;
            else if (normalizedField === 'specialization' || normalizedField === 'domain') next.domain = value;
            else if (normalizedField === 'qualification' || normalizedField === 'education') next.education = value;
            else if (normalizedField === 'course') next.course = value;
            else if (normalizedField === 'scope_of_work' || normalizedField === 'scope') next.scopeOfWork = value;
            else if (normalizedField === 'keywords') next.keywords = value.split(/[;,]/).map(k => k.trim()).filter(Boolean);
            return next;
          });
        }
        break;
      }

      case 'set_processing_state':
        setLoading(params.is_loading);
        if (params.label) {
          setLoadingLabel(params.label === "Generating..." ? "Gathering Research" : params.label);
          setLoadingSublabel("Please wait while our AI refines the results for you.");
        }
        break;

      case 'display_paper_search_results':
        const searchPapers = params.search_results.papers || params.search_results.results || [];
        setPaperResults(searchPapers);
        setGenPath('results_list');
        setLoading(false);
        break;

      case 'display_paper_analysis':
        setAnalysisResults(params.analysis || []);
        setProposedTitles(params.research_titles || []);
        setGenPath('results_analysis');
        setLoading(false);
        break;

      case 'display_titles':
        if (page !== 'scientific_title') setPage('title_generator');
        setTitleResults(params.titles);
        setLoading(false);
        break;

      case 'display_research_recommendations':
        setPage('research_area');
        setResearchResult(params.recommendations);
        setLoading(false);
        break;

      case 'fill_research_form':
        setPage('research_area');
        setResearchData(prev => ({
          ...prev,
          ...params.fields,
          interests: params.fields?.interests ? params.fields.interests.split(',').map(i => i.trim()) : prev.interests
        }));
        break;

      case 'update_research_field':
        if (page === 'title_generator' || page === 'scientific_title') {
          setTitleData(prev => {
            if (params.field_name === 'subject' || params.field_name === 'areaOfInterest')
              return { ...prev, areaOfInterest: params.value };
            if (params.field_name === 'specialization' || params.field_name === 'domain')
              return { ...prev, domain: params.value };
            if (params.field_name === 'keywords')
              return { ...prev, keywords: Array.isArray(params.value) ? params.value : params.value.split(',').map(s => s.trim()) };
            return { ...prev, [params.field_name]: params.value };
          });
        } else if (page === 'literature_review') {
          setLrSearchData(prev => {
            if (params.field_name === 'keywords') {
              return { ...prev, keywords: Array.isArray(params.value) ? params.value : params.value.split(',').map(s => s.trim()) };
            }
            if (params.field_name === 'topic' || params.field_name === 'title') {
              return { ...prev, topic: params.value };
            }
            if (params.field_name === 'subject') {
              return { ...prev, subject: params.value };
            }
            return { ...prev, [params.field_name]: params.value };
          });
        } else if (page === 'research_idea') {
          window.dispatchEvent(new CustomEvent('research_idea_action', { detail: { action: 'update_research_field', params } }));
        } else {
          setPage('research_area');
          if (params.field_name === 'interests') {
            setResearchData(prev => ({ ...prev, interests: [...prev.interests, params.value] }));
          } else {
            setResearchData(prev => ({ ...prev, [params.field_name]: params.value }));
          }
        }
        break;

      case 'reset_research_form':
      case 'reset_form':
        setResearchData({ qualification: '', specialization: '', interests: [], currentInterest: '', career_goals: '' });
        setResearchResult('');
        setTitleData({ education: '', course: '', areaOfInterest: '', domain: '', keywords: [], currentKeyword: '', scopeOfWork: '' });
        setTitleResults(null);
        setPaperResults(null);
        setLoading(false);
        break;

      case 'fill_title_form':
        if (page !== 'scientific_title') setPage('title_generator');
        setTitleData(prev => ({
          ...prev,
          education: params.fields?.highest_qualification || prev.education,
          course: params.fields?.course || prev.course,
          areaOfInterest: params.fields?.subject || prev.areaOfInterest,
          domain: params.fields?.specialization || prev.domain,
          keywords: params.fields?.keywords || prev.keywords,
          scopeOfWork: params.fields?.scope_work || prev.scopeOfWork
        }));
        break;

      case 'select_research_papers': {
        const ids = params.identifiers || [];

        if (page === 'literature_review') {
          if (!lrSearchResults || lrSearchResults.length === 0) break;
          const wordMap = {
            first: 0, second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, eighth: 7, ninth: 8, tenth: 9,
            '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4,
            one: 0, two: 1, three: 2, four: 3, five: 4, six: 5, seven: 6, eight: 7, nine: 8, ten: 9
          };

          setLrSelectedResults(prev => {
            const next = new Set(prev);
            const added = [];
            const removed = [];

            ids.forEach(id => {
              const lowerId = String(id).toLowerCase().trim();
              let matchedIdx = -1;

              // 1. Check direct wordMap match
              if (wordMap[lowerId] !== undefined) {
                matchedIdx = wordMap[lowerId];
              }
              // 2. Check if the string contains any word from the wordMap (e.g., "the first paper")
              else {
                const words = lowerId.split(/\s+/);
                for (const word of words) {
                  if (wordMap[word] !== undefined) {
                    matchedIdx = wordMap[word];
                    break;
                  }
                }
              }

              // 3. Check for direct number
              if (matchedIdx === -1 && !isNaN(parseInt(lowerId))) {
                matchedIdx = parseInt(lowerId) - 1;
              }

              // 4. Fallback to title search
              if (matchedIdx === -1) {
                matchedIdx = lrSearchResults.findIndex(p => (p.title || "").toLowerCase().includes(lowerId));
              }

              if (matchedIdx !== -1 && matchedIdx < lrSearchResults.length) {
                if (next.has(matchedIdx)) {
                  next.delete(matchedIdx);
                  removed.push(lrSearchResults[matchedIdx].title || `Paper ${matchedIdx + 1}`);
                } else {
                  next.add(matchedIdx);
                  added.push(lrSearchResults[matchedIdx].title || `Paper ${matchedIdx + 1}`);
                }
              }
            });

            if (added.length > 0) addLog('agent', `Selected: ${added.join(', ')}`);
            if (removed.length > 0) addLog('agent', `Deselected: ${removed.join(', ')}`);

            return Array.from(next);
          });
        } else if (page === 'research_idea') {
          window.dispatchEvent(new CustomEvent('research_idea_action', { detail: { action: 'select_research_papers', params } }));
        } else {
          if (page !== 'scientific_title') setPage('title_generator');
          if (!paperResults || paperResults.length === 0) break;
          ids.forEach(id => {
            const lowerId = String(id).toLowerCase();
            let matchedIdx = -1;
            if (lowerId.includes('first') || lowerId === '1') matchedIdx = 0;
            else if (lowerId.includes('second') || lowerId === '2') matchedIdx = 1;
            else if (lowerId.includes('third') || lowerId === '3') matchedIdx = 2;
            else if (lowerId.includes('fourth') || lowerId === '4') matchedIdx = 3;
            else if (lowerId.includes('fifth') || lowerId === '5') matchedIdx = 4;
            else matchedIdx = paperResults.findIndex(p => (p.title || "").toLowerCase().includes(lowerId));

            if (matchedIdx !== -1 && matchedIdx < paperResults.length) {
              togglePaper(matchedIdx);
            }
          });
        }
        break;
      }

      case 'add_papers_to_review':
        if (page === 'literature_review' && lrSelectedResults.length > 0) {
          addPapersToReview();
        } else {
          addLog('agent', "Please select some papers from the search results first.");
        }
        break;

      case 'generate_instant_titles':
        if (page !== 'scientific_title') setPage('title_generator');
        handleGenerate('instant', params);
        break;

      case 'run_simple_search':
        if (page === 'research_methodology') {
          window.dispatchEvent(new CustomEvent('run_methodology_search', { detail: { ...params, search_mode: 'simple' } }));
        } else {
          if (page !== 'scientific_title') setPage('title_generator');
          handleGenerate('advanced_simple', params);
        }
        break;

      case 'run_deep_search':
        if (page === 'research_methodology') {
          window.dispatchEvent(new CustomEvent('run_methodology_search', { detail: { ...params, search_mode: 'deep' } }));
        } else {
          if (page !== 'scientific_title') setPage('title_generator');
          handleGenerate('advanced_deep', params);
        }
        break;

      case 'run_methodology_search':
        if (page === 'research_idea') {
          window.dispatchEvent(new CustomEvent('research_idea_action', { detail: { action: 'run_methodology_search', params } }));
        } else if (page === 'scientific_title') {
          // Failsafe: if AI calls methodology search while in scientific flow, redirect to scientific search
          handleGenerate(params.search_mode === 'deep' ? 'advanced_deep' : 'advanced_simple', params);
        } else {
          setPage('research_methodology');
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('run_methodology_search', { detail: params }));
          }, 250);
        }
        break;

      case 'run_paper_analysis':
        if (page !== 'scientific_title') setPage('title_generator');
        analyzePapers();
        break;

      case 'run_title_synthesis':
        if (page !== 'scientific_title') setPage('title_generator');
        generateFinalTitles();
        break;

      case 'toggle_title_selection':
        const titleIdx = parseInt(params.index);
        if (!isNaN(titleIdx)) toggleTitleSelection(titleIdx);
        break;

      case 'select_research_titles': {
        // Accepts indices (0-based or 1-based) or position words like 'first','second'...
        if (page !== 'scientific_title') setPage('title_generator');
        const list = (titleResults || proposedTitles) || [];
        const wordMap = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4 };
        const toSelect = [];
        (params.indices || []).forEach(raw => {
          const lower = String(raw).toLowerCase().trim();
          const fromWord = wordMap[lower];
          if (fromWord !== undefined) { toSelect.push(fromWord); return; }
          const n = parseInt(raw);
          if (!isNaN(n)) { toSelect.push(n > 0 ? n - 1 : n); } // convert 1-based to 0-based
        });
        const validIndices = toSelect.filter(i => i >= 0 && i < list.length);
        if (validIndices.length > 0) setSelectedTitles(validIndices);
        break;
      }

      case 'generate_from_selected_titles':
        if (page !== 'scientific_title') setPage('title_generator');
        handleGenerateFromSelections();
        break;

      case 'show_improvement_ui':
        if (page !== 'scientific_title') setPage('title_generator');
        const iShow = parseInt(params.index);
        if (!isNaN(iShow)) {
          setImprovingIndex(iShow);
          setTimeout(() => {
            const card = document.querySelector(`.glass-card:nth-child(${iShow + 2})`);
            if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100);
        }
        break;

      case 'improve_research_title':
        const iImp1 = parseInt(params.index);
        if (!isNaN(iImp1)) {
          if (page === 'scientific_title') {
            handleSciImproveTitle(iImp1, params.feedback);
          } else {
            setPage('title_generator');
            handleImproveTitle(iImp1, params.feedback);
          }
        }
        break;

      case 'view_original_title': {
        const iOrig = parseInt(params.index);
        if (!isNaN(iOrig)) {
          // Add to viewingOriginal set → shows original, keeps improved data intact
          setViewingOriginal(prev => { const n = new Set(prev); n.add(iOrig); return n; });
        }
        break;
      }

      case 'view_improved_title': {
        const iImp2 = parseInt(params.index);
        if (!isNaN(iImp2)) {
          // Remove from viewingOriginal set → shows improved version
          setViewingOriginal(prev => { const n = new Set(prev); n.delete(iImp2); return n; });
        }
        break;
      }

      case 'create_user_folder':
        setPage('literature_review');
        fetch('/api/create-user-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params)
        })
          .then(res => res.json())
          .then(data => {
            if (data.message && !data.error) {
              addLog('system', `Secure workspace ready: ${data.message}`);
              setWorkspaceInitialized(true);
            } else {
              addLog('agent', `Failed to initialize folder: ${data.error || data.message || "Unknown error"}`);
            }
          })
          .catch(err => addLog('system', `Workspace Error: ${err.message}`));
        break;

      case 'close_file_picker':
        break;

      // --- Scientific Title (Validation) Cases ---
      case 'select_anchor_title':
        setPage('scientific_title');
        setScientificStep(3);
        const aIdx = parseInt(params.index);
        if (!isNaN(aIdx)) {
          // Handle 1-based from voice AI
          handleSelectAnchorTitle(aIdx > 0 ? aIdx - 1 : aIdx);
        }
        break;

      case 'scientific_next_phase':
        if (page === 'scientific_title' && scientificStep >= 3) {
          // Transition logic for 5-phase audit
          if (!sciPaperResults) handleRunScientificLitAnalysis();
          else if (!sciTier2Results) handleGenerateTier2Titles();
          else if (!sciScoringResults) handleRunScientificScoring();
          else if (!sciPatentResults) handleRunPatentValidation();
        }
        break;

      case 'run_scientific_lit_analysis':
        setPage('scientific_title');
        setScientificStep(3);
        handleRunScientificLitAnalysis();
        break;

      case 'generate_tier2_titles':
        setPage('scientific_title');
        setScientificStep(3);
        handleGenerateTier2Titles();
        break;

      case 'run_scientific_scoring':
        setPage('scientific_title');
        setScientificStep(3);
        handleRunScientificScoring();
        break;

      case 'run_patent_validation':
        setPage('scientific_title');
        setScientificStep(3);
        handleRunPatentValidation();
        break;

      case 'download_report':
        handleDownloadReport(params.type);
        break;

      case 'native_upload_started':
        setPage('literature_review');
        setWorkspaceInitialized(true);
        addLog('system', 'Bypassing browser. Executing OS-native file picker...');
        break;

      case 'native_upload_complete':
        setPage('literature_review');
        setWorkspaceInitialized(true);
        const papersList = params.papers || [];

        // Ensure papers have unique IDs and a loading state
        const preparedPapers = papersList.map(p => ({
          id: Date.now() + Math.random(),
          title: p.title,
          s3_url: p.s3_url,
          size: p.size,
          status: 'ready'
        }));

        setUploadedPapers(prev => [...prev, ...preparedPapers]);
        addLog('system', `Native upload complete! ${papersList.length} files added.`);

        // Background Phase: Academic Title Extraction for each paper
        preparedPapers.forEach(async (paper) => {
          if (!paper.s3_url) return;
          try {
            const extractResponse = await fetch('/api/extract-title', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ urlLR: paper.s3_url })
            });
            const extractData = await extractResponse.json();
            if (extractResponse.ok && !extractData.error) {
              const academicTitle = extractData.results?.title || extractData.title;
              if (academicTitle) {
                setUploadedPapers(prev => prev.map(p => p.id === paper.id ? { ...p, title: academicTitle } : p));
                addLog('agent', `Refined Title for ${paper.title}: ${academicTitle}`);
              }
            }
          } catch (err) {
            console.error("Native title extraction error:", err);
          }
        });
        break;

      case 'view_summary':
      case 'expand_paper_summary': {
        const iden = String(params.index || params.identifier || '0').toLowerCase().trim();
        const kwMap = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, eighth: 7, ninth: 8, tenth: 9, '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4 };

        let paperIdx = -1;
        // Robust word matching
        for (const [key, val] of Object.entries(kwMap)) {
          if (iden.includes(key)) {
            paperIdx = val;
            break;
          }
        }

        if (page === 'research_methodology') {
          window.dispatchEvent(new CustomEvent('expand_paper_summary', { detail: { ...params, calculatedIndex: paperIdx } }));
        } else if (page === 'literature_review') {
          if (lrStep === 2 && lrSearchResults) {
            if (paperIdx === -1 && iden && iden !== '0') {
              const searchTokens = iden.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3);
              if (searchTokens.length > 0) {
                let bestMatchIdx = -1;
                let maxMatches = 0;
                lrSearchResults.forEach((p, idx) => {
                  const titleTokens = (p.title || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
                  const matches = searchTokens.filter(t => titleTokens.includes(t)).length;
                  if (matches > maxMatches) {
                    maxMatches = matches;
                    bestMatchIdx = idx;
                  }
                });
                if (bestMatchIdx !== -1) paperIdx = bestMatchIdx;
              } else {
                paperIdx = lrSearchResults.findIndex(p => (p.title || '').toLowerCase().includes(iden));
              }
            }
            if (paperIdx === -1) paperIdx = 0;
            if (lrSearchResults[paperIdx]) {
              setLrExpandedAbstracts(prev => prev.includes(paperIdx) ? prev.filter(i => i !== paperIdx) : [...prev, paperIdx]);
              addLog('agent', `I've toggled the abstract for ${lrSearchResults[paperIdx].title}.`);
            }
          } else {
            setAnalysisViewMode('papers');
            if (paperIdx === -1 && iden && iden !== '0') {
              const searchTokens = iden.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3);
              if (searchTokens.length > 0) {
                let bestMatchIdx = -1;
                let maxMatches = 0;
                uploadedPapers.forEach((p, idx) => {
                  const titleTokens = (p.title || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
                  const matches = searchTokens.filter(t => titleTokens.includes(t)).length;
                  if (matches > maxMatches) {
                    maxMatches = matches;
                    bestMatchIdx = idx;
                  }
                });
                if (bestMatchIdx !== -1) paperIdx = bestMatchIdx;
              } else {
                paperIdx = uploadedPapers.findIndex(p => (p.title || '').toLowerCase().includes(iden));
              }
            }
            if (paperIdx === -1) paperIdx = 0; // default to first

            if (uploadedPapers[paperIdx]) {
              const pID = uploadedPapers[paperIdx].id;
              setUploadedPapers(prev => prev.map(p => p.id === pID ? { ...p, showSummary: true, summaryGenerated: p.summaryGenerated || true } : p));
              addLog('agent', `I've expanded the analysis for ${uploadedPapers[paperIdx].title}.`);
            }
          }
        } else {
          if (paperIdx === -1 && iden && iden !== '0' && paperResults) {
            const found = paperResults.findIndex(p => (p.title || p.PaperTitle || '').toLowerCase().includes(iden));
            if (found !== -1) paperIdx = found;
          }
          if (paperIdx === -1) paperIdx = 0;

          if (paperResults && paperResults[paperIdx]) {
            setExpandedPaper(paperIdx);
            addLog('agent', `I've expanded the abstract for: "${paperResults[paperIdx].title || 'the selected paper'}".`);

            // Smooothly scroll the paper card into view
            setTimeout(() => {
              const cards = document.querySelectorAll('.glass-card');
              if (cards[paperIdx]) {
                cards[paperIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }, 100);
          }
        }


        break;
      }

      case 'open_link': {
        const iden = String(params.identifier || '1').toLowerCase();
        const kwMap = { first: 0, second: 1, third: 2, '1st': 0, '2nd': 1, '3rd': 2 };
        let idx = -1;
        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;

        if (page === 'research_methodology') {
          window.dispatchEvent(new CustomEvent('open_link', { detail: { ...params, calculatedIndex: idx } }));
        } else if (page === 'literature_review' && lrStep === 2 && lrSearchResults) {
          if (idx === -1 && iden !== '0') {
            const searchTokens = iden.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3);
            if (searchTokens.length > 0) {
              let bestMatchIdx = -1;
              let maxMatches = 0;
              lrSearchResults.forEach((p, i) => {
                const titleTokens = (p.title || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
                const matches = searchTokens.filter(t => titleTokens.includes(t)).length;
                if (matches > maxMatches) {
                  maxMatches = matches;
                  bestMatchIdx = i;
                }
              });
              if (bestMatchIdx !== -1) idx = bestMatchIdx;
            } else {
              idx = lrSearchResults.findIndex(p => (p.title || '').toLowerCase().includes(iden));
            }
          }
          if (idx === -1) idx = 0;
          if (lrSearchResults[idx]) {
            const url = lrSearchResults[idx].link || lrSearchResults[idx].url || '#';
            if (url !== '#') {
              window.open(url, '_blank', 'noopener,noreferrer');
              addLog('agent', `Opening the external link for: ${lrSearchResults[idx].title}.`);
            } else {
              addLog('system', "No external link available for this specific paper.");
            }
          }
        } else {
          if (idx === -1 && paperResults) idx = paperResults.findIndex(p => (p.title || '').toLowerCase().includes(iden));
          if (idx === -1) idx = 0; // Default to first

          if (paperResults && paperResults[idx]) {
            const url = paperResults[idx].link || paperResults[idx].url || '#';
            if (url !== '#') {
              window.open(url, '_blank', 'noopener,noreferrer');
              addLog('agent', `Opening the external link for: ${paperResults[idx].title}.`);
            } else {
              addLog('system', "No external link available for this specific paper.");
            }
          } else {
            addLog('system', "I couldn't find any search results to open a link from. Please run a search first.");
          }
        }
        break;
      }

      case 'view_uploaded_paper':

      case 'open_uploaded_paper': {
        const iden = String(params.identifier || '1').toLowerCase();
        const kwMap = { first: 0, second: 1, third: 2, '1st': 0, '2nd': 1, '3rd': 2 };
        let idx = 0;
        const currentPapers = uploadedPapersRef.current;
        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;
        else {
          idx = currentPapers.findIndex(p => p.title.toLowerCase().includes(iden));
        }
        if (currentPapers[idx]) {
          const u = currentPapers[idx];
          window.open(u.citation?.url || u.citation?.source_url || u.s3_url, '_blank');
          addLog('agent', `Opening ${u.title} for you.`);
        } else {
          addLog('system', `Could not find paper matching "${iden}".`);
        }
        break;
      }

      case 'download_uploaded_paper': {
        const iden = String(params.identifier || '1').toLowerCase();
        const kwMap = { first: 0, second: 1, third: 2, '1st': 0, '2nd': 1, '3rd': 2 };
        let idx = 0;
        const currentPapers = uploadedPapersRef.current;
        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;
        else {
          idx = currentPapers.findIndex(p => p.title.toLowerCase().includes(iden));
        }
        if (currentPapers[idx]) {
          downloadPaper(currentPapers[idx].s3_url, currentPapers[idx].title + '.pdf');
          addLog('agent', `Downloading ${currentPapers[idx].title} now.`);
        } else {
          addLog('system', `Could not find paper matching "${iden}".`);
        }
        break;
      }

      case 'extract_paper':
      case 'start_deconstruction': {
        const list = uploadedPapersRef.current || [];
        if (list.length === 0) {
          addLog('agent', "It looks like you haven't uploaded any papers yet.");
          break;
        }

        let idx = -1;
        const iden = String(params.identifier || params.index || "").toLowerCase().trim();
        const kwMap = { first: 0, second: 1, third: 2, '1st': 0, '2nd': 1, '3rd': 2 };

        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;
        else if (iden) {
          idx = list.findIndex(p => p.title.toLowerCase().includes(iden));
        }

        if (idx !== -1 && idx < list.length) {
          handleStartDeconstruction(list[idx].id);
        } else if (list.length > 0) {
          handleStartDeconstruction(list[0].id); // fall back to first
        }
        break;
      }

      case 'set_lit_review_mode': {
        setPage('literature_review');
        setLitReviewMode(params.mode);
        // If switching to a specific upload mode, jump to the upload area (step 3)
        if (params.mode === 'single' || params.mode === 'multiple') {
          setLrStep(3);
        } else {
          setLrStep(1);
        }
        // Only reset if no papers are present (fresh start)
        const currentPapers = uploadedPapersRef.current;
        if (currentPapers.length === 0) {
          setUploadedPapers([]);
          setAnalysisResults(null);
          setProposedTitles(null);
          setLoading(false);
          addLog('system', `Literature review mode changed to ${params.mode}. Process reset.`);
        } else {
          addLog('system', `Literature review mode changed to ${params.mode}.`);
          // If switching to multiple mode with existing papers, start batch analysis
          if (params.mode === 'multiple') {
            const list = [...currentPapers];
            const processAll = async () => {
              for (const p of list) {
                if (p.status === 'ready') await handleStartDeconstruction(p.id);
              }
            };
            processAll();
          } else if (params.mode === 'single') {
            addLog('agent', "Papers added to Single Analysis. Which one would you like to start with?");
          }
        }
        break;
      }

      case 'set_lit_review_search_type':
        setPage('literature_review');
        setLitReviewSearchType(params.type);
        setLrStep(1);
        break;

      case 'run_lr_discovery':
        setPage('literature_review');
        handleLRDiscovery(params.type || litReviewSearchType);
        break;

      case 'set_analysis_view_mode':
        setAnalysisViewMode(params.mode);
        if (params.mode === 'synthesis') {
          handleFullSynthesis();
        }
        break;

      case 'toggle_matrix_dropdown':
        setShowColumnDropdown(params.show !== undefined ? params.show : !showColumnDropdown);
        break;

      case 'toggle_summary_column': {
        // Show the dropdown so the user sees the visual change
        setShowColumnDropdown(true);
        const mTarget = metrics.find(m => m.label.toLowerCase().includes(params.column_name.toLowerCase())) || { id: params.column_name };
        setSelectedMetrics(prev => {
          const isSelected = prev.includes(mTarget.id);
          if (params.show && !isSelected) return [...prev, mTarget.id];
          if (!params.show && isSelected) return prev.filter(c => c !== mTarget.id);
          return prev;
        });
        break;
      }



      case 'review_selected_papers':
      case 'confirm_selection':
        setPage('literature_review');
        addPapersToReview();
        break;

      case 'generate_paper_summary': {
        setPage('literature_review');
        setAnalysisViewMode('papers');
        const iden = String(params.identifier || '1').toLowerCase();
        const kwMap = { first: 0, second: 1, third: 2, '1st': 0, '2nd': 1, '3rd': 2 };
        let idx = -1;
        const currentPapers = uploadedPapersRef.current;
        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;
        else idx = currentPapers.findIndex(p => p.title.toLowerCase().includes(iden));

        if (idx === -1 && currentPapers.length > 0) idx = 0; // Default to first

        if (idx !== -1 && currentPapers[idx]) {
          const paper = currentPapers[idx];
          handleGenerateSingleSummary(paper.id);
          addLog('agent', `I've triggered the comprehensive summary API for ${paper.title || 'the selected paper'}.`);
        }
        break;
      }

      case 'hide_paper_summary': {
        const iden = String(params.identifier || '1').toLowerCase();
        const kwMap = { first: 0, second: 1, third: 2, '1st': 0, '2nd': 1, '3rd': 2 };
        let idx = -1;
        const currentPapers = uploadedPapersRef.current;
        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;
        else idx = currentPapers.findIndex(p => p.title.toLowerCase().includes(iden));

        if (idx !== -1 && currentPapers[idx]) {
          const pID = currentPapers[idx].id || idx;
          setUploadedPapers(prev => prev.map(p => (p.id || p.idx) === pID ? { ...p, showSummary: false } : p));
        }
        break;
      }

      case 'generate_all_reviews': {
        const list = uploadedPapers || [];
        const processAllSequentially = async () => {
          for (const p of list) {
            if (p.status === 'ready') await handleStartDeconstruction(p.id);
          }
        };
        processAllSequentially();
        break;
      }

      case 'trigger_single_summary': {
        // Single upload always has exactly one paper
        const paper = uploadedPapers[0];
        if (!paper) {
          addLog('agent', "No paper uploaded yet.");
          break;
        }
        if (paper.status !== 'complete') {
          addLog('agent', "The paper analysis isn't done yet. Please wait for the review to finish.");
          break;
        }
        handleGenerateSingleSummary(paper.id);
        addLog('agent', `Generating summary for ${paper.title}.`);
        setTimeout(() => {
          const el = document.getElementById(`summary-section-${paper.id}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 500);
        break;
      }

      case 'navigate_to_citation_generator':
        setPage('citation_generator');
        break;



      case 'set_methodology_field':
        if (page === 'scientific_title') {
          // Redirect methodology field updates to general research fields if in scientific flow
          let field = params.field_name.trim();
          if (field === 'discipline' || field === 'domain') field = 'domain';
          else if (field === 'subject' || field === 'areaOfInterest') field = 'areaOfInterest';

          setTitleData(prev => ({ ...prev, [field]: params.value }));
        } else {
          setPage('research_methodology');
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('set_methodology_field', { detail: params }));
          }, 250);
        }
        break;


      case 'set_methodology_search_mode':
        setPage('research_methodology');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('set_methodology_search_mode', { detail: params }));
        }, 100);
        break;

      case 'navigate_to_talk_to_pdf':
        setPage('talk_to_pdf');
        break;

      case 'generate_methodology_scope':
        setPage('research_methodology');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('generate_methodology_scope'));
        }, 100);
        break;

      case 'run_33_point_methodology':
        setPage('research_methodology');
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('run_33_point_methodology'));
        }, 100);
        break;

      case 'set_scientific_field': {
        setPage('scientific_title');
        setScientificStep(1);
        let field = String(params.field_name).toLowerCase();
        const mapping = { 'subject': 'subject', 'specialization': 'specialization', 'keywords': 'keywords' };
        const target = mapping[field];
        if (target) {
          setSciTitleData(prev => ({ ...prev, [target]: params.value }));
          addLog('agent', `I've updated the ${field} to: ${params.value}`);
        }
        break;
      }

      case 'generate_scientific_tier1': {
        setPage('scientific_title');
        setScientificStep(1);
        handleRunScientificTier1();
        addLog('agent', "I'm generating 5 base Tier-I titles for your research context.");
        break;
      }

      case 'select_scientific_anchor': {
        const iden = String(params.identifier || '1').toLowerCase();
        const kwMap = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4 };
        let idx = 0;
        if (kwMap[iden] !== undefined) idx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) idx = parseInt(iden) - 1;

        handleSelectAnchorTitle(idx);
        addLog('agent', `Excellent choice. Transitioning to Phase 2: Literature Grounding for the selected anchor.`);
        break;
      }

      case 'scientific_next_phase': {
        if (scientificStep === 2) {
          handleGenerateTier2Titles();
          addLog('agent', "Advancing to Phase 3: Numerical Validation and Tier-II refinement.");
        } else if (scientificStep === 3 && genPath === 'scientific_title_phase3_complete') {
          handleRunScientificScoring();
          addLog('agent', "Initiating Phase 4: 11-Parameter Scientific Matrix Scoring.");
        } else if (scientificStep === 3 && genPath === 'scientific_title_phase4_complete') {
          handleRunPatentValidation();
          addLog('agent', "Executing the final Patentability Title Validation.");
        }
        break;
      }



      default:
        console.log("Unhandled action:", action);

    }
  };

  // --- BUSINESS LOGIC ---
  const toggleMetric = (id) => {
    setSelectedMetrics(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  };

  const toggleTitleSelection = (index) => {
    setSelectedTitles(prev => prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]);
  };

  const handleImproveTitle = async (titleIndex, directFeedback = null) => {
    const t = titleResults[titleIndex];
    if (!t) return;
    setImprovingLoading(true);

    const ensureList = (val) => {
      const list = (Array.isArray(val) ? val : [val]).filter(Boolean);
      return list.length > 0 ? list : ["Research insights provided during generation"];
    };

    const normalizedTitle = {
      paper_no: parseInt(t.paper_no) || 1,
      novelty: ensureList(t.novelty || t.research_gaps_covered),
      problem_gaps: ensureList(t.problem_gaps || t.gaps),
      scopeWork: String(t.scopeWork || t.scope || "No specific scope defined."),
      title: String(t.title || ""),
      title_explanation: ensureList(t.title_explanation || t.title_exp || t.implementation)
    };

    try {
      const response = await fetch('/api/improve-title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          research_titles: [normalizedTitle],
          user_remarks: directFeedback || improveFeedback,
        })
      });
      const data = await response.json();

      // Hyper-robust extraction logic:
      // Try to find ANY array in the response that contains objects with titles
      const findTitles = (obj) => {
        if (!obj || typeof obj !== 'object') return null;
        if (Array.isArray(obj)) return obj;

        // Priority keys
        const keys = ['enhanced_titles', 'research_titles', 'titles', 'result', 'data', 'results'];
        for (const k of keys) {
          if (obj[k] && Array.isArray(obj[k])) return obj[k];
          if (obj[k] && typeof obj[k] === 'object') {
            const nested = findTitles(obj[k]);
            if (nested) return nested;
          }
        }

        // Final fallback: find the first array anywhere
        return Object.values(obj).find(v => Array.isArray(v));
      };

      const enhanced = findTitles(data) || [];

      if (Array.isArray(enhanced) && enhanced.length > 0) {
        // Ensure the items are title objects
        const first = enhanced[0];
        const formatted = typeof first === 'string' ? { title: first } : first;
        setImprovedTitles(prev => ({ ...prev, [titleIndex]: formatted }));
        addLog('system', 'Title improved!');
      } else {
        const errMsg = data.error || data.result?.error || data.message || "No results found in API payload.";
        addLog('agent', `Refinement failed: ${errMsg}`);
        console.warn("[Title Debug] Recieved keys:", Object.keys(data), data);
      }
    } catch (e) {
      addLog('system', 'Error: ' + e.message);
    } finally {
      setImprovingLoading(false);
      setImprovingIndex(null);
      setImproveFeedback('');
    }
  };

  const handleGenerateFromSelections = async () => {
    if (selectedTitles.length === 0) {
      addLog('system', 'Please select at least one title first.');
      return;
    }

    setLoading(true);
    addLog('system', 'Generating 5 specialized titles based on your favorites...');

    const titlesToRefine = selectedTitles.map(idx => {
      const original = (titleResults || proposedTitles)[idx];
      const improved = improvedTitles[idx];
      const active = (improved && !viewingOriginal.has(idx)) ? improved : original;

      return {
        paper_no: parseInt(active.paper_no) || (idx + 1),
        novelty: Array.isArray(active.novelty) ? active.novelty : [active.novelty].filter(Boolean),
        problem_gaps: Array.isArray(active.problem_gaps) ? active.problem_gaps : [active.problem_gaps || active.gaps].filter(Boolean),
        scopeWork: String(active.scopeWork || active.scope || "No specific scope defined."),
        title: String(active.title || ""),
        title_explanation: Array.isArray(active.title_explanation) ? active.title_explanation : [active.title_explanation || active.title_exp].filter(Boolean)
      };
    });

    try {
      const response = await fetch('/api/improve-title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          research_titles: titlesToRefine,
          user_remarks: "Generate 5 diverse and highly specialized research titles based on these selected favorites. Ensure they push the boundaries of the existing scope.",
        })
      });

      const data = await response.json();

      const findTitles = (obj) => {
        if (!obj || typeof obj !== 'object') return null;
        if (Array.isArray(obj)) return obj;

        // Priority keys
        const keys = ['enhanced_titles', 'research_titles', 'titles', 'result', 'data', 'results'];
        for (const k of keys) {
          if (obj[k] && Array.isArray(obj[k])) return obj[k];
          // Recursive check for nested objects
          if (obj[k] && typeof obj[k] === 'object') {
            const nested = findTitles(obj[k]);
            if (nested) return nested;
          }
        }
        // Final fallback: find any array
        return Object.values(obj).find(v => Array.isArray(v));
      };

      const enhanced = findTitles(data) || [];

      if (Array.isArray(enhanced) && enhanced.length > 0) {
        // We received new diverse titles based on the selections! Prepend them to the list.
        setTitleResults(prev => {
          const current = prev || proposedTitles || [];
          return [...enhanced, ...current];
        });

        // Clear active selections so the new titles are clearly visible
        setSelectedTitles([]);

        addLog('system', `✅ ${enhanced.length} new specialized title(s) generated successfully!`);
      } else {
        addLog('agent', 'Specialized generation failed.');
      }
    } catch (e) {
      addLog('system', 'Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const submitResearch = async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/research-area', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...researchData,
          interests: researchData.interests.join(', ')
        })
      });
      const data = await resp.json();
      setResearchResult(data.response || "No recommendations found.");
    } catch (e) {
      addLog('system', 'Submission failed: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (path, directData = null) => {
    setGenPath(path);
    setLoading(true);
    setSelectedTitles([]);
    setImprovedTitles({});
    setViewingOriginal(new Set());
    setAnalysisResults(null);
    try {
      if (path === 'instant') {
        const response = await fetch('/api/title-gen', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: directData?.subject || titleData.areaOfInterest,
            specialization: directData?.specialization || titleData.domain,
            keywords: directData?.keywords || titleData.keywords,
            highest_qualification: titleData.education,
            course: titleData.course
          })
        });
        const data = await response.json();
        const resList = data.research_titles || data.results?.research_titles || data.result?.research_titles || data.results || data.result || data.data || [];
        const normalized = (Array.isArray(resList) ? resList : []).map(t => {
          if (typeof t === 'string') return { title: t };
          return { ...t, title: t.title || t.Title || t.text || t.name || t.research_title || "Untitled" };
        });

        if (normalized.length > 0) {
          setTitleResults(normalized);
        } else {
          const errMsg = data.raw?.error || data.error || "I couldn't generate titles for this query. Please try different keywords.";
          addLog('agent', `Instant Search: ${errMsg}`);
          setTitleResults([]);
        }
      } else {
        const isDeep = path === 'advanced_deep';
        const response = await fetch('/api/generate-titles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path,
            subject: directData?.subject || titleData.areaOfInterest,
            title: !isDeep ? (directData?.title || titleData.domain) : "",
            specialization: isDeep ? (directData?.specialization || titleData.domain) : "",
            keywords: isDeep ? (directData?.keywords || titleData.keywords) : []
          })
        });

        const data = await response.json();

        if (data.raw && data.raw.error) {
          addLog('system', 'API Error: ' + data.raw.error);
          alert('Search API Error: ' + data.raw.error);
        } else if (!data.papers || data.papers.length === 0) {
          addLog('system', 'No papers found for the query.');
          alert('No papers were found for this query.');
        }

        setPaperResults(data.papers || []);
        setTitleResults(null);
        setGenPath('results_papers');
        const count = data.papers?.length || 0;
        addLog('agent', `I've found ${count} relevant papers. Would you like to view the summaries, open a paper link, or start selecting papers (max 3) for deep analysis?`);
      }
    } catch (e) {
      addLog('system', 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRunScientificTier1 = async () => {
    if (!sciTitleData.subject || !sciTitleData.specialization) {
      addLog('system', "Please provide a subject and specialization.");
      return;
    }
    setLoading(true);
    setLoadingLabel("Generating Tier-I Titles");
    setLoadingSublabel("Synthesizing 5 base titles based on your research context...");
    try {
      const response = await fetch('/api/title-gen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: sciTitleData.subject,
          specialization: sciTitleData.specialization,
          keywords: sciTitleData.keywords,
          highest_qualification: sciTitleData.education,
          course: sciTitleData.course
        })
      });
      const data = await response.json();
      const resList = data.research_titles || data.results?.research_titles || data.result?.research_titles || data.results || data.result || data.data || [];
      const normalized = (Array.isArray(resList) ? resList : []).map(t => {
        if (typeof t === 'string') return { title: t };
        return { ...t, title: t.title || t.Title || t.text || t.name || t.research_title || "Untitled" };
      });

      if (normalized.length > 0) {
        setSciTitleResults(normalized);
        setGenPath('scientific_title_tier1_results');
        addLog('agent', `I've generated 5 base Tier-I titles. You can now refine them or select one as your anchor.`);
      } else {
        addLog('agent', "I couldn't generate titles for this context. Please try adding more keywords.");
      }
    } catch (e) {
      addLog('system', "Tier-I generation failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAnchorTitle = (index) => {
    let anchor;
    if (index === -1) {
      anchor = { title: titleInput };
    } else {
      // When on scientific_title page use sciTitleResults; fallback to global titleResults
      const results = (sciTitleResults && sciTitleResults.length > 0)
        ? sciTitleResults
        : ((titleResults && titleResults.length > 0) ? titleResults : proposedTitles);
      anchor = results[index];
    }

    if (!anchor || !anchor.title) {
      addLog('system', "No valid title selected as anchor.");
      return;
    }

    setScientificTitleAnchor(anchor);
    setGenPath('scientific_title_phase2');
    setPage('scientific_title');
    setScientificStep(2);
    handleRunScientificLitAnalysis(anchor.title);
  };

  const handleSciImproveTitle = async (idx, directFeedback = null) => {
    const t = sciTitleResults[idx];
    if (!t) return;
    setLoading(true);
    addLog('system', `Refining Title Option ${idx + 1}...`);
    try {
      const resp = await fetch('/api/improve-title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          research_titles: [t],
          user_remarks: directFeedback || sciImproveFeedback
        })
      });
      const data = await resp.json();
      const enhanced = find_list_in_obj(data);
      if (enhanced && enhanced.length > 0) {
        const normalized = enhanced.map(t => typeof t === 'string' ? { title: t } : { ...t, title: t.title || t.Title || 'Untitled' });
        setSciImprovedTitles(prev => ({ ...prev, [idx]: normalized[0] }));
        setSciViewingOriginal(prev => {
          const next = new Set(prev);
          next.delete(idx); // Default to showing improved
          return next;
        });
        setSciImprovingIndex(null);
        setSciImproveFeedback('');
        addLog('agent', "Title successfully refined. You can switch between original and improved versions using the buttons.");
      } else {
        addLog('system', "No improved titles returned from API.");
      }
    } catch (e) {
      addLog('system', "Improvement failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSciMultiImprove = async () => {
    if (sciSelectedTitles.length === 0) return;
    setLoading(true);
    setLoadingLabel("Bulk Refinement");
    setLoadingSublabel("Generating 5 improved variations based on your selections...");
    try {
      const selected = sciSelectedTitles.map(i => sciTitleResults[i]);
      const resp = await fetch('/api/improve-title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          research_titles: selected,
          user_remarks: "Generate 5 improved and specialized research titles based on these selected favorites."
        })
      });
      const data = await resp.json();
      const enhanced = find_list_in_obj(data);
      if (enhanced && enhanced.length > 0) {
        const selectionCount = sciSelectedTitles.length;
        // Take exactly the number of titles requested to avoid "extra" titles as per user audio
        const normalized = enhanced.map(t => typeof t === 'string' ? { title: t } : { ...t, title: t.title || t.Title || 'Untitled' }).slice(0, selectionCount);

        // Replace only the selected items in the list (1:1 mapping)
        setSciTitleResults(prev => {
          const next = [...prev];
          sciSelectedTitles.forEach((originalIdx, i) => {
            if (normalized[i]) {
              // Store in improved history so user can still "View Original"
              setSciImprovedTitles(prevImp => ({ ...prevImp, [originalIdx]: normalized[i] }));
              // Optional: if we want to switch the view immediately, we handle sciViewingOriginal
              setSciViewingOriginal(prevView => {
                const nView = new Set(prevView);
                nView.delete(originalIdx);
                return nView;
              });
            }
          });
          return next;
        });

        setSciSelectedTitles([]);
        addLog('agent', `Successfully refined ${normalized.length} selected titles. You can toggle between original and improved versions on each card.`);
      } else {
        addLog('system', "Refinement returned no results.");
      }
    } catch (e) {
      addLog('system', "Multi-improvement failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };


  const handleRunScientificLitAnalysis = async (anchorTitle) => {
    const title = anchorTitle || (scientificTitleAnchor && scientificTitleAnchor.title);
    if (!title) {
      addLog('system', "No anchor title set for analysis.");
      return;
    }
    setLoading(true);
    setLoadingLabel("Deep Literature Grounding");
    setLoadingSublabel("Analyzing 5 high-relevance papers to establish scientific baseline...");
    try {
      const resp = await fetch('/api/artgrs/literature-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anchor_title: title })
      });
      const data = await resp.json();
      setScientificTitleTable(data.papers || []);
      setGenPath('scientific_title_phase2_complete');
      addLog('agent', "Literature grounding complete. 5 distinct patterns identified.");
    } catch (e) {
      addLog('system', "Phase 2 failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateTier2Titles = async () => {
    const title = scientificTitleAnchor?.title;
    if (!title || !scientificTitleTable) return;
    setLoading(true);
    setLoadingLabel("Numerical Validation");
    setLoadingSublabel("Ranking gaps and synthesizing 6 Tier-II refined titles...");
    try {
      const resp = await fetch('/api/artgrs/numerical-validation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anchor_title: title,
          paper_analyses: scientificTitleTable
        })
      });
      const data = await resp.json();
      setScientificTitleRefinedTitles(data.tier_2_titles || []);
      setScientificTitleValidatedGaps(data.ranked_gaps || []);
      setGenPath('scientific_title_phase3_complete');
      setScientificStep(3);
      addLog('agent', "Phase 3 complete. 6 Tier-II titles generated based on novelty keyliners.");
    } catch (e) {
      addLog('system', "Phase 3 failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRunScientificScoring = async () => {
    if (!scientificTitleRefinedTitles) return;
    setLoading(true);
    setLoadingLabel("Scientific Matrix Scoring");
    setLoadingSublabel("Evaluating 11 parameters across measurability and SCI alignment...");
    try {
      const resp = await fetch('/api/artgrs/scientific-scoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refined_titles: scientificTitleRefinedTitles,
          context_papers: scientificTitleTable
        })
      });
      const data = await resp.json();

      // Normalize response to ensure title_validations exists
      const normalizedData = data.title_validations ? data : (
        data.results?.title_validations ? data.results : (
          Array.isArray(data) ? { title_validations: data } : data
        )
      );

      setScientificTitleScientificScores(normalizedData);
      setGenPath('scientific_title_phase4_complete');
      addLog('agent', "Phase 4 complete. ASTVAMREI scores assigned to all Tier-II options.");
    } catch (e) {
      addLog('system', "Phase 4 failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRunPatentValidation = async () => {
    if (!scientificTitleScientificScores) return;
    setLoading(true);
    setLoadingLabel("Patentable Title Validation");
    setLoadingSublabel("Auditing against Indian Patent Rules and IP Utility index...");
    try {
      const resp = await fetch('/api/artgrs/patent-validation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          validated_titles: scientificTitleScientificScores.title_validations,
          scientific_matrix: scientificTitleScientificScores,
          ranked_gaps: scientificTitleValidatedGaps
        })
      });
      const data = await resp.json();
      setScientificTitlePatentScores(data);
      setGenPath('scientific_title_phase5_complete');
      addLog('agent', "Final Phase complete. Patentability reports are ready for download.");
    } catch (e) {
      addLog('system', "Phase 5 failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const togglePaper = (index) => {
    setSelectedPapers(prev => {
      if (prev.includes(index)) return prev.filter(i => i !== index);
      if (prev.length >= 3) return prev;
      return [...prev, index];
    });
  };

  const analyzePapers = async (specificIndices = null) => {
    const list = specificIndices || selectedPapers;
    if (list.length === 0) return;
    setLoading(true);
    try {
      const response = await fetch('/api/analyze-papers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selected_papers: list.map(idx => paperResults[idx]) })
      });
      const data = await response.json();
      setAnalysisResults(data.analysis || []);
      setGenPath('results_analysis');
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };



  const generateFinalTitles = async () => {
    setLoading(true);
    try {
      // Build keywords: use user-entered ones, or extract from paper titles as fallback
      const effectiveKeywords = titleData.keywords?.length > 0
        ? titleData.keywords
        : (analysisResults || []).flatMap(p => {
          const title = p.title || p.PaperTitle || '';
          return title.split(' ')
            .filter(w => w.length > 4)
            .slice(0, 3);
        }).slice(0, 10);

      const response = await fetch('/api/generate-proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis: analysisResults, specialization: titleData.domain, keywords: effectiveKeywords, subject: titleData.areaOfInterest, gen_path: genPath })
      });
      const data = await response.json();
      console.log('[generateFinalTitles] Raw API response:', JSON.stringify(data).slice(0, 500));

      // Robust recursive extraction — checks all possible keys at every level
      const extractTitles = (obj) => {
        if (!obj || typeof obj !== 'object') return null;
        if (Array.isArray(obj)) return obj.length > 0 ? obj : null;
        const keys = ['research_titles', 'enhanced_titles', 'proposals', 'proposed_titles', 'titles', 'results', 'result', 'data'];
        for (const k of keys) {
          if (obj[k] && Array.isArray(obj[k]) && obj[k].length > 0) return obj[k];
          if (obj[k] && typeof obj[k] === 'object') {
            const nested = extractTitles(obj[k]);
            if (nested && nested.length > 0) return nested;
          }
        }
        // Final fallback: find any non-empty array anywhere in the object
        return Object.values(obj).find(v => Array.isArray(v) && v.length > 0) || null;
      };

      const extracted = extractTitles(data) || [];
      console.log('[generateFinalTitles] Extracted titles count:', extracted.length);

      const normalized = extracted.map(t => {
        if (typeof t === 'string') return { title: t };
        return { ...t, title: t.title || t.Title || t.text || t.name };
      });

      if (normalized.length > 0) {
        setTitleResults(normalized);
        setAnalysisResults(null);  // hide analysis view
        setPaperResults(null);     // hide papers list view
        setGenPath('results_proposals');
        addLog('system', `✅ ${normalized.length} advanced title(s) generated successfully!`);
      } else {
        const errMsg = data.raw?.error || data.raw?.details || data.error || "No titles could be synthesized from these papers.";
        addLog('agent', `Synthesis failed: ${errMsg}`);
        console.warn('[generateFinalTitles] Full response:', data);
      }
    } catch (e) {
      console.error(e);
      addLog('system', 'Proposal generation failed: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReport = (type) => {
    let content = "";
    let filename = "";

    if (type === 'research_area') {
      filename = `Research_Area_Report_${new Date().toISOString().split('T')[0]}.md`;
      content = `# Suggested Research Areas\n\n`;
      content += `**Profile details:**\n`;
      content += `- Qualification: ${researchData.qualification}\n`;
      content += `- Specialization: ${researchData.specialization}\n`;
      content += `- Interests: ${researchData.interests.join(', ')}\n\n`;

      if (Array.isArray(researchResult)) {
        researchResult.forEach((res, i) => {
          content += `## ${i + 1}. ${res.feature_name}\n`;
          content += `**Domain:** ${res.research_domain}\n`;
          content += `**Relevance:** ${(parseFloat(res.relevance_score) / 20).toFixed(0)}/5\n`;
          content += `\n${res.brief_description}\n\n---\n\n`;
        });
      }
    } else if (type === 'title_generator') {
      filename = `Master_Titles_Report_${new Date().toISOString().split('T')[0]}.md`;
      content = `# Finalized Research Titles\n\n`;

      const activeList = titleResults || proposedTitles || [];
      const titlesToExport = selectedTitles.length > 0 ? selectedTitles : activeList.map((_, i) => i);

      titlesToExport.forEach((idx, i) => {
        const original = activeList[idx];
        const improved = improvedTitles[idx];
        const t = (improved && !viewingOriginal.has(idx)) ? improved : original;
        if (!t) return;

        content += `## ${i + 1}. ${t.title || 'Untitled'}\n\n`;
        const expl = Array.isArray(t.title_explanation) ? t.title_explanation[0] : (t.title_explanation || t.title_exp || '');
        if (expl) content += `${expl}\n\n`;

        const gapsRaw = t.research_gaps_covered || t.novelty || t.problem_gaps || t.gaps;
        let gaps = [];
        if (Array.isArray(gapsRaw)) gaps = gapsRaw;
        else if (gapsRaw) gaps = String(gapsRaw).split('\n').filter(Boolean);

        if (gaps && gaps.length > 0) {
          content += `**Core Novelty & Gaps Addressed:**\n`;
          gaps.forEach(g => {
            if (g && g.length > 0) content += `- ${g}\n`;
          });
          content += `\n`;
        }
        content += `---\n\n`;
      });
    } else if (type === 'scientific_title') {
      filename = `Scientific_Validation_Audit_${new Date().toISOString().split('T')[0]}.md`;
      content = `# Scientific Title Validation Audit\n\n`;
      content += `**Anchor Title:** ${scientificTitleAnchor?.title || 'N/A'}\n\n`;

      if (scientificTitleScientificScores) {
        content += `## Scientific Scoring Analysis\n\n`;
        Object.entries(scientificTitleScientificScores).forEach(([param, details]) => {
          if (param === 'Overall Score' || param === 'average_score') return;
          content += `### ${param}\n`;
          content += `**Score:** ${details.score || details.Score || 'N/A'}/10\n`;
          content += `**Justification:** ${details.justification || details.Justification || 'N/A'}\n\n`;
        });
        const overall = scientificTitleScientificScores['Overall Score'] || scientificTitleScientificScores.average_score;
        if (overall) content += `**Overall Scientific Impact Score: ${overall}**\n\n`;
      }

      if (scientificTitlePatentScores) {
        content += `## Patentability Analysis (Indian Patent Rules)\n\n`;
        const p = scientificTitlePatentScores;
        content += `### Novelty\n**Status:** ${p.novelty?.status || 'N/A'}\n${p.novelty?.description || ''}\n\n`;
        content += `### Non-Obviousness\n**Status:** ${p.inventive_step?.status || 'N/A'}\n${p.inventive_step?.description || ''}\n\n`;
        content += `### Utility\n**Status:** ${p.utility?.status || 'N/A'}\n${p.utility?.description || ''}\n\n`;
      }
    }

    if (!content) return;

    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    addLog('system', `${filename} successfully downloaded.`);
  };

  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files);
    if (!files.length) return;

    const formatSize = (bytes) => {
      if (bytes === 0) return '0 Bytes';
      const k = 1024;
      const sizes = ['Bytes', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    setLoading(true);
    setLoadingLabel("Uploading");
    setLoadingSublabel(`Uploading ${files.length} paper(s) to secure S3 storage...`);
    addLog('agent', "I'm uploading those papers for you now. Just a moment while I secure them.");

    // Phase 1: Create unique placeholder entries for all files immediately
    const newPapers = files.map(file => ({
      id: Math.random(), // Unique ID for tracking
      title: file.name,
      status: 'extracting',
      size: formatSize(file.size),
      filename: file.name // Keep track of the original name to match during update
    }));

    setUploadedPapers(prev => [...prev, ...newPapers]);

    try {
      // Process each file and update its specific placeholder
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const placeholderId = newPapers[i].id;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('s3_file_name', file.name);

        try {
          addLog('system', `Starting upload for ${file.name}...`);
          const response = await fetch('/api/upload-file', {
            method: 'POST',
            body: formData,
          });
          const data = await response.json();

          if (response.ok && !data.error) {
            addLog('system', `${file.name} uploaded successfully!`);
            setWorkspaceInitialized(true);

            if (data.s3_url) {
              // Phase 2: Title Extraction (Background)
              try {
                const extractResponse = await fetch('/api/extract-title', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ urlLR: data.s3_url })
                });
                const extractData = await extractResponse.json();

                if (extractResponse.ok && !extractData.error) {
                  const academicTitle = extractData.results?.title || extractData.title;
                  let finalizedTitle = academicTitle || file.name;
                  if (finalizedTitle.includes('X-Amz-Signature') || finalizedTitle.includes('AMZ')) {
                    finalizedTitle = file.name.replace(/\.pdf$/i, '').replace(/_/g, ' ').replace(/-/g, ' ');
                  } else {
                    finalizedTitle = finalizedTitle.replace(/%20/g, ' ').replace(/\.pdf$/i, '');
                  }

                  const extractedUrl = extractData.results?.url || extractData.url || "";

                  // Update the EXACT placeholder for this file
                  setUploadedPapers(prev => prev.map(p => p.id === placeholderId ? {
                    ...p,
                    title: finalizedTitle,
                    citation: { url: extractedUrl },
                    s3_url: data.s3_url,
                    status: 'ready'
                  } : p));
                } else {
                  // Fallback for this specific placeholder
                  setUploadedPapers(prev => prev.map(p => p.id === placeholderId ? {
                    ...p,
                    title: file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ").toUpperCase(),
                    s3_url: data.s3_url,
                    status: 'ready'
                  } : p));
                }
              } catch (err) {
                setUploadedPapers(prev => prev.map(p => p.id === placeholderId ? {
                  ...p,
                  title: file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ").toUpperCase(),
                  s3_url: data.s3_url,
                  status: 'ready'
                } : p));
              }
            }
          } else {
            addLog('system', `Upload Failed for ${file.name}: ${data.error || 'Unknown error'}`);
            // Remove the failed placeholder
            setUploadedPapers(prev => prev.filter(p => p.id !== placeholderId));
          }
        } catch (e) {
          addLog('system', `Upload Error for ${file.name}: ${e.message}`);
          setUploadedPapers(prev => prev.filter(p => p.id !== placeholderId));
        }
      }
      addLog('agent', "I've got your papers secured in S3! Should I start the deep review and deconstruction for you now?");
    } finally {
      setLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      if (voiceFileInputRef.current) {
        voiceFileInputRef.current.value = "";
      }
    }
  };



  const handleLRDiscovery = async (type) => {
    setLoading(true);
    setLoadingLabel(`Initializing ${type} scan...`);
    try {
      const payload = {
        mode: type,
        subject: lrSearchData.subject,
        title: type === 'simple' ? lrSearchData.topic : undefined, // topic corresponds to Title label in UI
        specialization: type === 'deep' ? lrSearchData.specialization : undefined,
        keywords: type === 'deep' ? lrSearchData.keywords : undefined
      };

      const resp = await fetch('/api/literature-review/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();

      const rawPapers = data.raw?.papers || [];
      if (rawPapers.length > 0 && data.raw?.papers !== "No papers found") {
        setLrSearchResults(rawPapers);
        setLrStep(2); // Jump to selection
      } else {
        alert("No papers found for your query. Please try different keywords.");
      }
    } catch (err) {
      console.error("Discovery error:", err);
      alert("Failed to connect to research databases.");
    } finally {
      setLoading(false);
    }
  };

  const addPapersToReview = () => {
    if (lrSelectedResults.length === 0) {
      addLog('agent', "Please select some papers from the results first.");
      return;
    }
    const selected = lrSelectedResults.map(idx => lrSearchResults[idx]).filter(Boolean);

    // Convert discovery format to uploadedPapers format
    const mappedPapers = selected.map(p => ({
      id: Math.random().toString(36).substr(2, 9),
      title: p.title || "Untitled Paper",
      citation: { url: p.link || "" },
      s3_url: p.link || p.url || "",
      status: 'ready',
      analysis: null
    }));

    setUploadedPapers(prev => [...prev, ...mappedPapers]);
    setWorkspaceInitialized(true);
    setLitReviewMode('upload_choice'); // Changed from 'choice' to 'upload_choice'
    setLrStep(3); // Ensure we move to the upload/choice step
    setPage('literature_review');
  };

  const handleDoiLookup = async (type, val = null) => {
    setLoading(true);
    setLoadingLabel(type === 'upload' ? "Extracting DOI..." : "Searching Crossref...");
    try {
      let resp;
      if (type === 'upload') {
        const formData = new FormData();
        formData.append('file', val);
        resp = await fetch('/api/doi-finder', {
          method: 'POST',
          body: formData
        });
      } else {
        resp = await fetch('/api/doi-finder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: doiQuery })
        });
      }

      const data = await resp.json();
      if (data.error) {
        addLog('system', `DOI Lookup Failed: ${data.error}`);
        alert(data.error);
      } else {
        const results = data.results || (data.doi ? [data] : []);
        setDoiResults(results);
        if (results.length > 0) {
          setDoiResult(results[0]);
          setDoiHistory(prev => [results[0], ...prev.filter(i => i.doi !== results[0].doi)].slice(0, 10));
          addLog('agent', `I've found ${results.length} matching publication(s). showing the best match for "${results[0].title}".`);
        }
      }
    } catch (e) {
      addLog('system', `DOI Finder Error: ${e.message}`);
    } finally {
      setLoading(false);
      if (doiFileInputRef.current) doiFileInputRef.current.value = "";
    }
  };

  const handleStartDeconstruction = async (paperId) => {
    const paper = uploadedPapers.find(p => p.id === paperId);
    if (!paper) return;

    setUploadedPapers(prev => prev.map(p => p.id === paperId ? { ...p, status: 'extracting' } : p));

    setLoading(true);
    setLoadingLabel("Preparing Review");
    setLoadingSublabel("Analyzing methodology and synthesizing your research report...");

    try {
      // Step 6: Citation Contents
      const citeResp = await fetch('/api/extract-citation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdf: paper.s3_url })
      });
      const citeResult = await citeResp.json();
      const citeData = citeResult.results || {};
      const authorStr = Array.isArray(citeData.uploaded_pdf_authors) ? citeData.uploaded_pdf_authors.join(', ') : (citeData.uploaded_pdf_authors || "");

      // Step 7: Citation Formatting
      const cleanS3Url = (paper.s3_url || "").split('?')[0];
      const citationUrl = paper.citation?.url || paper.citation?.source_url || cleanS3Url;

      const formatResp = await fetch('/api/literature-review/citation-format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          citation_format: "APA",
          final_json: { ...citeData, title: paper.title, url: citationUrl }
        })
      });
      const formatResult = await formatResp.json();
      console.log("Stage 2 (Citation) Raw Result:", formatResult);
      // Grab citation from any likely key
      let rawCite = formatResult.results?.citation ||
        formatResult.results?.Citation ||
        (typeof formatResult.results === 'string' ? formatResult.results : "");

      // Permanently SCRUB all URLs out of the final string for a clean academic look
      const finalCitationStr = rawCite.replace(/https?:\/\/[^ \n)\]]*/gi, '').trim();

      // Step 8: GraphRAG
      const graphResp = await fetch('/api/literature-review/graphrag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urlLR: paper.s3_url })
      });
      const graphResult = await graphResp.json();
      const graphData = typeof graphResult.results === 'string' ? graphResult.results : (graphResult.results?.["relevanted data"] || "");

      // Step 9: Tabular Analysis
      const tabularResp = await fetch('/api/literature-review/tabular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleLR: paper.title,
          citationLR: finalCitationStr || "Processing...",
          graphragLR: graphData || "Scan in progress"
        })
      });
      const tabularResult = await tabularResp.json();
      console.log("Stage 4 (lr_table_updated) Raw Result:", tabularResult);

      // Robust mapping: Check both results.lr and results directly
      const lr = tabularResult.results?.lr || tabularResult.results || {};

      const finalDeconstruction = {
        formatted_citation: finalCitationStr || "",
        key_findings: lr.Findings || "",
        methodology: lr.Methodology || "",
        novelty: lr.Novelty || "",
        original_summary: lr.ResearchSummary || "", // Do not map to 'summary' otherwise bottom box triggers prematurely
        gaps: Array.isArray(lr.ResearchGaps) ? lr.ResearchGaps.map(g => typeof g === 'object' ? g.gap : g) : (typeof lr.ResearchGaps === 'string' ? lr.ResearchGaps.split('\n') : []),
        objectives: Array.isArray(lr.StudyObjectives) ? lr.StudyObjectives.map(o => typeof o === 'object' ? o.objective : o) : (typeof lr.StudyObjectives === 'string' ? lr.StudyObjectives.split('\n') : []),
        data_source: lr.DataSourceOfMethodology || "",
        relationship: lr.RelationshipWithStudy || "",
        statistical_tools: lr.StatisticalTools || ""
      };

      setUploadedPapers(prev => prev.map(p => p.id === paperId ? {
        ...p,
        citation: { ...p.citation, ...citeData, authors: authorStr, formatted: finalCitationStr || "" },
        analysis: finalDeconstruction,
        status: 'complete'
      } : p));

      addLog('agent', `Deconstruction Complete: ${paper.title}`);
    } catch (err) {
      addLog('system', `Deconstruction Error: ${err.message}`);
      setUploadedPapers(prev => prev.map(p => p.id === paperId ? { ...p, status: 'ready' } : p));
    } finally {
      setLoading(false);
    }
  };

  const removePaper = (id) => {
    setUploadedPapers(prev => prev.filter(p => p.id !== id));
    addLog('system', 'Paper removed from list.');
  };

  const clearAllPapers = () => {
    setUploadedPapers([]);
    addLog('system', 'All papers cleared.');
  };

  const downloadPaper = (url, filename) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'document.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleGenerateSingleSummary = async (paperId) => {
    try {
      const paper = uploadedPapers.find(p => p.id === paperId);
      if (!paper) return;

      setUploadedPapers(prev => prev.map(p => {
        if (p.id === paperId) {
          return { ...p, summaryLoading: true };
        }
        return p;
      }));

      // The external API requires:
      //   ResearchGaps: [{ gap: "..." }]   — NOT plain string array
      //   StudyObjectives: [{ objective: "..." }]  — NOT plain string array
      const gaps = (paper.analysis?.gaps || []).map(g => ({ gap: typeof g === 'string' ? g : String(g) }));
      const objectives = (paper.analysis?.objectives || []).map(o => ({ objective: typeof o === 'string' ? o : String(o) }));

      const payload = {
        summarized_json: {
          individual_title: paper.title || "",
          literature_review: {
            DataSourceOfMethodology: paper.analysis?.data_source || "",
            Findings: paper.analysis?.key_findings || "",
            Methodology: paper.analysis?.methodology || "",
            Novelty: paper.analysis?.novelty || "",
            RelationshipWithStudy: paper.analysis?.relationship || "",
            ResearchGaps: gaps,
            ResearchSummary: paper.analysis?.original_summary || paper.analysis?.summary_basic || "",
            StatisticalTools: paper.analysis?.statistical_tools || paper.analysis?.tools || "",
            StudyObjectives: objectives
          },
          citation: paper.citation?.formatted || paper.citation?.raw || paper.citation?.reference || ""
        }
      };

      const response = await fetch('/api/literature-review/summarize-individual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log("[GenerateSummary] Raw API response:", JSON.stringify(data).slice(0, 300));

      // API returns: { results: { results: { cite: "...", summary: "..." } } }
      const summaryText = data?.results?.results?.summary
        || data?.results?.summary
        || data?.summary
        || null;

      setUploadedPapers(prev => prev.map(p => {
        if (p.id === paperId) {
          return {
            ...p,
            summaryLoading: false,
            analysis: {
              ...p.analysis,
              summary: summaryText || "Summary generation failed."
            },
            showSummary: true
          };
        }
        return p;
      }));

      // Automatically focus and expand the paper details to show the newly generated summary
      setExpandedPaper(paperId);


    } catch (e) {
      console.error("Error generating single summary:", e);
      setUploadedPapers(prev => prev.map(p => {
        if (p.id === paperId) {
          return { ...p, summaryLoading: false };
        }
        return p;
      }));
    }

  };

  const handleFullSynthesis = async () => {
    if (globalSynthesis.loading || globalSynthesis.narrative) return;
    const completed = uploadedPapers.filter(p => p.status === 'complete');
    if (completed.length === 0) {
      addLog('agent', "Please deconstruct at least one paper before generating the consolidated report.");
      return;
    }

    setGlobalSynthesis(prev => ({ ...prev, loading: true }));
    setLoading(true);
    setLoadingLabel("Synthesizing Batch");
    setLoadingSublabel("Merging insights from all papers into a single consolidated report...");

    const combinedLRForReview = completed.map(p => {
      // API expects ResearchGaps and StudyObjectives as lists of strings for this specific endpoint
      const gaps = (p.analysis?.gaps || []).map(g => typeof g === 'object' ? (g.gap || "") : String(g));
      const objectives = (p.analysis?.objectives || []).map(o => typeof o === 'object' ? (o.objective || "") : String(o));

      return {
        individual_title: p.title || "",
        literature_review: {
          DataSourceOfMethodology: p.analysis?.data_source || "",
          Findings: p.analysis?.key_findings || "",
          Methodology: p.analysis?.methodology || "",
          Novelty: p.analysis?.novelty || "",
          RelationshipWithStudy: p.analysis?.relationship || "",
          ResearchGaps: gaps,
          ResearchSummary: p.analysis?.original_summary || "",
          StatisticalTools: p.analysis?.statistical_tools || "",
          StudyObjectives: objectives
        },
        citation: p.citation?.formatted || p.citation?.raw || ""
      };
    });

    try {
      // 1. Narrative Synthesis
      const response = await fetch('/api/literature-review/consolidated', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ combinedLR: combinedLRForReview })
      });
      const data = await response.json();
      const narrativeResult = data.results?.['consolidated lr'] || data.results || data['consolidated lr'] || null;

      // 2. Methodology Synthesis
      const methResponse = await fetch('/api/literature-review/summarize-data-sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ combinedLR: combinedLRForReview, category: "Methodology" })
      });
      const methData = await methResponse.json();
      const methodologyResult = methData.results?.summary || methData.summary || null;

      setGlobalSynthesis({
        narrative: narrativeResult,
        methodology: methodologyResult,
        loading: false
      });

      setAnalysisViewMode('synthesis');
      addLog('agent', "Master Consolidated Report generated successfully.");
    } catch (e) {
      console.error("Consolidation error:", e);
      setGlobalSynthesis(prev => ({ ...prev, loading: false }));
      addLog('system', "Batch synthesis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleViewPaper = (paper) => {
    if (!paper) return;
    const officialUrl = paper.citation?.url || paper.citation?.source_url || "";
    const isS3 = officialUrl.includes('s3.amazonaws.com') || officialUrl.includes('digitaloceanspaces.com');

    // If we have a valid official URL that isn't just an internal S3 link, open that
    if (officialUrl && !isS3 && officialUrl.startsWith('http')) {
      window.open(officialUrl, '_blank');
    } else if (paper.s3_url) {
      // Otherwise fallback to the signed S3 URL
      window.open(paper.s3_url, '_blank');
    } else {
      alert("No viewable link available for this paper.");
    }
  };

  return (
    <><div className="app-shell" style={{ display: 'flex', height: '100vh', background: 'var(--bg-deep)' }}>
      {/* Hidden Voice File Input */}
      <input
        type="file"
        ref={voiceFileInputRef}
        style={{ display: 'none' }}
        multiple
        accept=".pdf"
        onChange={handleFileUpload} // Reuse existing upload logic
      />
      <nav className="glass" style={{ width: '280px', borderRight: '1px solid var(--border-glass)', display: 'flex', flexDirection: 'column', padding: '2rem 1rem' }}>
        <div className="brand" style={{ marginBottom: '3rem', fontSize: '24px', fontWeight: 800, color: 'var(--primary)' }}>ResearchQuest</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <NavItem active={page === 'dashboard'} icon={<LayoutDashboard size={18} />} label="Dashboard" onClick={() => setPage('dashboard')} />
          <NavItem active={page === 'research_area'} icon={<Search size={18} />} label="Research Area" onClick={() => setPage('research_area')} />
          <NavItem active={page === 'title_generator'} icon={<Type size={18} />} label="Title Generator" onClick={() => { setPage('title_generator'); setScientificStep(1); }} />
          <NavItem active={page === 'literature_review'} icon={<BookOpen size={18} />} label="Literature Review" onClick={() => { setPage('literature_review'); setScientificStep(2); }} />
          <NavItem active={page === 'doi_finder'} icon={<Target size={18} />} label="DOI Finder" onClick={() => setPage('doi_finder')} />
          <NavItem active={page === 'citation_generator'} icon={<FileText size={18} />} label="Citation Gen" onClick={() => setPage('citation_generator')} />
          <NavItem active={page === 'research_methodology'} icon={<Brain size={18} />} label="Methodology Gen" onClick={() => setPage('research_methodology')} />
          <NavItem active={page === 'research_idea'} icon={<Lightbulb size={18} />} label="Research Idea" onClick={() => setPage('research_idea')} />
          <NavItem active={page === 'scientific_title'} icon={<ShieldCheck size={18} />} label="Scientific Title" onClick={() => { setPage('scientific_title'); setScientificStep(1); setSciGenMode(null); setSciGenPath('inputs'); setSciTitleResults(null); setSciPaperResults(null); setSciSelectedPapers([]); }} />
          <NavItem active={page === 'thesis_analyzer'} icon={<Target size={18} />} label="Thesis Review" onClick={() => setPage('thesis_analyzer')} />
        </div>
      </nav>

      <main style={{ flex: 1, overflowY: 'auto' }}>
        <header className="glass" style={{ height: '70px', padding: '0 3rem', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100, gap: '1rem' }}>
          <button className={`btn-primary ${isVoiceActive ? 'btn-active' : ''}`} onClick={connectToVoice} style={{ borderRadius: '50px', height: '40px', background: isVoiceActive ? '#ef4444' : 'var(--primary)' }}>
            {isVoiceActive ? <MicOff size={16} /> : <Mic size={16} />}
            {isVoiceActive ? 'Speaking...' : 'Connect Voice'}
          </button>
        </header>

        {/* --- INJECTED SUB-NAV FOR SCIENTIFIC TITLE HUB --- */}
        {page === 'scientific_title' && (
          <div className="glass" style={{ padding: '0 3rem', display: 'flex', gap: '2.5rem', borderBottom: '1px solid rgba(255,255,255,0.05)', position: 'sticky', top: '70px', zIndex: 90, backdropFilter: 'blur(10px)', background: 'rgba(15, 23, 42, 0.8)' }}>
            <button
              onClick={() => setScientificStep(1)}
              style={{ color: scientificStep === 1 ? '#818cf8' : '#94a3b8', background: 'none', border: 'none', fontWeight: 800, fontSize: '14px', cursor: 'pointer', padding: '1.2rem 0', borderBottom: scientificStep === 1 ? '2px solid #818cf8' : '2px solid transparent', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
              <Type size={16} /> Phase 1: Tier-I Titles
            </button>
            <button
              onClick={() => setScientificStep(2)}
              style={{ color: scientificStep === 2 ? '#818cf8' : '#94a3b8', background: 'none', border: 'none', fontWeight: 800, fontSize: '14px', cursor: 'pointer', padding: '1.2rem 0', borderBottom: scientificStep === 2 ? '2px solid #818cf8' : '2px solid transparent', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
              <BookOpen size={16} /> Phase 2: Lit Analysis
            </button>
            <button
              onClick={() => setScientificStep(3)}
              style={{ color: scientificStep === 3 ? '#818cf8' : '#94a3b8', background: 'none', border: 'none', fontWeight: 800, fontSize: '14px', cursor: 'pointer', padding: '1.2rem 0', borderBottom: scientificStep === 3 ? '2px solid #818cf8' : '2px solid transparent', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
              <ShieldCheck size={16} /> Phase 3 & 4: Validation
            </button>
          </div>
        )}

        {lkToken && (
          <LiveKitRoom token={lkToken} serverUrl="wss://voice-navigate-ewxzne06.livekit.cloud" audio={true} video={false} connect={true}>
            <AgentProxy onCommand={handleAgentAction} onTranscription={handleTranscription} />
            <StateBroadcaster page={page} loading={loading} uploadedPapers={uploadedPapers} workspaceInitialized={workspaceInitialized} />
            <RoomAudioRenderer />
          </LiveKitRoom>
        )}

        {/* Floating Live Transcript Bar */}
        {isVoiceActive && liveTranscript && (
          <div style={{
            position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
            zIndex: 9999, maxWidth: '640px', width: '90%',
            background: 'rgba(15,23,42,0.92)', backdropFilter: 'blur(12px)',
            borderRadius: '50px', padding: '14px 24px',
            border: '1px solid rgba(99,102,241,0.4)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            display: 'flex', alignItems: 'center', gap: '14px'
          }}>
            {/* Animated mic dot */}
            <div style={{
              width: '10px', height: '10px', borderRadius: '50%',
              background: '#ef4444',
              animation: 'pulse 1s ease-in-out infinite',
              flexShrink: 0
            }} />
            <span style={{
              color: 'white', fontSize: '14px', fontWeight: 500,
              lineHeight: '1.4', letterSpacing: '0.01em'
            }}>{liveTranscript}</span>
            <style>{`@keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(1.4)} }`}</style>
          </div>
        )}

        <div className="main-container" style={{ padding: '3rem' }}>
          <AnimatePresence mode="wait">
            {page === 'dashboard' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} key="dashboard">
                <h1 className="hero-title">Welcome to <span style={{ color: 'var(--primary)' }}>ResearchQuest</span></h1>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '2rem', marginTop: '2rem' }}>
                  <div className="glass-card premium-card" onClick={() => setPage('research_area')} style={{ cursor: 'pointer' }}>
                    <Search color="var(--primary)" size={32} style={{ marginBottom: '15px' }} />
                    <h3>Find Your Focus</h3>
                    <p style={{ opacity: 0.7, fontSize: '14px' }}>Identify the best research area based on your profile.</p>
                  </div>
                  <div className="glass-card premium-card" onClick={() => setPage('title_generator')} style={{ cursor: 'pointer' }}>
                    <Type color="var(--accent)" size={32} style={{ marginBottom: '15px' }} />
                    <h3>Generate Master Titles</h3>
                    <p style={{ opacity: 0.7, fontSize: '14px' }}>Craft high-impact titles using AI synthesis.</p>
                  </div>
                  <div className="glass-card premium-card" onClick={() => setPage('research_methodology')} style={{ cursor: 'pointer' }}>
                    <Brain color="var(--success)" size={32} style={{ marginBottom: '15px' }} />
                    <h3>Research Methodology</h3>
                    <p style={{ opacity: 0.7, fontSize: '14px' }}>Automate a rigorous 33-point research plan.</p>
                  </div>
                  <div className="glass-card premium-card" onClick={() => setPage('research_idea')} style={{ cursor: 'pointer' }}>
                    <Lightbulb color="#eab308" size={32} style={{ marginBottom: '15px' }} />
                    <h3>Research Idea Generation</h3>
                    <p style={{ opacity: 0.7, fontSize: '14px' }}>Identify gaps and generate groundbreaking concepts.</p>
                  </div>
                </div>
              </motion.div>
            )}
            
            {page === 'thesis_analyzer' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} key="thesis">
                <ThesisReview addLog={addLog} setLoadingState={(l, label) => { setLoading(l); setLoadingLabel(label); }} />
              </motion.div>
            )}

            {page === 'research_area' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key="research" className="form-section">

                {/* Back Arrow */}
                <div style={{ marginBottom: '1rem' }}>
                  <button onClick={() => setPage('dashboard')} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                  </button>
                </div>
                <div style={{ textAlign: 'left', marginBottom: '2rem' }}>
                  <h1 style={{ fontSize: '28px', fontWeight: 800, color: '#f0fdf4', marginBottom: '8px' }}>Build Your Research Profile</h1>
                  <p style={{ fontSize: '16px', color: '#f0fdf4' }}>Provide your details and let our AI do the heavy lifting.</p>
                </div>

                {!researchResult ? (
                  <div className="glass-card premium-card" style={{ padding: '3rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                        <FormInput
                          label="Highest Qualification"
                          required
                          whiteLabel
                          description="Select the highest degree you have obtained or are pursuing."
                        >
                          <select
                            className={`premium-input ${highlightQualification ? 'voice-trigger-pulse' : ''}`}
                            value={researchData.qualification}
                            onChange={e => setResearchData({ ...researchData, qualification: e.target.value })}
                            style={{
                              transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                              border: highlightQualification ? '2px solid #16a34a' : '1px solid #e2e8f0',
                              background: highlightQualification ? '#f0fdf4' : 'white',
                              transform: highlightQualification ? 'scale(1.05)' : 'scale(1)',
                              boxShadow: highlightQualification ? '0 0 20px rgba(22, 163, 74, 0.2)' : 'none'
                            }}
                          >
                            <option value="">Select an option...</option><option>Master's</option><option>PhD</option>
                          </select>
                          <style>{`
                            @keyframes voiceRipple {
                              0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.4); }
                              70% { box-shadow: 0 0 0 15px rgba(22, 163, 74, 0); }
                              100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
                            }
                            .voice-trigger-pulse {
                              animation: voiceRipple 0.6s linear;
                            }
                          `}</style>
                        </FormInput>
                        <FormInput
                          label="Specialization"
                          required
                          whiteLabel
                          description="Your primary field of study or expertise."
                        >
                          <input className="premium-input" placeholder="e.g., Artificial Intelligence" value={researchData.specialization} onChange={e => setResearchData({ ...researchData, specialization: e.target.value })} />
                        </FormInput>
                      </div>

                      <FormInput
                        label="Research Interests"
                        required
                        whiteLabel
                        description="List specific topics or keywords you're passionate about."
                      >
                        <input className="premium-input" placeholder="Interest 1" value={researchData.currentInterest} onChange={e => setResearchData({ ...researchData, currentInterest: e.target.value })} onKeyDown={e => e.key === 'Enter' && setResearchData(p => ({ ...p, interests: [...p.interests, p.currentInterest], currentInterest: '' }))} />
                        <button className="btn-primary" style={{ background: '#e11d48', padding: '8px 20px', borderRadius: '8px', marginTop: '12px', fontSize: '14px' }} onClick={() => setResearchData(p => ({ ...p, interests: [...p.interests, p.currentInterest], currentInterest: '' }))}><Plus size={16} /> Add Interest</button>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '15px' }}>{researchData.interests.map((k, i) => (<span key={i} className="tag">{k}</span>))}</div>
                      </FormInput>

                      <FormInput
                        label="Career Goals (Optional)"
                        whiteLabel
                        description="Describe your ambitions to help us align suggestions with your future path."
                      >
                        <textarea className="premium-input" style={{ minHeight: '100px' }} placeholder="e.g., A career in academia, R&D in a tech firm..." value={researchData.career_goals} onChange={e => setResearchData({ ...researchData, career_goals: e.target.value })} />
                      </FormInput>

                      <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '2rem', marginTop: '1rem' }}>
                        <button className="btn-primary" onClick={submitResearch} style={{ background: '#e11d48', height: '54px', borderRadius: '12px', fontSize: '18px', fontWeight: 700, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px' }}>
                          <Sparkles size={20} /> Get Suggestions
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'left' }}>
                    <h2 style={{ color: 'white', marginBottom: '2.5rem', fontSize: '24px', fontWeight: 800 }}>Suggested Research Areas</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {Array.isArray(researchResult) && researchResult.map((res, i) => {
                        const score = (parseFloat(res.relevance_score) / 20).toFixed(0);
                        return (
                          <div key={i} className="glass-card" style={{ padding: '2.5rem', border: i === 1 ? '1px solid #facc15' : '1px solid #e2e8f0', background: 'white', borderRadius: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                              <h3 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1e293b', flex: 1 }}>{res.feature_name}</h3>
                              <span style={{ background: '#f0fdf4', color: '#166534', padding: '8px 18px', borderRadius: '30px', fontSize: '13px', fontWeight: 700, border: '1px solid #bbf7d0' }}>Relevance: {score}/5</span>
                            </div>
                            <p style={{ color: '#475569', fontSize: '15px', lineHeight: '1.8', marginBottom: '2rem' }}>{res.brief_description}</p>
                            <p style={{ fontSize: '14px', color: '#1e293b' }}><span style={{ fontWeight: 800 }}>Domain:</span> {res.research_domain}</p>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '3rem', gap: '1.5rem' }}>
                      <button className="btn-primary" style={{ background: '#b91c1c', display: 'flex', alignItems: 'center', gap: '12px', borderRadius: '8px', padding: '12px 25px' }} onClick={() => handleDownloadReport('research_area')}>
                        <Download size={20} /> Download Report
                      </button>
                      <button className="btn-primary" style={{ background: '#000', borderRadius: '8px' }} onClick={() => setResearchResult(null)}>Reset Profile</button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* ========== SCIENTIFIC TITLE GENERATOR - STEP 1 (FULLY INDEPENDENT) ========== */}
            {page === 'scientific_title' && scientificStep === 1 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key="sci-title-step1">
                {/* Hidden file input for upload mode */}
                <input type="file" ref={sciFileInputRef} style={{ display: 'none' }} multiple accept=".pdf"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files);
                    if (!files.length) return;
                    setLoading(true);

                    if (sciGenPath === 'single_upload' || sciGenMode === 'upload' && sciGenPath === 'inputs') {
                      // Single Upload logic: Extract title and go to validation
                      const f = files[0];
                      const newPaper = { id: Math.random(), title: f.name, status: 'extracting', size: formatSize(f.size) };
                      setSciPaperResults([newPaper]);
                      const formData = new FormData();
                      formData.append('file', f);
                      formData.append('s3_file_name', f.name);
                      try {
                        const resp = await fetch('/api/upload-file', { method: 'POST', body: formData });
                        const data = await resp.json();
                        if (data.s3_url) {
                          const extResp = await fetch('/api/extract-title', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urlLR: data.s3_url }) });
                          const extData = await extResp.json();
                          const title = extData.results?.title || f.name;
                          setSciTitleResults([{ title }]);
                          addLog('agent', `Paper uploaded. Title extracted: "${title}". Proceeding to validation...`);
                          handleSelectAnchorTitle(0);
                        }
                      } catch (err) { addLog('system', 'Upload failed: ' + err.message); }
                    } else {
                      // Multi Upload logic: Upload multiple and show for selection
                      const paperList = [];
                      for (const f of files) {
                        const formData = new FormData();
                        formData.append('file', f);
                        formData.append('s3_file_name', f.name);
                        try {
                          const resp = await fetch('/api/upload-file', { method: 'POST', body: formData });
                          const data = await resp.json();
                          paperList.push({
                            title: f.name,
                            link: data.s3_url,
                            status: 'ready',
                            size: formatSize(f.size)
                          });
                        } catch (err) { addLog('system', `Failed to upload ${f.name}`); }
                      }
                      setSciPaperResults(paperList);
                      addLog('agent', `Uploaded ${paperList.length} papers. Select up to 3 to generate titles.`);
                    }
                    setLoading(false);
                  }}
                />

                {/* Phase 1: Tier-I Generation Form */}
                {!sciTitleResults && sciGenMode !== 'advanced' && (
                  <div className="form-section">
                    <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', padding: '10px 24px', borderRadius: '50px', marginBottom: '1.5rem' }}>
                        <ShieldCheck size={20} color="white" />
                        <span style={{ color: 'white', fontWeight: 800, fontSize: '14px', letterSpacing: '0.05em' }}>PHASE 1: TIER-I TITLE GENERATION</span>
                      </div>
                      <h1 style={{ fontSize: '2.5rem', fontWeight: 900, color: 'white', marginBottom: '0.75rem' }}>Tier-I Title Generation</h1>
                      <p style={{ color: '#94a3b8', fontSize: '1.1rem' }}>Enter your research context to generate 5 base titles for deep validation.</p>
                    </div>

                    <div className="glass-card premium-card" style={{ textAlign: 'left' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Education *</label>
                            <select className="premium-input" value={sciTitleData.education} onChange={e => setSciTitleData({ ...sciTitleData, education: e.target.value })}>
                              <option value="">Select Education</option>
                              <option>Master's</option>
                              <option>PhD</option>
                            </select>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Course</label>
                            <input className="premium-input" placeholder="Enter your course (Optional)" value={sciTitleData.course} onChange={e => setSciTitleData({ ...sciTitleData, course: e.target.value })} />
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Area of Interest / Subject <span style={{ color: '#f87171' }}>*</span></label>
                          <textarea className="premium-input" style={{ minHeight: '90px' }} placeholder="e.g., Improving self-concept among hearing-impaired students..." value={sciTitleData.subject} onChange={e => setSciTitleData(p => ({ ...p, subject: e.target.value }))} />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Specialization / Domain <span style={{ color: '#f87171' }}>*</span></label>
                          <select className="premium-input" value={sciTitleData.specialization} onChange={e => setSciTitleData(p => ({ ...p, specialization: e.target.value }))}>
                            <option value="">Select domain</option>
                            <option>Science &amp; Technology</option>
                            <option>Medical &amp; Health</option>
                            <option>Social Sciences</option>
                            <option>Arts &amp; Humanities</option>
                            <option>Business &amp; Management</option>
                          </select>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Keywords <span style={{ color: '#f87171' }}>*</span></label>
                          <div style={{ display: 'flex', gap: '10px' }}>
                            <input className="premium-input" placeholder="Add keyword and press Enter" value={sciTitleData.currentKeyword} onChange={e => setSciTitleData(p => ({ ...p, currentKeyword: e.target.value }))} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), setSciTitleData(p => ({ ...p, keywords: [...p.keywords, p.currentKeyword], currentKeyword: '' })))} />
                            <button className="btn-primary" style={{ background: '#6366f1', padding: '10px' }} onClick={() => setSciTitleData(p => ({ ...p, keywords: [...p.keywords, p.currentKeyword], currentKeyword: '' }))}><Plus size={20} /></button>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>{sciTitleData.keywords.map((k, i) => <span key={i} className="tag">{k}</span>)}</div>
                        </div>

                        <button className="btn-primary" style={{ background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', height: '54px', borderRadius: '12px', fontSize: '18px', fontWeight: 700, marginTop: '1rem' }}
                          onClick={handleRunScientificTier1}>
                          <Sparkles size={20} style={{ marginRight: '8px' }} /> {loading ? "Generating..." : "Generate 5 Tier-I Titles"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}



                {/* Advanced Search Form */}
                {sciGenMode === 'advanced' && !sciTitleResults && (!sciPaperResults || sciPaperResults.length === 0) && (
                  <div className="form-section">
                    <button onClick={() => { setSciGenMode(null); setSciGenPath('inputs'); }} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', marginBottom: '1rem' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                    </button>

                    <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
                      <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'white' }}>Discover Scientific Research</h1>
                      <p style={{ fontSize: '1.1rem', color: '#94a3b8', maxWidth: '700px', margin: '1rem auto 2.5rem' }}>
                        Deep search across academic databases to build a solid foundation for your title.
                      </p>

                      <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', marginBottom: '3rem' }}>
                        <button className="btn-primary" style={{ background: sciGenPath === 'simple_search' ? '#4f46e5' : '#1e1b4b', padding: '10px 25px', borderRadius: '10px' }} onClick={() => setSciGenPath('simple_search')}>Simple Search</button>
                        <button className="btn-primary" style={{ background: (sciGenPath === 'advanced_deep' || sciGenPath === 'inputs') ? '#4f46e5' : '#1e1b4b', padding: '10px 25px', borderRadius: '10px' }} onClick={() => setSciGenPath('advanced_deep')}>Deep Search</button>
                      </div>
                    </div>

                    <div className="glass-card premium-card" style={{ textAlign: 'left' }}>
                      {sciGenPath === 'simple_search' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Subject *</label>
                              <input className="premium-input" placeholder="e.g. computer science" value={sciTitleData.subject} onChange={e => setSciTitleData({ ...sciTitleData, subject: e.target.value })} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Research Title / Topic</label>
                              <input className="premium-input" placeholder="e.g. Impact of AI on Healthcare" value={sciTitleData.title} onChange={e => setSciTitleData({ ...sciTitleData, title: e.target.value })} />
                            </div>
                          </div>
                          <button className="btn-primary" style={{ background: 'linear-gradient(135deg,#059669,#10b981)', height: '54px', borderRadius: '12px', fontSize: '18px', fontWeight: 700 }}
                            onClick={async () => {
                              if (!sciTitleData.subject) return addLog('system', "Subject is required");
                              setLoading(true);
                              try {
                                const resp = await fetch('/api/generate-titles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: 'advanced_simple', subject: sciTitleData.subject, title: sciTitleData.title }) });
                                const data = await resp.json();
                                setSciPaperResults(data.papers || []);
                                addLog('agent', `Found ${data.papers?.length || 0} papers.`);
                              } catch (e) { addLog('system', 'Search failed: ' + e.message); }
                              finally { setLoading(false); }
                            }}>
                            <Search size={20} style={{ marginRight: '8px' }} /> Run Simple Search
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}><label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Subject *</label><input className="premium-input" placeholder="e.g. Computer Science" value={sciTitleData.subject} onChange={e => setSciTitleData(p => ({ ...p, subject: e.target.value }))} /></div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}><label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Specialization *</label><input className="premium-input" placeholder="e.g. Machine Learning" value={sciTitleData.specialization} onChange={e => setSciTitleData(p => ({ ...p, specialization: e.target.value }))} /></div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}><label style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Keywords *</label><input className="premium-input" placeholder="Comma separated" value={sciTitleData.keywords.join(', ')} onChange={e => setSciTitleData(p => ({ ...p, keywords: e.target.value.split(',').map(s => s.trim()) }))} /></div>
                          </div>
                          <button className="btn-primary" style={{ background: 'linear-gradient(135deg,#059669,#10b981)', height: '54px', borderRadius: '12px', fontSize: '18px', fontWeight: 700 }}
                            onClick={async () => {
                              if (!sciTitleData.subject || !sciTitleData.specialization) return addLog('system', "Subject and Specialization are required");
                              setLoading(true);
                              try {
                                const resp = await fetch('/api/generate-titles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: 'advanced_deep', subject: sciTitleData.subject, specialization: sciTitleData.specialization, keywords: sciTitleData.keywords }) });
                                const data = await resp.json();
                                setSciPaperResults(data.papers || []);
                                addLog('agent', `Found ${data.papers?.length || 0} papers. Select up to 3 for deep analysis.`);
                              } catch (e) { addLog('system', 'Search failed: ' + e.message); }
                              finally { setLoading(false); }
                            }}>
                            <Search size={20} style={{ marginRight: '8px' }} /> Run Deep Search
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Upload Mode */}
                {sciGenMode === 'upload' && !sciTitleResults && (!sciPaperResults || sciPaperResults.length === 0) && (
                  <div className="form-section">
                    <button onClick={() => { setSciGenMode(null); setSciGenPath('inputs'); }} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', marginBottom: '1rem' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                    </button>

                    <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
                      <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'white' }}>Upload Research Papers</h1>
                      <p style={{ fontSize: '1.1rem', color: '#94a3b8', maxWidth: '700px', margin: '1rem auto 2.5rem' }}>
                        Provide your own literature to extract and validate titles.
                      </p>

                      <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', marginBottom: '3rem' }}>
                        <button className="btn-primary" style={{ background: (sciGenPath === 'single_upload' || sciGenPath === 'inputs') ? '#4f46e5' : '#1e1b4b', padding: '10px 25px', borderRadius: '10px' }} onClick={() => setSciGenPath('single_upload')}>Single Upload</button>
                        <button className="btn-primary" style={{ background: sciGenPath === 'multi_upload' ? '#4f46e5' : '#1e1b4b', padding: '10px 25px', borderRadius: '10px' }} onClick={() => setSciGenPath('multi_upload')}>Multi Upload</button>
                      </div>
                    </div>

                    <div className="glass-card premium-card" style={{ textAlign: 'center', padding: '4rem 2rem', cursor: 'pointer' }} onClick={() => sciFileInputRef.current && sciFileInputRef.current.click()}>
                      <div style={{ width: '80px', height: '80px', background: 'linear-gradient(135deg,#9333ea,#c084fc)', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                        <Upload size={36} color="white" />
                      </div>
                      <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'white', marginBottom: '0.5rem' }}>
                        {sciGenPath === 'multi_upload' ? 'Upload Multiple PDFs' : 'Upload Single PDF'}
                      </h3>
                      <p style={{ color: '#94a3b8', fontSize: '14px' }}>
                        {sciGenPath === 'multi_upload'
                          ? 'Upload multiple papers to analyze and generate novel titles.'
                          : 'Upload a paper to extract its title and jump directly to validation.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Advanced & Multi-Upload: Paper Selection */}
                {(sciGenMode === 'advanced' || sciGenMode === 'upload') && sciPaperResults && sciPaperResults.length > 0 && !sciTitleResults && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                      <h2 style={{ color: 'white', fontWeight: 800 }}>Found {sciPaperResults.length} Papers — Select up to 3</h2>
                      <button onClick={() => setSciPaperResults(null)} style={{ background: '#f1f5f9', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>Back</button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
                      {sciPaperResults.map((p, i) => {
                        const isSel = sciSelectedPapers.includes(i);
                        return (
                          <div key={i} onClick={() => setSciSelectedPapers(prev => isSel ? prev.filter(x => x !== i) : prev.length < 3 ? [...prev, i] : prev)}
                            style={{ background: 'white', borderRadius: '16px', padding: '1.5rem 2rem', cursor: 'pointer', border: isSel ? '2px solid #6366f1' : '1px solid #e2e8f0', position: 'relative' }}>
                            {isSel && <div style={{ position: 'absolute', top: '1rem', right: '1rem', background: '#6366f1', color: 'white', borderRadius: '50%', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>{sciSelectedPapers.indexOf(i) + 1}</div>}
                            <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>{p.title || p.PaperTitle}</h4>
                            <p style={{ color: '#64748b', fontSize: '13px' }}>{p.authors || p.author}</p>
                          </div>
                        );
                      })}
                    </div>
                    <button className="btn-primary" disabled={sciSelectedPapers.length === 0 || loading}
                      style={{ background: sciSelectedPapers.length > 0 ? 'linear-gradient(135deg,#4f46e5,#7c3aed)' : '#cbd5e1', padding: '16px 40px', borderRadius: '12px', fontSize: '16px', fontWeight: 700, width: '100%' }}
                      onClick={async () => {
                        setLoading(true);
                        try {
                          const selected = sciSelectedPapers.map(idx => sciPaperResults[idx]);
                          const resp = await fetch('/api/analyze-papers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ selected_papers: selected }) });
                          const data = await resp.json();
                          const kw = sciTitleData.keywords.length > 0 ? sciTitleData.keywords : selected.flatMap(p => (p.title || '').split(' ').filter(w => w.length > 4).slice(0, 3)).slice(0, 10);
                          const resp2 = await fetch('/api/generate-proposals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ analysis: data.analysis || [], specialization: sciTitleData.specialization, keywords: kw, subject: sciTitleData.subject }) });
                          const data2 = await resp2.json();
                          const list = data2.research_titles || data2.results?.research_titles || data2.proposals || data2.results || [];
                          const normalized = (Array.isArray(list) ? list : []).map(t => typeof t === 'string' ? { title: t } : { ...t, title: t.title || t.Title || 'Untitled' });
                          setSciTitleResults(normalized.length > 0 ? normalized : null);
                          if (!normalized.length) addLog('agent', 'No titles generated from selected papers.');
                        } catch (e) { addLog('system', 'Analysis failed: ' + e.message); }
                        finally { setLoading(false); }
                      }}>
                      <Sparkles size={20} style={{ marginRight: '8px' }} /> Analyze & Generate Titles
                    </button>
                  </div>
                )}

                {/* Generated Title Results (Phase 1) */}
                {sciTitleResults && sciTitleResults.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                      <div>
                        <h2 style={{ color: 'white', fontWeight: 900, fontSize: '1.8rem', margin: 0 }}>
                          {sciIsBulkView ? (sciViewingBulkOriginal ? "Original Title Set" : "Refined Title Set") : "Tier-I Base Titles"}
                        </h2>
                        <p style={{ color: '#94a3b8', margin: '4px 0 0 0' }}>
                          {sciIsBulkView
                            ? (sciViewingBulkOriginal ? "Viewing original titles before bulk refinement." : "Viewing improved variations based on your favorites.")
                            : "Refine your selections or choose a Final Temp Title anchor."}
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        {sciIsBulkView && (
                          <button
                            onClick={() => {
                              if (sciViewingBulkOriginal) {
                                setSciTitleResults(sciImprovedTitleSet || []); // This might need history tracking but for now simple toggle
                                setSciViewingBulkOriginal(false);
                              } else {
                                setSciTitleResults(sciOriginalTitleResults);
                                setSciViewingBulkOriginal(true);
                              }
                            }}
                            style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700 }}
                          >
                            {sciViewingBulkOriginal ? "View Improved Set" : "View Original Set"}
                          </button>
                        )}
                        <button onClick={() => { setSciTitleResults(null); setSciPaperResults(null); setSciSelectedPapers([]); setSciSelectedTitles([]); setSciIsBulkView(false); setSciOriginalTitleResults(null); setSciImprovedTitleSet(null); setSciViewingBulkOriginal(false); }} style={{ background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.2)', padding: '10px 20px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600 }}>↩ Reset</button>
                        {sciSelectedTitles.length > 1 && !sciIsBulkView && (
                          <button className="btn-primary" onClick={handleSciMultiImprove} style={{ background: '#6366f1', padding: '10px 24px', borderRadius: '12px', fontWeight: 700 }}>
                            Improve Selected ({sciSelectedTitles.length})
                          </button>
                        )}
                      </div>
                    </div>



                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '3rem' }}>
                      {sciTitleResults.map((originalT, i) => {
                        const improvedT = sciImprovedTitles[i];
                        const isOriginal = sciViewingOriginal.has(i) || !improvedT;
                        const t = isOriginal ? originalT : improvedT;

                        const isSelected = sciSelectedTitles.includes(i);
                        const isImproving = sciImprovingIndex === i;

                        return (
                          <div key={i} style={{
                            background: 'white',
                            borderRadius: '24px',
                            padding: '2rem',
                            border: isSelected ? '2px solid #6366f1' : '1px solid #e2e8f0',
                            boxShadow: isSelected ? '0 10px 30px rgba(99,102,241,0.1)' : '0 4px 20px rgba(0,0,0,0.06)',
                            transition: 'all 0.2s ease',
                            position: 'relative'
                          }}>
                            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start' }}>
                              {/* Selection Checkbox */}
                              <div
                                onClick={() => setSciSelectedTitles(prev => isSelected ? prev.filter(x => x !== i) : [...prev, i])}
                                style={{
                                  width: '24px', height: '24px', borderRadius: '6px', border: '2px solid #6366f1',
                                  background: isSelected ? '#6366f1' : 'transparent', cursor: 'pointer', flexShrink: 0, marginTop: '4px',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white'
                                }}>
                                {isSelected && <Check size={16} strokeWidth={4} />}
                              </div>

                              <div style={{ flex: 1 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <div style={{ background: '#f1f5f9', color: '#6366f1', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase' }}>Option 0{i + 1}</div>
                                    {(improvedT || (sciIsBulkView && !sciViewingBulkOriginal)) && !isOriginal && <div style={{ background: 'linear-gradient(135deg,#4f46e5,#7c3aed)', color: 'white', padding: '4px 12px', borderRadius: '20px', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase' }}>Improved</div>}
                                  </div>


                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    {improvedT && (
                                      <button
                                        onClick={() => setSciViewingOriginal(prev => { const next = new Set(prev); if (isOriginal) next.delete(i); else next.add(i); return next; })}
                                        style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                                      >
                                        {isOriginal ? 'View Improved' : 'View Original'}
                                      </button>
                                    )}
                                    <button onClick={() => setSciImprovingIndex(isImproving ? null : i)} style={{ background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                                      {isImproving ? 'Cancel' : 'Refine'}
                                    </button>
                                    <button className="btn-primary"
                                      style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)', padding: '8px 18px', borderRadius: '10px', fontSize: '13px', fontWeight: 700 }}
                                      onClick={() => { setScientificTitleAnchor(t); setGenPath('scientific_title_phase2'); setScientificStep(2); setPage('scientific_title'); handleRunScientificLitAnalysis(t.title); }}>
                                      Select as Anchor <ChevronRight size={14} style={{ marginLeft: '4px' }} />
                                    </button>
                                  </div>
                                </div>

                                <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.4, margin: 0 }}>{t.title}</h3>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
                                  <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
                                    <h4 style={{ fontSize: '12px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>Novelty Context</h4>
                                    <p style={{ color: '#475569', fontSize: '13px', margin: 0, lineHeight: 1.5 }}>{Array.isArray(t.novelty) ? t.novelty[0] : (t.novelty || "Scientific novelty identified in contextual integration.")}</p>
                                  </div>
                                  <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
                                    <h4 style={{ fontSize: '12px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '8px' }}>Implementation Gap</h4>
                                    <p style={{ color: '#475569', fontSize: '13px', margin: 0, lineHeight: 1.5 }}>{Array.isArray(t.problem_gaps) ? t.problem_gaps[0] : (t.problem_gaps || "Addressed gaps align with Phase 1 keywords.")}</p>
                                  </div>
                                </div>

                                {/* Improvement Input Panel */}
                                {isImproving && (
                                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: '1.5rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1px solid #6366f1' }}>
                                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
                                      <div style={{ flex: 1 }}>
                                        <label style={{ fontSize: '12px', fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', display: 'block', marginBottom: '10px' }}>Your Feedback / Refinement Remarks</label>
                                        <textarea
                                          className="premium-input"
                                          placeholder="e.g., Focus more on the neural network aspect or make the title more concise..."
                                          value={sciImproveFeedback}
                                          onChange={e => setSciImproveFeedback(e.target.value)}
                                          style={{ minHeight: '60px', background: 'white' }}
                                        />
                                      </div>
                                      <button className="btn-primary" onClick={() => handleSciImproveTitle(i)} disabled={loading} style={{ background: '#6366f1', height: '60px', padding: '0 24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        {loading && sciImprovingIndex === i ? <RefreshCw className="animate-spin" size={16} /> : <Sparkles size={16} />}
                                        {loading && sciImprovingIndex === i ? "" : "Submit Refinement"}
                                      </button>
                                    </div>
                                  </motion.div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* Scientific Title (Validation) Journey - Phases 2-5 */}
            {(page === 'scientific_title' && (scientificStep === 2 || scientificStep === 3)) && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ padding: '0 3rem 4rem' }}>
                <ScientificTitleGenerator
                  genPath={genPath}
                  scientificTitleAnchor={scientificTitleAnchor}
                  scientificTitleTable={scientificTitleTable}
                  scientificTitleRefinedTitles={scientificTitleRefinedTitles}
                  scientificTitleScientificScores={scientificTitleScientificScores}
                  scientificTitlePatentScores={scientificTitlePatentScores}
                  scientificTitleValidatedGaps={scientificTitleValidatedGaps}
                  loading={loading}
                  onRunAnalysis={handleRunScientificLitAnalysis}
                  onGenerateTier2={handleGenerateTier2Titles}
                  onRunScientificScoring={handleRunScientificScoring}
                  onRunPatentValidation={handleRunPatentValidation}
                />
              </motion.div>
            )}
            {/* ========== END SCIENTIFIC TITLE HUB BLOCKS ========== */}

            {(page === 'title_generator') && (!titleResults || titleResults.length === 0) && (!paperResults || paperResults.length === 0) && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key="generator" className="form-section">

                {/* Back Arrow */}
                <div style={{ marginBottom: '1rem' }}>
                  <button onClick={() => setPage('dashboard')} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                  </button>
                </div>

                {genPath === 'instant' ? (
                  <h1 style={{ marginBottom: '2.5rem', textAlign: 'center' }}>AI Title Generator</h1>
                ) : (
                  <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
                    <h1 style={{ fontSize: '3.5rem', fontWeight: 800, color: '#e11d48', letterSpacing: '-2px' }}>Discover Research Like Never Before</h1>
                    <p style={{ fontSize: '1.2rem', color: '#475569', maxWidth: '700px', margin: '1rem auto 2.5rem' }}>
                      The most advanced research platform powered by AI - bringing the world's knowledge to your fingertips
                    </p>

                    <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', marginBottom: '3rem' }}>
                      <button className="btn-primary" style={{ background: '#b91c1c', padding: '8px 20px', fontSize: '14px', borderRadius: '10px' }} onClick={() => setGenPath('instant')}>Back</button>
                      <button className="btn-primary" style={{ background: genPath === 'simple_search' ? '#b91c1c' : '#800000', padding: '8px 25px', fontSize: '14px', borderRadius: '10px' }} onClick={() => setGenPath('simple_search')}>Simple Search</button>
                      <button className="btn-primary" style={{ background: genPath === 'advanced_deep' ? '#b91c1c' : '#800000', padding: '8px 25px', fontSize: '14px', borderRadius: '10px' }} onClick={() => setGenPath('advanced_deep')}>Deep Search</button>
                    </div>
                  </div>
                )}

                <div className="discovery-view">
                  <div className="glass-card premium-card" style={{ textAlign: 'left', background: genPath === 'instant' ? 'rgba(255, 255, 255, 0.02)' : 'white' }}>
                    {genPath === 'instant' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                          <FormInput label="Education" required info whiteLabel>
                            <select className="premium-input" value={titleData.education} onChange={e => setTitleData({ ...titleData, education: e.target.value })}>
                              <option value="">Select Education</option>
                              <option>Master's</option>
                              <option>PhD</option>
                            </select>
                          </FormInput>
                          <FormInput label="Course" info whiteLabel>
                            <input className="premium-input" placeholder="Enter your course (Optional)" value={titleData.course} onChange={e => setTitleData({ ...titleData, course: e.target.value })} />
                          </FormInput>
                        </div>

                        <FormInput label="Area of Interest" required whiteLabel>
                          <textarea className="premium-input" style={{ minHeight: '100px' }} placeholder="E.g., Improving self-concept among hearing-impaired students..." value={titleData.areaOfInterest} onChange={e => setTitleData({ ...titleData, areaOfInterest: e.target.value })} />
                        </FormInput>

                        <FormInput label="Specialization / Domain" required whiteLabel>
                          <select className="premium-input" value={titleData.domain} onChange={e => setTitleData({ ...titleData, domain: e.target.value })}>
                            <option value="">Select domain</option>
                            <option>Science & Technology</option>
                            <option>Medical & Health</option>
                            <option>Social Sciences</option>
                            <option>Arts & Humanities</option>
                            <option>Business & Management</option>
                          </select>
                        </FormInput>

                        <FormInput label="Research Keywords" required whiteLabel>
                          <div style={{ display: 'flex', gap: '10px' }}>
                            <input className="premium-input" placeholder="Add a keyword and press Enter" value={titleData.currentKeyword} onChange={e => setTitleData({ ...titleData, currentKeyword: e.target.value })} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), setTitleData(p => ({ ...p, keywords: [...p.keywords, p.currentKeyword], currentKeyword: '' })))} />
                            <button className="btn-primary" style={{ background: '#e11d48', padding: '10px' }} onClick={() => setTitleData(p => ({ ...p, keywords: [...p.keywords, p.currentKeyword], currentKeyword: '' }))}><Plus size={20} /></button>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>{titleData.keywords.map((k, i) => (<span key={i} className="tag">{k}</span>))}</div>
                        </FormInput>

                        <FormInput label="Scope of Work" whiteLabel>
                          <textarea className="premium-input" style={{ minHeight: '80px' }} placeholder="Describe scope of work (optional)" value={titleData.scopeOfWork} onChange={e => setTitleData({ ...titleData, scopeOfWork: e.target.value })} />
                        </FormInput>

                        <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                          <button className="btn-primary" style={{ flex: 1, background: '#e11d48', height: '54px', borderRadius: '12px', fontSize: '18px', fontWeight: 700 }} onClick={() => handleGenerate('instant')}>
                            <Sparkles size={20} style={{ marginRight: '8px' }} /> Generate Titles
                          </button>
                          <button className="btn-primary" style={{ flex: 1, background: 'linear-gradient(to right, #9f1239, #e11d48)', height: '54px', borderRadius: '12px', fontSize: '18px', fontWeight: 700 }} onClick={() => setGenPath('advanced_deep')}>
                            <Search size={20} style={{ marginRight: '8px' }} /> Advanced Generation
                          </button>
                        </div>
                      </div>
                    )}

                    {genPath === 'simple_search' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <FormInput label="Subject">
                          <input className="premium-input" placeholder="computer science" value={titleData.areaOfInterest} onChange={e => setTitleData({ ...titleData, areaOfInterest: e.target.value })} />
                        </FormInput>
                        <FormInput label="Title">
                          <input className="premium-input" placeholder="Enter a title related to your subject" value={titleData.domain} onChange={e => setTitleData({ ...titleData, domain: e.target.value })} />
                        </FormInput>
                        <button className="btn-primary" style={{ width: 'fit-content', background: '#e11d48', padding: '12px 25px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px', marginTop: '0.5rem' }} onClick={() => handleGenerate('advanced_simple')}>
                          <Search size={20} /> Simple Search
                        </button>
                      </div>
                    )}

                    {genPath === 'advanced_deep' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '20px' }}>
                          <FormInput label="Subject" required><input className="premium-input" placeholder="e.g. Computer Science" value={titleData.areaOfInterest} onChange={e => setTitleData({ ...titleData, areaOfInterest: e.target.value })} /></FormInput>
                          <FormInput label="Specialization" required><input className="premium-input" placeholder="e.g. Machine Learning" value={titleData.domain} onChange={e => setTitleData({ ...titleData, domain: e.target.value })} /></FormInput>
                          <FormInput label="Keywords" required><input className="premium-input" placeholder="Separate with commas (neural, network, ai)" value={titleData.keywords.join(', ')} onChange={e => setTitleData({ ...titleData, keywords: e.target.value.split(',').map(s => s.trim()) })} /></FormInput>
                        </div>
                        <button className="btn-primary" style={{ width: 'fit-content', background: '#e11d48', padding: '12px 30px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => handleGenerate('advanced_deep')}><Search size={18} /> Deep Search</button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {(page === 'title_generator') && paperResults?.length > 0 && (!analysisResults) && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} key="papers" style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                  <div>
                    <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#1e293b', marginBottom: '4px' }}>Literature Review Insights</h1>
                    <p style={{ fontSize: '14px', color: '#64748b' }}>Select up to 3 papers for deep analysis</p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '2rem', alignItems: 'start' }}>
                  {/* Paper Cards */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                    {paperResults.map((p, i) => {
                      const isSelected = selectedPapers.includes(i);
                      const isExpanded = expandedPaper === i;

                      return (
                        <div key={i} className="glass-card" onClick={() => setExpandedPaper(isExpanded ? null : i)}
                          style={{
                            padding: '2rem', background: 'white', cursor: 'pointer', position: 'relative',
                            border: isSelected ? '1px solid #d1d5db' : '1px solid #e2e8f0',
                            borderRadius: '16px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                            transition: 'all 0.2s ease',
                            display: 'flex', flexDirection: 'column', gap: '1rem'
                          }}>
                          {/* Top right red square checkbox */}
                          <div
                            onClick={(e) => { e.stopPropagation(); togglePaper(i); }}
                            style={{
                              position: 'absolute', right: '2rem', top: '2rem',
                              width: '24px', height: '24px', borderRadius: '6px',
                              background: isSelected ? '#dc2626' : '#ef4444',
                              cursor: 'pointer', transition: 'transform 0.1s',
                              transform: isSelected ? 'scale(0.95)' : 'none',
                              display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>
                            {isSelected && <CheckCircle size={16} color="white" />}
                          </div>

                          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', width: '90%', margin: 0 }}>
                            {p.title || p.PaperTitle}
                          </h2>
                          <p style={{ color: '#6366f1', fontSize: '14px', margin: 0 }}>
                            {p.authors || p.author || 'N/A'}
                          </p>

                          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ background: '#dbeafe', color: '#1e40af', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 600 }}>
                              {p.year || '2026'}
                            </span>
                            <span style={{ background: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 600 }}>
                              Cross Ref
                            </span>
                            <span style={{ background: '#f3e8ff', color: '#6b21a8', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 600 }}>
                              Similarity: {p.similarity || '19.8%'}
                            </span>
                            <span style={{ background: '#fef08a', color: '#854d0e', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 600 }}>
                              Very Recent
                            </span>
                          </div>

                          {isExpanded && (
                            <div style={{ marginTop: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                              {(p.summary || p.abstract) && (
                                <p style={{ color: '#475569', fontSize: '14px', lineHeight: '1.7', margin: 0 }}>
                                  <strong style={{ fontWeight: 700, color: '#1e293b' }}>Abstract:</strong> {p.summary || p.abstract}
                                </p>
                              )}

                              {(p.methodology || p.Methodology) && (
                                <div style={{ marginTop: '0.5rem' }}>
                                  <h4 style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b', marginBottom: '4px' }}>Methodology:</h4>
                                  <p style={{ color: '#6366f1', fontSize: '14px', lineHeight: '1.6', margin: 0 }}>{p.methodology || p.Methodology}</p>
                                </div>
                              )}

                              {(p.novelty || p.Novelty) && (
                                <div style={{ marginTop: '0.5rem' }}>
                                  <h4 style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b', marginBottom: '4px' }}>Novelty:</h4>
                                  <p style={{ color: '#6366f1', fontSize: '14px', lineHeight: '1.6', margin: 0 }}>{p.novelty || p.Novelty}</p>
                                </div>
                              )}

                              {(p.identified_gaps || p.gaps) && (
                                <div style={{ marginTop: '0.5rem' }}>
                                  <h4 style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b', marginBottom: '4px' }}>Identified Gaps:</h4>
                                  <ul style={{ paddingLeft: '1.2rem', color: '#475569', fontSize: '14px', lineHeight: '1.8', margin: 0 }}>
                                    {(Array.isArray(p.identified_gaps || p.gaps)
                                      ? (p.identified_gaps || p.gaps)
                                      : String(p.identified_gaps || p.gaps).split('\n').filter(Boolean)
                                    ).map((g, gi) => <li key={gi}>{g}</li>)}
                                  </ul>
                                </div>
                              )}

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                                <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
                                  Published: 3/30/2026 &bull; <span style={{ color: p.link ? '#10b981' : '#ef4444' }}>PDF {p.link ? 'available' : 'not available'}</span>
                                </p>

                                <button
                                  className="btn-primary"
                                  style={{ background: '#6366f1', display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '8px', fontSize: '13px' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const url = p.link || p.url || '#';
                                    if (url !== '#') window.open(url, '_blank');
                                    else alert("No valid link found for this paper.");
                                  }}
                                >
                                  <ExternalLink size={16} /> View Paper
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Sticky Selected Papers Panel */}
                  <div style={{ position: 'sticky', top: '1rem' }}>
                    <div style={{
                      background: 'white', borderRadius: '16px',
                      border: '1px solid #e2e8f0', padding: '1.5rem',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
                    }}>
                      {/* Arrow icon */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem' }}>
                        <div style={{
                          background: '#6366f1', borderRadius: '8px',
                          width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                        </div>
                        <span style={{ fontWeight: 800, color: '#6366f1', fontSize: '15px' }}>
                          Selected Papers ({selectedPapers.length}/3)
                        </span>
                      </div>
                      <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', marginBottom: '1rem' }} />

                      {selectedPapers.length === 0 ? (
                        <p style={{ color: '#94a3b8', fontSize: '13px', textAlign: 'center', padding: '1rem 0' }}>
                          Click any paper to select it
                        </p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '1rem' }}>
                          {selectedPapers.map((idx, num) => {
                            const p = paperResults[idx];
                            return (
                              <div key={idx} style={{
                                display: 'flex', alignItems: 'flex-start', gap: '10px',
                                padding: '10px', borderRadius: '10px',
                                background: '#f8fafc', border: '1px solid #e2e8f0'
                              }}>
                                <div style={{
                                  minWidth: '26px', height: '26px', borderRadius: '50%',
                                  background: '#6366f1', color: 'white',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  fontWeight: 800, fontSize: '13px', flexShrink: 0
                                }}>{num + 1}</div>
                                <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b', lineHeight: '1.4' }}>
                                  {(p.title || p.PaperTitle || '').slice(0, 55)}{(p.title || p.PaperTitle || '').length > 55 ? '…' : ''}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {selectedPapers.length > 0 && selectedPapers.length < 3 && (
                        <p style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center', marginBottom: '0.5rem' }}>
                          {3 - selectedPapers.length} more paper{3 - selectedPapers.length !== 1 ? 's' : ''} can be selected
                        </p>
                      )}
                      {selectedPapers.length >= 3 && (
                        <p style={{ fontSize: '12px', color: '#16a34a', textAlign: 'center', fontWeight: 600, marginBottom: '0.5rem' }}>
                          Maximum 3 papers selected
                        </p>
                      )}

                      <button
                        className="btn-primary"
                        onClick={() => analyzePapers()}
                        disabled={selectedPapers.length === 0 || loading}
                        style={{
                          width: '100%', padding: '12px', borderRadius: '10px',
                          background: (selectedPapers.length > 0 && !loading) ? '#6366f1' : '#cbd5e1',
                          color: 'white', border: 'none',
                          fontSize: '14px', fontWeight: 700, marginTop: '0.5rem',
                          cursor: (selectedPapers.length > 0 && !loading) ? 'pointer' : 'not-allowed',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                          transition: 'all 0.2s'
                        }}>
                        {loading ? <RefreshCw size={16} className="animate-spin" /> : null}
                        {loading ? 'Analyzing Papers...' : 'Next'}
                      </button>

                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {(page === 'literature_review') && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key="literature">

                {/* Global Back Navigation */}
                <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 2rem' }}>
                  <button
                    onClick={() => {
                      if (lrStep === 5) setLrStep(4);
                      else if (lrStep === 4) setLrStep(3);
                      else if (lrStep === 3) setLitReviewMode('upload_choice');
                      else if (lrStep === 2) setLrStep(1);
                      else if (lrStep === 1) {
                        if (litReviewMode === 'upload_choice') setLitReviewMode('choice');
                        else setPage('dashboard');
                      }
                    }}
                    style={{
                      background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%',
                      width: '40px', height: '40px', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s',
                      color: '#64748b'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0,0,0,0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(0,0,0,0.05)'}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                  </button>
                </div>

                {/* 1. Header Section - COMPACT */}
                <div style={{ textAlign: 'center', marginBottom: !workspaceInitialized ? '2rem' : '3rem', marginTop: '0.5rem' }}>
                  <h1 style={{ fontSize: !workspaceInitialized ? '42px' : '48px', fontWeight: 900, marginBottom: '8px' }}>
                    <span style={{ color: '#d32f2f' }}>Research</span> Made Simple
                  </h1>
                  <p style={{ fontSize: '15px', color: '#64748b', maxWidth: '600px', margin: '0 auto', lineHeight: '1.5' }}>
                    {workspaceInitialized ? 'Generate intelligent synthesized literature reviews.' : 'Step into the future of scientific paper deconstruction.'}
                  </p>
                </div>



                {!workspaceInitialized && (
                  <div className="glass-card premium-card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '400px', margin: '0 auto', background: 'white', borderRadius: '24px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
                      <div style={{ background: 'rgba(211, 47, 47, 0.08)', padding: '1.5rem', borderRadius: '50%' }}>
                        <BookOpen size={40} color="#d32f2f" />
                      </div>
                      <button className="btn-primary" style={{ background: '#d32f2f', padding: '12px 32px', borderRadius: '12px', fontWeight: 800, fontSize: '15px' }} onClick={() => {
                        handleAgentAction("create_user_folder", {});
                      }}>
                        Set Up Literature Workspace
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 1: Selection Page (4 Options) */}


                {/* Step 1: Selection Page (Upload Choice - Only shown when requested) */}
                {workspaceInitialized && litReviewMode === 'upload_choice' && lrStep === 1 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '2rem', width: '100%', maxWidth: '800px', margin: '0 auto' }}>
                    <div className="glass-card premium-card hover-lift" onClick={() => { setLitReviewMode('single'); setLrStep(3); }} style={{ cursor: 'pointer', padding: '2.5rem', textAlign: 'center', background: 'white', border: '1px solid #e2e8f0', color: '#1e293b', borderRadius: '20px' }}>
                      <div style={{ background: 'rgba(99,102,241,0.1)', width: '60px', height: '60px', borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#6366f1' }}>
                        <FileText size={32} />
                      </div>
                      <h3 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '0.75rem' }}>Single Upload</h3>
                      <p style={{ opacity: 0.7, fontSize: '13px', lineHeight: '1.6' }}>Direct methodology deconstruction for one PDF.</p>
                      <button className="btn-primary" style={{ marginTop: '1.5rem', background: '#6366f1', width: '100%', borderRadius: '8px' }}>Upload Single PDF</button>
                    </div>
                    <div className="glass-card premium-card hover-lift" onClick={() => { setLitReviewMode('multiple'); setLrStep(3); }} style={{ cursor: 'pointer', padding: '2.5rem', textAlign: 'center', background: 'white', border: '1px solid #e2e8f0', color: '#1e293b', borderRadius: '20px' }}>
                      <div style={{ background: 'rgba(16,185,129,0.1)', width: '60px', height: '60px', borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#10b981' }}>
                        <FileUp size={32} />
                      </div>
                      <h3 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '0.75rem' }}>Multiple Upload</h3>
                      <p style={{ opacity: 0.7, fontSize: '13px', lineHeight: '1.6' }}>Synthesize insights across a batch of files.</p>
                      <button className="btn-primary" style={{ marginTop: '1.5rem', background: '#10b981', width: '100%', borderRadius: '8px' }}>Upload Folder</button>
                    </div>
                  </div>
                )}

                {/* Step 1: Your Details (Discovery Form - DEFAULT) */}
                {workspaceInitialized && (litReviewMode === 'choice' || litReviewMode === 'simple_search' || litReviewMode === 'deep_search') && lrStep === 1 && (
                  <div style={{ maxWidth: '1000px', margin: '0 auto' }}>

                    {/* Mode Toggles ABOVE Card */}
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                      <button
                        onClick={() => { setLitReviewSearchType('simple'); setLitReviewMode('simple_search'); }}
                        style={{
                          padding: '10px 24px', borderRadius: '12px', border: litReviewSearchType === 'simple' ? 'none' : '1px solid #e2e8f0',
                          background: litReviewSearchType === 'simple' ? '#d32f2f' : 'white',
                          color: litReviewSearchType === 'simple' ? 'white' : '#64748b',
                          fontWeight: 800, cursor: 'pointer', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', fontSize: '14px',
                          boxShadow: litReviewSearchType === 'simple' ? '0 4px 12px rgba(211,47,47,0.2)' : 'none'
                        }}>Simple Search</button>
                      <button
                        onClick={() => { setLitReviewSearchType('deep'); setLitReviewMode('deep_search'); }}
                        style={{
                          padding: '10px 24px', borderRadius: '12px', border: litReviewSearchType === 'deep' ? 'none' : '1px solid #e2e8f0',
                          background: litReviewSearchType === 'deep' ? '#d32f2f' : 'white',
                          color: litReviewSearchType === 'deep' ? 'white' : '#64748b',
                          fontWeight: 800, cursor: 'pointer', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', fontSize: '14px',
                          boxShadow: litReviewSearchType === 'deep' ? '0 4px 12px rgba(211,47,47,0.2)' : 'none'
                        }}>Deep Search</button>
                    </div>

                    <div className="glass-card premium-card" style={{ padding: '3rem', background: 'white', color: '#1e293b', borderRadius: '24px', boxShadow: '0 10px 40px rgba(0,0,0,0.06)', border: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', alignItems: 'flex-start' }}>

                        {litReviewSearchType === 'simple' ? (
                          <>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Subject</label>
                              <input
                                type="text"
                                value={lrSearchData.subject}
                                onChange={(e) => setLrSearchData({ ...lrSearchData, subject: e.target.value })}
                                placeholder="e.g. Healthcare"
                                style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '14px' }} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Title</label>
                              <input
                                type="text"
                                value={lrSearchData.topic}
                                onChange={(e) => setLrSearchData({ ...lrSearchData, topic: e.target.value })}
                                placeholder="e.g. AI in Medicine"
                                style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '14px' }} />
                            </div>
                          </>
                        ) : (
                          <>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Subject</label>
                              <input
                                type="text"
                                value={lrSearchData.subject}
                                onChange={(e) => setLrSearchData({ ...lrSearchData, subject: e.target.value })}
                                placeholder="e.g. Computer Science"
                                style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '14px' }} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Specialization</label>
                              <input
                                type="text"
                                value={lrSearchData.specialization}
                                onChange={(e) => setLrSearchData({ ...lrSearchData, specialization: e.target.value })}
                                placeholder="e.g. Neural Networks"
                                style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '14px' }} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', gridColumn: 'span 2' }}>
                              <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Keywords</label>
                              <input
                                type="text"
                                value={lrSearchData.keywords.join(', ')}
                                onChange={(e) => setLrSearchData({ ...lrSearchData, keywords: e.target.value.split(',').map(k => k.trim()) })}
                                placeholder="Separate with commas"
                                style={{ padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '14px' }} />
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions Below the Card */}
                    <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
                      <button
                        className="btn-primary"
                        onClick={() => handleLRDiscovery(litReviewSearchType === 'deep' ? 'deep' : 'simple')}
                        disabled={loading}
                        style={{
                          background: '#d32f2f', color: 'white', padding: '12px 40px',
                          borderRadius: '30px', border: 'none', fontWeight: 800, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 8px 25px rgba(211,47,47,0.2)'
                        }}>
                        <Search size={18} />
                        {loading ? 'Searching Reference Databases...' : 'Search Papers'}
                      </button>

                      <button
                        onClick={() => { setLitReviewMode('upload_choice'); setLrStep(1); }}
                        style={{
                          background: '#d32f2f', color: 'white', border: 'none',
                          padding: '8px 24px', borderRadius: '30px', fontWeight: 800, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '10px', transition: 'all 0.2s',
                          fontSize: '13px', boxShadow: '0 4px 15px rgba(211,47,47,0.15)'
                        }}
                      >
                        <Plus size={16} />
                        Click Here for External PDF Upload
                      </button>

                      {lrSearchResults && (
                        <button onClick={() => setLrStep(2)} style={{ border: 'none', background: 'none', color: '#1d4ed8', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline', fontSize: '14px' }}>
                          Show Results ({lrSearchResults.length})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Step 2: Select Papers (Results Display) */}
                {workspaceInitialized && lrSearchResults && lrStep === 2 && (
                  <>
                    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                        <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Found {lrSearchResults.length} Papers</h2>
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <button onClick={() => setLrStep(1)} style={{ background: '#f1f5f9', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}>Back to Search</button>
                          <button
                            disabled={lrSelectedResults.length === 0}
                            onClick={addPapersToReview}
                            style={{ background: lrSelectedResults.length > 0 ? '#1d4ed8' : '#cbd5e1', color: 'white', border: 'none', padding: '10px 24px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700 }}
                          >
                            Add {lrSelectedResults.length} Paper(s) to Review
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '1.5rem' }}>
                        {lrSearchResults.map((p, idx) => (
                          <div key={idx}
                            onClick={() => {
                              setLrSelectedResults(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]);
                            }}
                            className={`glass-card ${lrSelectedResults.includes(idx) ? 'selected-paper-card' : ''}`}
                            style={{
                              padding: '1.5rem', cursor: 'pointer', position: 'relative',
                              border: lrSelectedResults.includes(idx) ? '2.5px solid #dc2626' : '1px solid #e2e8f0',
                              background: lrSelectedResults.includes(idx) ? 'rgba(220, 38, 38, 0.02)' : 'white',
                              transition: 'all 0.3s ease'
                            }}>
                            {/* Selection Indicator: Numbered Red Circle */}
                            <div style={{
                              position: 'absolute', top: '15px', right: '15px',
                              background: lrSelectedResults.includes(idx) ? '#dc2626' : 'transparent',
                              color: 'white', border: lrSelectedResults.includes(idx) ? 'none' : '2px solid #ef4444',
                              borderRadius: '50%', width: '28px', height: '28px',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontWeight: 800, fontSize: '13px', transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                              transform: lrSelectedResults.includes(idx) ? 'scale(1.1)' : 'scale(1)',
                              boxShadow: lrSelectedResults.includes(idx) ? '0 4px 10px rgba(220,38,38,0.3)' : 'none'
                            }}>
                              {lrSelectedResults.includes(idx) ? (lrSelectedResults.indexOf(idx) + 1) : null}
                            </div>

                            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', width: '85%' }}>
                              <span style={{ fontSize: '10px', fontWeight: 800, background: '#f1f5f9', padding: '2px 8px', borderRadius: '10px', color: '#64748b' }}>
                                {(() => {
                                  const publishDate = new Date(p.published || p.year);
                                  return isNaN(publishDate) ? (p.year || 'N/A') : publishDate.getFullYear();
                                })()}
                              </span>
                              <span style={{ fontSize: '10px', fontWeight: 800, background: p.pdf_availabilty === 'Free PDF available' ? '#dcfce7' : '#fee2e2', padding: '2px 8px', borderRadius: '10px', color: p.pdf_availabilty === 'Free PDF available' ? '#166534' : '#991b1b' }}>
                                {p.pdf_availabilty === 'Free PDF available' ? 'PDF Available' : 'External Only'}
                              </span>
                              {p.cosine_similarity && (
                                <span style={{ fontSize: '10px', fontWeight: 800, background: '#f3e8ff', padding: '2px 8px', borderRadius: '10px', color: '#6b21a8' }}>
                                  Sim: {(p.cosine_similarity * 100).toFixed(1)}%
                                </span>
                              )}
                            </div>
                            <h4
                              onClick={(e) => {
                                e.stopPropagation();
                                setLrExpandedAbstracts(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]);
                              }}
                              style={{ fontSize: '15.5px', fontWeight: 800, marginBottom: '8px', color: '#1e293b', cursor: 'pointer', lineHeight: '1.4' }}>
                              {p.title}
                            </h4>
                            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px' }}>{p.authors}</p>
                            {lrExpandedAbstracts.includes(idx) && (
                              <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', marginBottom: '12px', borderLeft: '4px solid #dc2626' }}>
                                <p style={{ fontSize: '12px', color: '#475569', lineHeight: '1.6', margin: 0 }}>{p.summary ? p.summary : 'No summary available.'}</p>
                              </div>
                            )}
                            <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8' }}>Source: {p.source || 'Database'}</span>
                              <a href={p.link} target="_blank" onClick={(e) => e.stopPropagation()} style={{ fontSize: '11px', color: '#dc2626', fontWeight: 700, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                View Source <ExternalLink size={12} />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}



                {/* Step 3: Upload / Process Area */}
                {workspaceInitialized && (litReviewMode === 'single' || litReviewMode === 'multiple' || uploadedPapers.length > 0) && lrStep >= 3 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2rem', width: '100%' }}>

                    {litReviewMode === 'upload_choice' && uploadedPapers.length > 0 ? (
                      <div style={{ textAlign: 'center', maxWidth: '800px', margin: '2rem auto' }}>
                        <h2 style={{ fontSize: '28px', fontWeight: 900, marginBottom: '1.5rem', color: '#f8fafc' }}>
                          How would you like to review these {uploadedPapers.length} papers?
                        </h2>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                          <div className="glass-card premium-card hover-lift"
                            onClick={() => {
                              setLitReviewMode('single');
                              addLog('agent', "I've added the papers to your Single Analysis workspace. Which one would you like to start with?");
                            }}
                            style={{ cursor: 'pointer', padding: '2.5rem', background: 'white', borderRadius: '24px', border: '1px solid #e2e8f0' }}>
                            <div style={{ background: 'rgba(99,102,241,0.1)', width: '60px', height: '60px', borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#6366f1' }}>
                              <FileText size={32} />
                            </div>
                            <h3 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '0.75rem', color: '#1e293b' }}>Single Analysis</h3>
                            <p style={{ color: '#475569', fontSize: '13px', lineHeight: '1.6' }}>Deconstruct methodology one paper at a time.</p>
                          </div>
                          <div className="glass-card premium-card hover-lift"
                            onClick={() => {
                              setLitReviewMode('multiple');
                              addLog('agent', "Batch mode selected! I'm initiating analysis for all selected papers.");
                              const list = uploadedPapers || [];
                              const processAll = async () => {
                                for (const p of list) {
                                  if (p.status === 'ready') await handleStartDeconstruction(p.id);
                                }
                              };
                              processAll();
                            }}
                            style={{ cursor: 'pointer', padding: '2.5rem', background: 'white', borderRadius: '24px', border: '1px solid #e2e8f0' }}>
                            <div style={{ background: 'rgba(16,185,129,0.1)', width: '60px', height: '60px', borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#10b981' }}>
                              <FileUp size={32} />
                            </div>
                            <h3 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '0.75rem', color: '#1e293b' }}>Batch Synthesis</h3>
                            <p style={{ color: '#475569', fontSize: '13px', lineHeight: '1.6' }}>Cross-compare insights across the whole batch.</p>
                          </div>
                        </div>
                        <button onClick={() => { setUploadedPapers([]); setLrStep(2); }} style={{ marginTop: '2rem', background: 'none', border: 'none', color: '#64748b', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}>
                          Back to Search Results
                        </button>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: '850px', alignItems: 'center' }}>
                          <button onClick={() => setLitReviewMode('upload_choice')} style={{ background: 'transparent', border: 'none', color: '#6366f1', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 600 }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                            Change Upload Mode
                          </button>
                        </div>

                        <div style={{ background: 'white', borderRadius: '24px', boxShadow: '0 10px 40px rgba(0,0,0,0.06)', padding: '1.5rem', width: '100%', maxWidth: '850px' }}>
                          <div
                            onClick={() => fileInputRef.current && fileInputRef.current.click()}
                            style={{
                              border: '2px dashed #cbd5e1',
                              borderRadius: '16px',
                              padding: (uploadedPapers.length > 0 && litReviewMode !== 'upload_choice') ? '3rem 2rem' : '6rem 2rem',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              cursor: 'pointer',
                              background: '#ffffff',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.borderColor = '#94a3b8'}
                            onMouseLeave={(e) => e.currentTarget.style.borderColor = '#cbd5e1'}
                          >
                            <input
                              type="file"
                              ref={fileInputRef}
                              style={{ display: 'none' }}
                              onChange={handleFileUpload}
                              accept=".pdf,.docx,.doc,.txt"
                              multiple={litReviewMode === 'multiple'} />
                            <div style={{
                              width: '60px', height: '60px',
                              background: litReviewMode === 'multiple' ? '#10b981' : '#6366f1',
                              borderRadius: '50%', color: 'white', display: 'flex',
                              alignItems: 'center', justifyContent: 'center', marginBottom: '1rem'
                            }}>
                              {litReviewMode === 'multiple' ? <FileUp size={28} strokeWidth={2.5} /> : <FileText size={28} strokeWidth={2.5} />}
                            </div>
                            <h3 style={{ fontSize: '20px', color: '#1e293b', fontWeight: 800, marginBottom: '0.5rem' }}>
                              Upload {litReviewMode === 'multiple' ? 'More Papers' : 'New Paper'}
                            </h3>
                            <p style={{ color: '#64748b', fontSize: '14px' }}>
                              Add more files to your current {uploadedPapers.length > 0 ? 'review' : 'workspace'}
                            </p>
                          </div>
                        </div>
                      </>
                    )}

                    {/* Single Upload Layout */}
                    {uploadedPapers.length > 0 && litReviewMode === 'single' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', width: '100%', maxWidth: '850px' }}>
                        {uploadedPapers.map((paper) => {
                          if (paper.status !== 'complete') {
                            const completedSteps = paper.status === 'extracting' ? 3 : 1;
                            const progressPercent = (completedSteps / 5) * 100;
                            return (
                              <div key={paper.id} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                                {/* File info card — shown when ready (before deconstruction starts) */}
                                {paper.status === 'ready' && (
                                  <div style={{
                                    background: 'white', borderRadius: '16px',
                                    border: '1.5px solid #e2e8f0',
                                    boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
                                    overflow: 'hidden'
                                  }}>
                                    {/* Header stripe */}
                                    <div style={{ background: '#1e3a8a', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
                                      <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: '8px', padding: '6px 10px', display: 'flex', alignItems: 'center' }}>
                                        <FileText size={20} color="white" />
                                      </div>
                                      <div>
                                        <p style={{ margin: 0, fontSize: '11px', color: 'rgba(255,255,255,0.6)', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase' }}>File Uploaded Successfully</p>
                                        <p style={{ margin: 0, fontSize: '14px', color: 'white', fontWeight: 700, marginTop: '2px' }}>Ready for analysis</p>
                                      </div>
                                    </div>

                                    {/* File details */}
                                    <div style={{ padding: '1.5rem', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{ margin: '0 0 6px 0', fontSize: '11px', color: '#94a3b8', fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase' }}>Paper Title</p>
                                        <p style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b', lineHeight: '1.4', wordBreak: 'break-word' }}>
                                          {paper.title || 'Processing title...'}
                                        </p>
                                        {paper.size && (
                                          <span style={{ display: 'inline-block', marginTop: '8px', background: '#f1f5f9', color: '#64748b', fontSize: '12px', fontWeight: 600, padding: '3px 10px', borderRadius: '20px' }}>
                                            {paper.size}
                                          </span>
                                        )}
                                      </div>
                                      <button
                                        onClick={() => removePaper(paper.id)}
                                        style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '6px 8px', cursor: 'pointer', color: '#94a3b8', flexShrink: 0, transition: 'all 0.2s' }}
                                        onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = '#fca5a5'; }}
                                        onMouseLeave={e => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
                                        title="Remove file"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>

                                    {/* Start button */}
                                    <div style={{ padding: '0 1.5rem 1.5rem' }}>
                                      <button
                                        onClick={() => handleStartDeconstruction(paper.id)}
                                        style={{
                                          width: '100%', background: 'linear-gradient(135deg, #1e3a8a, #3b5fc0)',
                                          color: 'white', border: 'none', padding: '14px 24px',
                                          borderRadius: '10px', fontSize: '15px', fontWeight: 800,
                                          cursor: 'pointer', display: 'flex', alignItems: 'center',
                                          justifyContent: 'center', gap: '10px', transition: 'opacity 0.2s',
                                          boxShadow: '0 4px 14px rgba(30,58,138,0.35)'
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                                        onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                                      >
                                        <Sparkles size={18} /> Start Literature Review & Synthesis
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Progress bar — shown while extracting */}
                                {paper.status !== 'ready' && (
                                  <div style={{ background: 'white', borderRadius: '16px', padding: '2rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
                                    <div style={{ marginBottom: '1rem' }}>
                                      <p style={{ margin: '0 0 4px 0', fontSize: '13px', fontWeight: 700, color: '#64748b', letterSpacing: '0.5px' }}>Analyzing document...</p>
                                      <p style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>{paper.title || 'Processing...'}</p>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>Processing Document...</span>
                                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>{Math.round(progressPercent)}%</span>
                                    </div>
                                    <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                                      <div style={{ width: `${progressPercent}%`, height: '100%', background: '#10b981', borderRadius: '4px', transition: 'width 0.5s ease' }} />
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          }


                          return (
                            <div key={paper.id} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
                              <div style={{ background: 'white', borderRadius: '8px', padding: '2.5rem', border: '1px solid #1e293b', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>

                                <div style={{ border: '2px solid #ef4444', borderRadius: '4px', padding: '1.5rem', marginBottom: '2.5rem', textAlign: 'center', background: 'white' }}>
                                  <p style={{ fontSize: '18px', fontWeight: 800, color: '#ef4444', lineHeight: '1.4', margin: '0 0 8px 0' }}>{paper.title || "Unknown Title"}</p>
                                  <p style={{ fontSize: '11px', fontWeight: 700, color: '#475569', margin: 0, fontStyle: 'italic' }}>{paper.citation?.authors || "Authors unknown"}</p>
                                </div>

                                {[
                                  { title: 'Key Findings', content: paper.analysis?.key_findings || "No findings recorded." },
                                  { title: 'Methodology', content: paper.analysis?.methodology || "No methodology recorded." },
                                  { title: 'Novelty', content: paper.analysis?.novelty || "No novelty recorded." },
                                  { title: 'Research Summary', content: paper.analysis?.original_summary || paper.analysis?.summary_basic || "No research summary recorded." },
                                ].map((section, idx) => (
                                  <div key={idx} style={{ marginBottom: '2rem' }}>
                                    <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: '0 0 0.5rem 0' }}>{section.title}</h3>
                                    <hr style={{ border: 'none', borderTop: '2px solid #eaedf1', margin: '0 0 1rem 0' }} />
                                    <p style={{ fontSize: '13px', color: '#334155', lineHeight: '1.7', margin: 0 }}>{section.content}</p>
                                  </div>
                                ))}

                                <div style={{ marginBottom: '2rem' }}>
                                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: '0 0 0.5rem 0' }}>Research Gaps</h3>
                                  <hr style={{ border: 'none', borderTop: '2px solid #eaedf1', margin: '0 0 1rem 0' }} />
                                  <ul style={{ paddingLeft: '1.2rem', color: '#334155', fontSize: '13px', lineHeight: '1.7', margin: 0 }}>
                                    {(paper.analysis?.gaps || ["No gaps recorded."]).map((g, i) => (
                                      <li key={i} style={{ marginBottom: '4px' }}>{g}</li>
                                    ))}
                                  </ul>
                                </div>

                                <div style={{ marginBottom: '2rem' }}>
                                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: '0 0 0.5rem 0' }}>Study Objectives</h3>
                                  <hr style={{ border: 'none', borderTop: '2px solid #eaedf1', margin: '0 0 1rem 0' }} />
                                  <ol style={{ paddingLeft: '1.2rem', color: '#334155', fontSize: '13px', lineHeight: '1.7', margin: 0 }}>
                                    {(paper.analysis?.objectives || ["No objectives recorded."]).map((o, i) => (
                                      <li key={i} style={{ marginBottom: '4px' }}>{o}</li>
                                    ))}
                                  </ol>
                                </div>

                                <div style={{ marginBottom: '2rem' }}>
                                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: '0 0 0.5rem 0' }}>Citation</h3>
                                  <hr style={{ border: 'none', borderTop: '2px solid #eaedf1', margin: '0 0 1rem 0' }} />
                                  <p style={{ fontSize: '13px', color: '#334155', lineHeight: '1.7', margin: 0 }}>{paper.citation?.formatted || paper.citation?.raw || "Citation pending."}</p>
                                  {paper.citation?.url && (
                                    <a href={paper.citation.url} target="_blank" rel="noopener noreferrer" style={{ color: '#3b82f6', fontSize: '13px', display: 'inline-block', marginTop: '4px', wordBreak: 'break-all' }}>{paper.citation.url}</a>
                                  )}
                                </div>

                                <div style={{ display: 'flex', gap: '10px' }}>

                                  <button onClick={() => {
                                    handleGenerateSingleSummary(paper.id);
                                    setTimeout(() => {
                                      const el = document.getElementById(`summary-section-${paper.id}`);
                                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }, 300);
                                  }} disabled={paper.summaryLoading} style={{ background: '#dc2626', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '4px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    {paper.summaryLoading ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                    {paper.summaryLoading ? 'Generating...' : 'Generate Summary'}
                                  </button>
                                </div>
                              </div>

                              {(paper.summaryLoading || paper.analysis?.summary) && (
                                <div id={`summary-section-${paper.id}`} style={{ background: 'white', border: '2px solid #1e293b', borderRadius: '8px', padding: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    Summary {paper.summaryLoading && <RefreshCw size={16} className="animate-spin" color="#64748b" />}
                                  </h3>
                                  {paper.analysis?.summary ? (
                                    <>
                                      <p style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic', marginBottom: '1.25rem' }}>Citation: {paper.citation?.authors || paper.citation?.uploaded_pdf_authors || "Authors unknown"} ({paper.citation?.year || ""}).</p>
                                      <div style={{ fontSize: '13px', color: '#334155', lineHeight: '1.7', margin: 0, whiteSpace: 'pre-line' }}>{paper.analysis.summary}</div>
                                    </>
                                  ) : (
                                    <div style={{ color: '#94a3b8', fontSize: '14px', fontStyle: 'italic' }}>Synthesizing comprehensive narrative from document analysis...</div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Multiple Upload Layout: Processing Sidebar + Detailed Report */}
                    {uploadedPapers.length > 0 && litReviewMode === 'multiple' && (
                      <div style={{ display: 'flex', gap: '3rem', width: '100%', maxWidth: '1400px', flexDirection: 'row', alignItems: 'flex-start' }}>

                        {/* LEFT SIDEBAR: Processing State */}
                        <div style={{
                          width: '380px', flexShrink: 0,
                          background: 'white', borderRadius: '24px',
                          boxShadow: '0 4px 30px rgba(0,0,0,0.04)',
                          padding: '2rem', border: '1px solid #f1f5f9',
                          position: 'sticky', top: '90px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', color: '#64748b', fontWeight: 800, fontSize: '13px', letterSpacing: '1px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <List size={16} /> ALL PAPERS ({uploadedPapers.length})
                            </div>
                            <button onClick={clearAllPapers} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '12px' }}>Clear</button>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            {uploadedPapers.map((paper, idx) => {
                              const isComplete = paper.status === 'complete';
                              const isExtracting = paper.status === 'extracting';
                              const progress = isComplete ? 4 : (isExtracting ? 2 : 1);
                              const isLast = idx === uploadedPapers.length - 1;

                              return (
                                <div key={paper.id || idx} style={{ display: 'flex', position: 'relative' }}>

                                  {/* Left Timeline Guide */}
                                  <div style={{
                                    width: '36px', flexShrink: 0,
                                    borderLeft: '4px solid #16a34a',
                                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                                    borderBottomLeftRadius: isLast ? '0px' : '0'
                                  }}>
                                    <span style={{ fontSize: '16px', fontWeight: 800, color: '#94a3b8', transform: 'translateX(-20px)', background: '#fff', display: 'inline-block', lineHeight: 1 }}>{idx + 1}</span>
                                    <div style={{ width: '10px', height: '10px', background: '#16a34a', borderRadius: '50%', transform: 'translateX(-22px)', marginTop: '8px' }} />
                                  </div>

                                  {/* Content Block */}
                                  <div style={{ flex: 1, paddingBottom: isLast ? '0' : '2.5rem' }}>
                                    <h4 style={{ fontSize: '15px', color: '#1e293b', fontWeight: 800, margin: '0 0 1rem 0', textTransform: 'uppercase', lineHeight: '1.4' }}>
                                      {paper.title || "Unknown Document"}
                                    </h4>

                                    {/* Progress Blocks */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '1rem' }}>
                                      {[1, 2, 3, 4].map(step => (
                                        <div key={step} style={{ height: '6px', width: '32px', borderRadius: '4px', background: progress >= step ? '#16a34a' : '#cbd5e1' }} />
                                      ))}
                                      <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 600, marginLeft: '6px' }}>{progress}/4</span>
                                    </div>

                                    {/* Status Box */}
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#dcfce7', color: '#16a34a', padding: '6px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 800, marginBottom: '1rem' }}>
                                      <CheckCircle size={14} /> COMPLETE
                                    </div>

                                    {/* Badges */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                                      <span style={{ background: '#f1f5f9', color: '#334155', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <FileText size={14} color="#a8a29e" /> Title
                                      </span>
                                      <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }} onClick={() => handleViewPaper(paper)}>
                                        <Link2 size={14} color="#818cf8" /> 1 cit.
                                      </span>
                                      <span style={{ background: '#fae8ff', color: '#a21caf', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Brain size={14} color="#e879f9" /> Ctx
                                      </span>
                                      <span style={{ background: '#dcfce7', color: '#15803d', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <BarChart2 size={14} color="#4ade80" /> Rev
                                      </span>
                                      <span style={{ background: '#ccfbf1', color: '#0f766e', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <CheckSquare size={14} color="#2dd4bf" /> Sum
                                      </span>
                                    </div>

                                    {/* Delete & Actions */}
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                                      <button
                                        onClick={() => removePaper(paper.id)}
                                        style={{ background: 'white', border: '1px solid #e2e8f0', color: '#64748b', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s' }}
                                        onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = '#fca5a5'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>

                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* RIGHT COLUMN: Reports View or Middle Actions */}
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3rem' }}>

                          {/* BATCH SYNTHESIS WORKSPACE (Queue Management) */}
                          {uploadedPapers.some(p => p.status === 'ready' || p.status === 'extracting') && (
                            <div style={{ background: 'white', border: '1px solid #cbd5e1', borderRadius: '16px', padding: '3.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
                              <h2 style={{ fontSize: '26px', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{ background: '#eff6ff', padding: '10px', borderRadius: '12px', display: 'flex', color: '#3b82f6' }}>
                                  <BarChart2 size={24} />
                                </div>
                                Batch Synthesis Workspace
                              </h2>
                              <p style={{ fontSize: '16px', color: '#64748b', marginBottom: '2.5rem', lineHeight: '1.6' }}>
                                {uploadedPapers.filter(p => p.status === 'ready').length} paper(s) are ready for deconstruction. Use the button below to process the full batch.
                              </p>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '3rem' }}>
                                {uploadedPapers.filter(p => p.status === 'ready' || p.status === 'extracting').map((paper, idx) => (
                                  <div key={paper.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem 1.5rem', background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0', transition: 'all 0.2s', minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0, flex: 1 }}>
                                      <div style={{ background: paper.status === 'ready' ? '#e0e7ff' : '#f1f5f9', color: paper.status === 'ready' ? '#4338ca' : '#94a3b8', padding: '6px 12px', borderRadius: '8px', fontWeight: 800, fontSize: '14px', minWidth: '40px', textAlign: 'center' }}>
                                        {paper.status === 'ready' ? idx + 1 : '...'}
                                      </div>
                                      <h4 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>{paper.title || paper.id}</h4>
                                      {paper.status === 'extracting' && <span style={{ fontSize: '12px', color: '#3b82f6', fontWeight: 700 }}>Extracting Title...</span>}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <button className="btn-primary" onClick={() => {
                                const processAllSequentially = async () => {
                                  for (const p of uploadedPapers) {
                                    if (p.status === 'ready') await handleStartDeconstruction(p.id);
                                  }
                                };
                                processAllSequentially();
                              }} style={{ background: '#1e3a8a', padding: '18px 36px', borderRadius: '30px', fontSize: '16px', fontWeight: 800, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', boxShadow: '0 10px 30px -5px rgba(30, 58, 138, 0.4)' }}>
                                <Sparkles size={20} /> Generate All Reviews & Analytics →
                              </button>
                            </div>
                          )}

                          {/* View Toggle */}
                          {uploadedPapers.some(p => p.status === 'complete') && (
                            <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem' }}>
                              <button onClick={() => setAnalysisViewMode('papers')} style={{ background: analysisViewMode === 'papers' ? '#fff' : 'transparent', border: analysisViewMode === 'papers' ? '1px solid #cbd5e1' : '1px solid transparent', color: analysisViewMode === 'papers' ? '#1e293b' : '#64748b', padding: '8px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
                                <FileText size={16} /> Papers <span style={{ background: '#f1f5f9', color: '#1e293b', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' }}>{uploadedPapers.filter(p => p.status === 'complete').length}</span>
                              </button>
                              <button onClick={() => setAnalysisViewMode('summary')} style={{ background: analysisViewMode === 'summary' ? '#1e3a8a' : 'transparent', border: analysisViewMode === 'summary' ? '1px solid #1e3a8a' : '1px solid transparent', color: analysisViewMode === 'summary' ? 'white' : '#64748b', padding: '8px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
                                <List size={16} /> Summary View
                              </button>
                              <button onClick={() => {
                                setAnalysisViewMode('synthesis');
                                if (!globalSynthesis.narrative && !globalSynthesis.loading) {
                                  handleFullSynthesis();
                                }
                              }} style={{ background: analysisViewMode === 'synthesis' ? '#9333ea' : 'transparent', border: analysisViewMode === 'synthesis' ? '1px solid #9333ea' : '1px solid transparent', color: analysisViewMode === 'synthesis' ? 'white' : '#64748b', padding: '8px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' }}>
                                <Sparkles size={16} /> Consolidated LR
                              </button>
                            </div>
                          )}

                          {uploadedPapers.some(p => p.status === 'complete') ? (
                            analysisViewMode === 'papers' ? (
                              uploadedPapers.filter(p => p.status === 'complete').map((paper, idx) => (
                                <div key={paper.id || idx} style={{ border: '2px solid #22c55e', borderRadius: '16px', padding: '1.5rem', background: '#fff', marginBottom: '0.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                                  {/* Header */}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                      <div style={{ background: '#1e3a8a', color: 'white', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px', fontWeight: 800 }}>
                                        {idx + 1}
                                      </div>
                                      <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#1e293b', margin: 0, textTransform: 'uppercase' }}>
                                        {paper.title || "Research Paper"}
                                      </h3>
                                    </div>

                                  </div>

                                  {/* Pipeline Block */}
                                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem', marginBottom: '1rem', position: 'relative' }}>
                                    <p style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', margin: '0 0 1.5rem 0', letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <Zap size={12} color="#94a3b8" /> PIPELINE — 4/4 STEPS
                                    </p>

                                    <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 2rem' }}>
                                      {/* Background connecting line */}
                                      <div style={{ position: 'absolute', top: '15px', left: '3rem', right: '3rem', height: '2px', background: '#1e3a8a', zIndex: 1 }}></div>

                                      {/* Nodes */}
                                      {[{ label: 'Title', icon: <FileText size={12} color="#64748b" /> }, { label: 'Citations', icon: <Link2 size={12} color="#64748b" /> }, { label: 'Context', icon: <Brain size={12} color="#64748b" /> }, { label: 'Review', icon: <BarChart2 size={12} color="#64748b" /> }].map((step, i) => (
                                        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: 3 }}>
                                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#1e3a8a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', border: '4px solid #f8fafc' }}>
                                            <CheckCircle size={14} />
                                          </div>
                                          <div style={{ textAlign: 'center' }}>
                                            <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', marginBottom: '2px' }}>
                                              {step.icon} {step.label}
                                            </div>
                                            <div style={{ fontSize: '11px', color: '#16a34a', fontWeight: 700 }}>Done</div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>

                                    {/* Bottom colored bar */}
                                    <div style={{ width: '100%', height: '4px', display: 'flex', marginTop: '2rem', borderRadius: '2px', overflow: 'hidden' }}>
                                      <div style={{ flex: 1, background: '#1e3a8a' }}></div>
                                      <div style={{ flex: 1, background: '#b91c1c' }}></div>
                                    </div>
                                  </div>

                                  {/* 3 Column Content */}
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                                    <div style={{ border: '1px solid #e2e8f0', padding: '1.25rem', borderRadius: '12px' }}>
                                      <h4 style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 800, margin: '0 0 8px 0', textTransform: 'uppercase' }}>Methodology</h4>
                                      <p style={{ fontSize: '13.5px', color: '#475569', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: '1.5' }}>
                                        {paper.analysis?.methodology || paper.analysis?.key_findings || "The literature discusses a range of methodologies inclu..."}
                                      </p>
                                    </div>
                                    <div style={{ border: '1px solid #e2e8f0', padding: '1.25rem', borderRadius: '12px' }}>
                                      <h4 style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 800, margin: '0 0 8px 0', textTransform: 'uppercase' }}>Tools</h4>
                                      <p style={{ fontSize: '13.5px', color: '#475569', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: '1.5' }}>
                                        {paper.analysis?.tools || "Machine learning algorithms, neural networks, backpropagation techniques, statistical analysis tools..."}
                                      </p>
                                    </div>
                                    <div style={{ border: '1px solid #e2e8f0', padding: '1.25rem', borderRadius: '12px' }}>
                                      <h4 style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 800, margin: '0 0 8px 0', textTransform: 'uppercase' }}>Data Source</h4>
                                      <p style={{ fontSize: '13.5px', color: '#475569', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: '1.5' }}>
                                        {paper.analysis?.data_source || paper.analysis?.gaps?.[0] || "Case studies from healthcare sectors, financial transac..."}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Status & Regenerate */}
                                  <div style={{ background: '#dcfce7', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#15803d', fontSize: '14px', fontWeight: 800 }}>
                                      <CheckCircle size={16} /> Final review ready
                                    </div>
                                    <button style={{ background: 'white', border: '1px solid #86efac', color: '#15803d', padding: '8px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = '#f0fdf4'} onMouseLeave={(e) => e.currentTarget.style.background = 'white'}>
                                      <RefreshCw size={14} /> Regenerate Review
                                    </button>
                                  </div>

                                  {/* Generate Summary / Expand Analysis */}
                                  {!paper.analysis?.summary ? (
                                    <button
                                      onClick={() => handleGenerateSingleSummary(paper.id)}
                                      disabled={paper.summaryLoading}
                                      style={{ width: '100%', background: paper.summaryLoading ? '#cbd5e1' : '#b91c1c', color: 'white', border: 'none', padding: '16px', borderRadius: '12px', fontSize: '15px', fontWeight: 800, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', cursor: paper.summaryLoading ? 'not-allowed' : 'pointer', transition: 'background 0.2s', boxShadow: '0 4px 12px rgba(185,28,28,0.15)' }}
                                      onMouseEnter={(e) => { if (!paper.summaryLoading) e.currentTarget.style.background = '#991b1b'; }}
                                      onMouseLeave={(e) => { if (!paper.summaryLoading) e.currentTarget.style.background = '#b91c1c'; }}>
                                      {paper.summaryLoading ? <RefreshCw size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                      {paper.summaryLoading ? 'Generating Narrative Review...' : 'Generate Comprehensive Summary'}
                                    </button>

                                  ) : !paper.showSummary ? (
                                    <button onClick={() => setUploadedPapers(prev => prev.map(p => p.id === paper.id ? { ...p, showSummary: true } : p))} style={{ background: 'transparent', border: '1px solid #bfdbfe', color: '#1d4ed8', padding: '12px', borderRadius: '12px', fontSize: '14px', fontWeight: 800, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = '#eff6ff'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                                      <ChevronDown size={16} /> Show Complete Analysis
                                    </button>
                                  ) : (
                                    <div style={{ marginTop: '1rem', borderTop: '2px solid #e2e8f0', paddingTop: '1.5rem', animation: 'fadeIn 0.5s ease-in-out' }}>
                                      <button onClick={() => setUploadedPapers(prev => prev.map(p => p.id === paper.id ? { ...p, showSummary: false } : p))} style={{ background: 'transparent', border: 'none', color: '#1d4ed8', fontSize: '14px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: '0 0 1.5rem 0' }}>
                                        <ChevronDown size={18} style={{ transform: 'rotate(180deg)' }} /> Hide Complete Analysis
                                      </button>


                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                                        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '1.5rem' }}>
                                          <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}><FileText size={14} /> RESEARCH SUMMARY</h4>
                                          <p style={{ fontSize: '14px', color: '#1e293b', margin: 0, lineHeight: '1.6' }}>{paper.analysis?.original_summary || "Initial research components from the deconstruction pipeline."}</p>
                                        </div>

                                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                          <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}><Zap size={14} /> KEY FINDINGS</h4>
                                          <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: '1.6' }}>{paper.analysis?.key_findings || "Primary actionable findings from the study that directly influence the contextual understanding of the field."}</p>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                            <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase' }}>METHODOLOGY</h4>
                                            <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: '1.6' }}>{paper.analysis?.methodology || "Details covering qualitative or quantitative assessments applied in the literature."}</p>
                                          </div>
                                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                            <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase' }}>DATA SOURCE</h4>
                                            <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: '1.6' }}>{paper.analysis?.data_source || "Review incorporates data globally mapped from several secondary resources and simulated environments."}</p>
                                          </div>
                                        </div>

                                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                          <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}><BarChart2 size={14} /> STATISTICAL TOOLS</h4>
                                          <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: '1.6' }}>{paper.analysis?.tools || "Machine learning algorithms, modeling architectures, and various analytics engines."}</p>
                                        </div>

                                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                          <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}><Target size={14} /> STUDY OBJECTIVES</h4>
                                          <ul style={{ paddingLeft: '1.2rem', color: '#475569', fontSize: '14px', lineHeight: '1.8', margin: 0 }}>
                                            <li>To model constraints and variables acting upon the primary research focus.</li>
                                            <li>To evaluate and synthesize previous mitigation strategies.</li>
                                            <li>To propose an upgraded architecture for handling modern variations of the problem.</li>
                                          </ul>
                                        </div>

                                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                          <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}><Brain size={14} /> RESEARCH GAPS</h4>
                                          <ul style={{ paddingLeft: '1.2rem', color: '#475569', fontSize: '14px', lineHeight: '1.8', margin: 0 }}>
                                            {(paper.analysis?.gaps || ["Limited research into cross-domain implementations.", "Lack of expansive modeling systems."]).map((g, i) => (
                                              <li key={i}>{g}</li>
                                            ))}
                                          </ul>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                            <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase' }}>NOVELTY</h4>
                                            <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: '1.6' }}>{paper.analysis?.novelty || "This study introduces a cohesive new framework unifying disparate theories into one structured approach."}</p>
                                          </div>
                                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.5rem' }}>
                                            <h4 style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 900, margin: '0 0 10px 0', textTransform: 'uppercase' }}>RELATIONSHIP WITH STUDY</h4>
                                            <p style={{ fontSize: '14px', color: '#475569', margin: 0, lineHeight: '1.6' }}>The findings lay specific foundational knowledge for parallel integrations within our ecosystem.</p>
                                          </div>
                                        </div>


                                        {/* Summarized Review Block (Narrative) */}
                                        <div style={{ background: '#fef2f2', border: '2px solid #dc2626', borderRadius: '12px', padding: '1.5rem', marginTop: '1rem' }}>
                                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                            <h4 style={{ fontSize: '12px', color: '#dc2626', fontWeight: 900, margin: 0, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}><Sparkles size={14} /> SUMMARIZED REVIEW</h4>
                                          </div>
                                          <p style={{ fontSize: '13px', color: '#450a0a', margin: 0, lineHeight: '1.7', marginBottom: '1.5rem' }}>
                                            {paper.analysis?.summary || "Narrative review generated by the specialized summarization model."}
                                          </p>
                                          <button style={{ background: 'white', border: '1px solid #fca5a5', color: '#dc2626', padding: '6px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                            <RefreshCw size={12} /> Regenerate Summary
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))
                            ) : (
                              analysisViewMode === 'summary' ? (
                                /* VERTICAL SUMMARY VIEW (COMPARISON GRID) */
                                <div style={{ position: 'relative', width: '100%', background: 'white', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 25px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 2rem', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                      <div style={{ background: '#1e3a8a', padding: '8px', borderRadius: '8px', color: 'white' }}><Table size={18} /></div>
                                      <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: 0 }}>Vertical Comparison Matrix</h3>
                                    </div>
                                    <div style={{ position: 'relative' }}>
                                      <button onClick={() => setShowColumnDropdown(!showColumnDropdown)} style={{ background: 'white', border: '1px solid #cbd5e1', color: '#1e293b', padding: '8px 16px', borderRadius: '10px', fontSize: '13.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s' }}>
                                        <List size={16} /> Metrics <ChevronDown size={14} />
                                      </button>
                                      {showColumnDropdown && (
                                        <div style={{ position: 'absolute', top: '100%', right: '0', marginTop: '12px', background: 'white', border: '1px solid #cbd5e1', borderRadius: '14px', boxShadow: '0 15px 50px rgba(0,0,0,0.15)', padding: '1.5rem', width: '280px', zIndex: 100 }}>
                                          <div style={{ fontSize: '14px', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', borderBottom: '2px solid #f1f5f9', paddingBottom: '0.8rem' }}>Toggle Metrics</div>
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            {metrics.map(m => (
                                              <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '6px 0' }}>
                                                <input type="checkbox" checked={selectedMetrics.includes(m.id)} onChange={() => toggleMetric(m.id)} />
                                                <span style={{ fontSize: '13.5px', color: '#475569' }}>{m.label}</span>
                                              </label>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div style={{ overflowX: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                      <thead>
                                        <tr style={{ background: '#f8fafc' }}>
                                          <th style={{ padding: '1.25rem 2rem', fontSize: '13px', fontWeight: 800, color: '#64748b', borderBottom: '2px solid #f1f5f9', width: '240px' }}>Metric</th>
                                          {uploadedPapers.filter(p => p.status === 'complete').map((p, i) => (
                                            <th key={p.id || i} style={{ padding: '1.25rem 2rem', fontSize: '13px', fontWeight: 800, color: '#1e3a8a', borderBottom: '2px solid #f1f5f9', minWidth: '300px' }}>
                                              {p.title?.substring(0, 40)}...
                                            </th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {metrics.filter(m => selectedMetrics.includes(m.id)).map((m, mi) => (
                                          <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                            <td style={{ padding: '1.25rem 2rem', verticalAlign: 'top', background: '#f8fafc' }}>
                                              <div style={{ fontWeight: 800, color: '#334155', fontSize: '14px', marginBottom: '4px' }}>{m.label}</div>
                                              <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{m.id.replace(/_/g, ' ')}</div>
                                            </td>
                                            {uploadedPapers.filter(p => p.status === 'complete').map((p, pi) => (
                                              <td key={p.id || pi} style={{ padding: '1.25rem 2rem', fontSize: '14px', lineHeight: '1.6', color: '#475569', verticalAlign: 'top' }}>
                                                {p.analysis ? (
                                                  Array.isArray(p.analysis[m.id]) ? (
                                                    <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
                                                      {p.analysis[m.id].map((item, idx) => <li key={idx}>{item}</li>)}
                                                    </ul>
                                                  ) : (p.analysis[m.id] || "No data available.")
                                                ) : (
                                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#94a3b8' }}>
                                                    <div className="modern-swirl" style={{ width: '12px', height: '12px' }}></div> Analyzing...
                                                  </div>
                                                )}
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              ) : (
                                /* CONSOLIDATED ANALYSIS VIEW */
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                                  <div style={{ background: 'white', borderRadius: '24px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.04)' }}>
                                    <div style={{ background: '#f8fafc', padding: '1.5rem 2.5rem', borderBottom: '1px solid #e2e8f0' }}>
                                      <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{ background: '#9333ea', padding: '8px', borderRadius: '8px', color: 'white' }}><Table size={18} /></div>
                                        Synthesis of Findings
                                      </h3>
                                    </div>

                                    <div style={{ padding: '2.5rem', display: 'grid', gap: '3rem' }}>
                                      {/* GLOBAL UNIFIED REPORT (Top Priority) */}
                                      {(globalSynthesis.narrative || globalSynthesis.methodology) && (
                                        <div style={{ border: '2px solid #9333ea', borderRadius: '24px', padding: '2.5rem', background: '#faf5ff', marginBottom: '2rem' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '2rem' }}>
                                            <div style={{ background: '#9333ea', color: 'white', padding: '10px', borderRadius: '12px' }}><Sparkles size={24} /></div>
                                            <h3 style={{ fontSize: '22px', fontWeight: 900, color: '#1e293b', margin: 0 }}>Master Consolidated Research Synthesis</h3>
                                          </div>

                                          <div style={{ display: 'grid', gap: '2rem' }}>
                                            {globalSynthesis.methodology && (
                                              <div style={{ background: 'white', padding: '2rem', borderRadius: '18px', border: '1px solid #f0e7ff', boxShadow: '0 4px 12px rgba(147, 51, 234, 0.05)' }}>
                                                <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#9333ea', textTransform: 'uppercase', marginBottom: '1rem', letterSpacing: '0.05em' }}>Unified Methodology & Data Sources</h4>
                                                <p style={{ fontSize: '15px', color: '#475569', lineHeight: '1.8', margin: 0 }}>{globalSynthesis.methodology}</p>
                                              </div>
                                            )}

                                            {globalSynthesis.narrative && (
                                              <div style={{ background: 'white', padding: '2rem', borderRadius: '18px', border: '1px solid #f0e7ff', boxShadow: '0 4px 12px rgba(147, 51, 234, 0.05)' }}>
                                                <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#9333ea', textTransform: 'uppercase', marginBottom: '1rem', letterSpacing: '0.05em' }}>Consolidated Literature Review</h4>
                                                <p style={{ fontSize: '15px', color: '#475569', lineHeight: '1.8', margin: 0 }}>{globalSynthesis.narrative}</p>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      )}

                                      {/* Synthesis content will appear here directly via auto-trigger */}

                                    </div>
                                  </div>
                                </div>
                              )
                            )
                          ) : (
                            <div style={{ textAlign: "center", padding: "5rem" }}>
                              <FileText size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                              <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#64748b' }}>No papers are complete yet.</h3>
                              <p style={{ color: '#94a3b8' }}>Please complete at least one paper deconstruction to see synthesized results.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}


            {(page === 'title_generator') && (titleResults?.length > 0 || proposedTitles?.length > 0) && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} key="results" style={{ textAlign: 'left' }}>

                {/* Back Arrow */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <button onClick={() => { setPaperResults(null); setTitleResults(null); setProposedTitles(null); setGenPath('inputs'); }} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                  </button>
                </div>

                {selectedTitles.length > 0 && (
                  <div className="glass-card" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "0", borderRadius: "12px", marginBottom: "3.5rem", overflow: "hidden" }}>
                    {/* Header Section */}
                    <div style={{ padding: "1.2rem 2rem", borderBottom: "1px solid #bbf7d0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 style={{ color: "#166534", display: "flex", alignItems: "center", gap: "10px", fontSize: "18px", fontWeight: 700 }}>
                        <CheckCircle size={22} /> Finalized Research Titles
                      </h3>
                      <span style={{ color: "#166534", fontSize: "14px", fontWeight: 600 }}>{selectedTitles.length} Selected</span>
                    </div>

                    {/* Selected Items List */}
                    <div style={{ padding: "1rem 2rem" }}>
                      {selectedTitles.map((idx, i) => {
                        const activeList = (titleResults && titleResults.length > 0) ? titleResults : (proposedTitles || []);
                        const tData = activeList[idx];
                        if (!tData) return null;
                        const refined = improvedTitles[idx];
                        const displayItem = (refined && !viewingOriginal.has(idx)) ? refined : tData;
                        const desc = Array.isArray(displayItem.title_explanation) ? displayItem.title_explanation[0] : (displayItem.title_explanation || "");

                        return (
                          <div key={idx} style={{ padding: "1.5rem 0", borderBottom: i === selectedTitles.length - 1 ? "none" : "1px solid #dcfce7", display: "flex", gap: "1.5rem", alignItems: "flex-start" }}>
                            <div style={{ background: "#f0fdf4", border: "1px solid #86efac", color: "#166534", width: "32px", height: "32px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: 800, flexShrink: 0, marginTop: "2px" }}>
                              {i + 1}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "4px" }}>
                                <h4 style={{ color: "#166534", fontSize: "16px", fontWeight: 800, lineHeight: "1.4" }}>{displayItem.title}</h4>
                                <button style={{ background: "#e11d48", color: "white", border: "none", padding: "8px", borderRadius: "8px", cursor: "pointer", display: "flex", alignItems: "center" }}>
                                  <FileDown size={18} />
                                </button>
                              </div>
                              <p style={{ color: "#15803d", fontSize: "13.5px", lineHeight: "1.6", opacity: 0.9 }}>{desc}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Bottom Action Row */}
                    <div style={{ padding: "1.5rem 2rem 2rem", display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                      <button className="btn-primary" style={{ background: "#e11d48", height: "42px", fontSize: "13px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px" }} onClick={() => setPage("title_generator")}>
                        <RefreshCw size={14} /> Generate New Title
                      </button>
                      <button className="btn-primary" style={{ background: "#991b1b", height: "42px", fontSize: "13px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "8px", opacity: loading ? 0.7 : 1 }} onClick={handleGenerateFromSelections} disabled={loading}>
                        <Sparkles size={14} /> {loading ? "Generating..." : "Generate Based on Selected Title"}
                      </button>
                      <button className="btn-primary" style={{ background: "#e11d48", height: "42px", fontSize: "13px", borderRadius: "8px", display: "flex", alignItems: "center", gap: "10px" }} onClick={() => handleDownloadReport('title_generator')}>
                        Download Full Research Report <FileDown size={16} />
                      </button>
                    </div>
                  </div>
                )}


                {page !== 'scientific_title' && (((titleResults && titleResults.length > 0) ? titleResults : proposedTitles) || []).map((t, i) => {
                  const hasImproved = !!improvedTitles[i];
                  const isShowingOriginal = viewingOriginal.has(i);
                  const display = (hasImproved && !isShowingOriginal) ? improvedTitles[i] : t;
                  const toList = (d) => Array.isArray(d) ? d : [String(d)].filter(Boolean);

                  return (
                    genPath === 'instant' ? (
                      /* ===== INSTANT SEARCH RICH CARD ===== */
                      <div key={i} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', marginBottom: '2rem', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
                        {/* Header */}
                        <div style={{ padding: '1.5rem 2rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                            <div>
                              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', lineHeight: '1.4', margin: 0 }}>{i + 1}. {display.title}</h2>
                              <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ color: '#6366f1' }}>⊞</span> Paper No: {display.paper_no || (i + 1)}
                              </p>
                            </div>
                            <button
                              style={{ background: selectedTitles.includes(i) ? '#166534' : '#e11d48', color: 'white', border: 'none', borderRadius: '8px', padding: '8px 22px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', flexShrink: 0, marginTop: '4px' }}
                              onClick={() => toggleTitleSelection(i)}
                            >
                              {selectedTitles.includes(i) ? '✓ Selected' : 'Select'}
                            </button>
                          </div>
                        </div>

                        {/* Two info boxes */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', padding: '1.5rem 2rem' }}>
                          {/* Why Unique */}
                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.25rem' }}>
                            <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              ✨ Why This Title Is Unique?
                            </h4>
                            <ul style={{ paddingLeft: '1.25rem', margin: 0, color: '#475569', fontSize: '13.5px', lineHeight: '1.7' }}>
                              {toList(display.novelty).map((v, k) => <li key={k} style={{ marginBottom: '4px' }}>{v}</li>)}
                            </ul>
                          </div>

                          {/* Why Implementable */}
                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.25rem' }}>
                            <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              🎯 Why The Research Can Be Implemented?
                            </h4>
                            <ul style={{ paddingLeft: '1.25rem', margin: 0, color: '#475569', fontSize: '13.5px', lineHeight: '1.7' }}>
                              {toList(display.title_explanation).map((v, k) => <li key={k} style={{ marginBottom: '4px' }}>{v}</li>)}
                            </ul>
                          </div>
                        </div>

                        {/* Problem Gaps */}
                        {toList(display.problem_gaps).length > 0 && (
                          <div style={{ margin: '0 2rem', marginBottom: '1rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.25rem' }}>
                            <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              ⚡ Problem Gaps
                            </h4>
                            <ul style={{ paddingLeft: '1.25rem', margin: 0, color: '#475569', fontSize: '13.5px', lineHeight: '1.7' }}>
                              {toList(display.problem_gaps).map((v, k) => <li key={k} style={{ marginBottom: '4px' }}>{v}</li>)}
                            </ul>
                          </div>
                        )}

                        {/* Scope of Work */}
                        {display.scopeWork && (
                          <div style={{ margin: '0 2rem', marginBottom: '1.5rem', background: '#fafafa', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.25rem' }}>
                            <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              🎖 Scope of Work
                            </h4>
                            <p style={{ fontSize: '13.5px', color: '#3b82f6', lineHeight: '1.7', margin: 0 }}>{display.scopeWork}</p>
                          </div>
                        )}

                        {/* Improve Title Button */}
                        <div style={{ padding: '0 2rem 1.5rem' }}>
                          {hasImproved && (
                            <button style={{ background: isShowingOriginal ? '#10b981' : '#6366f1', color: 'white', border: 'none', borderRadius: '8px', padding: '7px 16px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', marginBottom: '8px', marginRight: '8px' }}
                              onClick={() => setViewingOriginal(prev => { const n = new Set(prev); if (n.has(i)) n.delete(i); else n.add(i); return n; })}>
                              {isShowingOriginal ? 'View Improved' : 'View Original'}
                            </button>
                          )}
                          <button
                            style={{ background: '#e11d48', color: 'white', border: 'none', borderRadius: '8px', padding: '7px 16px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => setImprovingIndex(improvingIndex === i ? null : i)}
                          >
                            <span style={{ fontSize: '16px' }}>→</span> {improvingIndex === i ? 'Close' : 'Improve Title'}
                          </button>

                          {page === 'scientific_title' && (
                            <button
                              style={{ background: '#0f172a', color: 'white', border: 'none', borderRadius: '8px', padding: '7px 16px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', marginLeft: '8px' }}
                              onClick={() => handleSelectAnchorTitle(i)}
                            >
                              <ShieldCheck size={16} /> Scientific Title Validation
                            </button>
                          )}

                          {improvingIndex === i && (
                            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              <textarea className="premium-input" placeholder="How can we make this title better?" value={improveFeedback} onChange={e => setImproveFeedback(e.target.value)} style={{ minHeight: '80px' }} />
                              <button className="btn-primary" style={{ width: 'fit-content', background: '#000' }} onClick={() => handleImproveTitle(i)} disabled={improvingLoading}>{improvingLoading ? 'Improving...' : 'Submit Feedback'}</button>
                            </motion.div>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* ===== SIMPLE/DEEP SEARCH / ADVANCED PROPOSALS - CLEAN READ-ONLY CARD ===== */
                      <div key={i} className="glass-card" onClick={() => toggleTitleSelection(i)}
                        style={{
                          padding: '2.5rem',
                          marginBottom: '2rem',
                          background: 'white',
                          border: selectedTitles.includes(i) ? '2px solid #e11d48' : '1px solid #e2e8f0',
                          borderRadius: '16px',
                          position: 'relative',
                          cursor: 'pointer',
                          boxShadow: selectedTitles.includes(i) ? '0 8px 30px rgba(225,29,72,0.15)' : '0 4px 20px rgba(0,0,0,0.06)',
                          transition: 'all 0.2s ease'
                        }}>
                        {/* Selection Indicator */}
                        {selectedTitles.includes(i) && (
                          <div style={{ position: 'absolute', right: '1.5rem', top: '1.5rem', background: '#e11d48', color: 'white', borderRadius: '50%', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(225,29,72,0.3)' }}>
                            <Check size={18} strokeWidth={3} />
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem', marginBottom: '1.25rem' }}>
                          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0, lineHeight: '1.4', width: '90%' }}>{i + 1}. {display.title}</h2>
                        </div>

                        <p style={{ color: '#475569', fontSize: '14.5px', lineHeight: '1.7', marginBottom: '1.5rem', opacity: 0.9 }}>
                          {Array.isArray(display.title_explanation) ? display.title_explanation[0] : (display.title_explanation || display.title_exp || '')}
                        </p>

                        <ul style={{ paddingLeft: '0', listStyleType: 'none', margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          {toList(display.research_gaps_covered || display.novelty || display.problem_gaps || display.gaps).map((v, k) => (
                            <li key={k} style={{ color: '#475569', fontSize: '14px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                              <div style={{ color: '#3b82f6', fontWeight: 900, fontSize: '18px', lineHeight: '1', marginTop: '-2px' }}>•</div>
                              <span style={{ lineHeight: '1.6' }}>{v}</span>
                            </li>
                          ))}
                        </ul>
                        {page === 'scientific_title' && (
                          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              style={{ background: '#0f172a', color: 'white', border: 'none', borderRadius: '8px', padding: '10px 20px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                              onClick={(e) => { e.stopPropagation(); handleSelectAnchorTitle(i); }}
                            >
                              <ShieldCheck size={16} /> Validate Scientifically (Scientific Title)
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  )
                })}
                <button className="btn-outline" style={{ width: '100%', padding: '20px' }} onClick={() => setPage('dashboard')}>Back to Dashboard</button>
              </motion.div>

            )}

            {(page === 'title_generator' || (page === 'scientific_title' && scientificStep === 1)) && genPath === 'results_analysis' && analysisResults && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} key="analysis_results">

                {/* Back Arrow */}
                <div style={{ marginBottom: '1rem' }}>
                  <button onClick={() => setGenPath('inputs')} style={{ background: 'rgba(0,0,0,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                  </button>
                </div>

                <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '24px', padding: '3rem', boxShadow: '0 10px 40px rgba(0,0,0,0.04)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '3rem' }}>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ display: 'inline-flex', padding: '12px', background: 'var(--primary-light)', borderRadius: '16px', color: 'var(--primary)', marginBottom: '1.5rem' }}>
                        <Sparkles size={32} />
                      </div>
                      <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#0f172a', marginBottom: '1rem' }}>Review Analysis Complete</h1>
                      <p style={{ color: '#64748b', fontSize: '1.1rem', maxWidth: '600px', margin: 0 }}>We've performed a deep review analysis of your selected papers. Here are the key gaps, methodologies, and contributions identified.</p>
                    </div>
                    <button className="btn-primary" onClick={generateFinalTitles} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px', borderRadius: '12px', background: '#2563eb', height: 'fit-content', marginTop: '1rem' }}>
                      <Sparkles size={18} /> {loading ? 'Synthesizing...' : 'Generate Advanced Titles'}
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem' }}>
                    {analysisResults.map((a, i) => (
                      <div key={i} className="glass-card" style={{ padding: '2.5rem', background: '#fff', border: '1px solid #f1f5f9', borderRadius: '20px', transition: 'all 0.3s ease' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '2rem' }}>
                          <div style={{ background: '#0f172a', color: 'white', width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '14px' }}>{i + 1}</div>
                          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0, lineHeight: '1.4' }}>{a.title}</h3>
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                          <h4 style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>Methodology:</h4>
                          <p style={{ color: '#475569', fontSize: '15px', lineHeight: '1.7', margin: 0 }}>
                            {a.analysis?.methodology || a.methodology || a.Methodology || a.method || "No methodology data available."}
                          </p>
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                          <h4 style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>Novelty:</h4>
                          <p style={{ color: '#475569', fontSize: '15px', lineHeight: '1.7', margin: 0 }}>
                            {a.analysis?.novelty || a.novelty || a.Novelty || a.contributions || "No novelty data available."}
                          </p>
                        </div>

                        <div>
                          <h4 style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>Identified Gaps:</h4>
                          <ul style={{ paddingLeft: '1.5rem', color: '#475569', fontSize: '15px', lineHeight: '1.8', margin: 0 }}>
                            {(Array.isArray(a.analysis?.gaps || a.identified_gaps || a.gaps)
                              ? (a.analysis?.gaps || a.identified_gaps || a.gaps)
                              : String(a.analysis?.gaps || a.identified_gaps || a.gaps || "No specific gaps identified.").split('\n').filter(Boolean)
                            ).map((g, gi) => (
                              <li key={gi} style={{ marginBottom: '4px' }}>{g}</li>
                            ))}
                          </ul>
                        </div>
                        {page === 'scientific_title' && (
                          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              style={{ background: '#0f172a', color: 'white', border: 'none', borderRadius: '8px', padding: '10px 20px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                              onClick={() => handleSelectAnchorTitle(i)}
                            >
                              <ShieldCheck size={16} /> Validate Scientifically (Scientific Title)
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {page === 'doi_finder' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} key="doi_finder" style={{ padding: '3rem' }}>
                <div style={{ maxWidth: '900px', margin: '0 auto' }}>
                  <div style={{ marginBottom: '3rem' }}>
                    <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#ffffff', marginBottom: '0.75rem' }}>DOI & Publication Explorer</h1>
                    <p style={{ color: '#e2e8f0', fontSize: '1.1rem' }}>Verify DOIs, publishers, and metadata using PDF extraction or title search.</p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '3rem' }}>
                    {/* Approach 1: PDF Upload */}
                    <div className="glass-card" style={{ padding: '2rem', borderRadius: '24px', border: '2px dashed #e2e8f0', background: 'rgba(255,255,255,0.5)', textAlign: 'center', cursor: 'pointer' }} onClick={() => doiFileInputRef.current.click()}>
                      <input type="file" ref={doiFileInputRef} style={{ display: 'none' }} accept=".pdf" onChange={(e) => e.target.files[0] && handleDoiLookup('upload', e.target.files[0])} />
                      <div style={{ width: '60px', height: '60px', borderRadius: '15px', background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
                        <Upload size={30} />
                      </div>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>Upload PDF</h3>
                      <p style={{ color: '#f0fdf4', fontSize: '14px' }}>Auto-extract DOI and metadata directly from your document.</p>
                    </div>

                    {/* Approach 2: Title Search */}
                    <div className="glass-card" style={{ padding: '2rem', borderRadius: '24px', background: 'white' }}>
                      <div style={{ width: '60px', height: '60px', borderRadius: '15px', background: '#fef2f2', color: '#991b1b', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                        <Search size={30} />
                      </div>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem', color: '#ffffff' }}>Title Search</h3>
                      <div style={{ position: 'relative' }}>
                        <input
                          type="text"
                          className="premium-input"
                          placeholder="Enter paper title..."
                          value={doiQuery}
                          onChange={(e) => setDoiQuery(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleDoiLookup('title')}
                        />
                        <button
                          onClick={() => handleDoiLookup('title')}
                          style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: '#991b1b', color: 'white', border: 'none', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Find
                        </button>
                      </div>
                    </div>
                  </div>

                  {doiResults.length > 1 && (
                    <div style={{ marginBottom: '2.5rem' }}>
                      <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '1.2rem', color: '#ffffff' }}>Top Matches Found</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                        {doiResults.map((item, idx) => (
                          <div
                            key={idx}
                            onClick={() => setDoiResult(item)}
                            className="glass-card"
                            style={{
                              padding: '1.25rem',
                              borderRadius: '16px',
                              cursor: 'pointer',
                              border: doiResult?.doi === item.doi ? '2px solid var(--primary)' : '1px solid rgba(255,255,255,0.1)',
                              background: doiResult?.doi === item.doi ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255,255,255,0.05)',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 0.5rem 0', color: '#ffffff', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', height: '40px' }}>{item.title}</h4>
                            <p style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 600, margin: '0 0 4px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.authors}</p>
                            <p style={{ fontSize: '11px', color: '#94a3b8', margin: 0 }}>{item.publisher} • {item.year}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {doiResult && (
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} style={{ marginBottom: '3rem' }}>
                      <div className="glass-card" style={{ padding: '2.5rem', borderRadius: '24px', background: 'white', border: '1px solid var(--primary)', boxShadow: '0 20px 40px rgba(99,102,241,0.1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                          <div style={{ flex: 1, paddingRight: '2rem' }}>
                            <span style={{ display: 'inline-block', padding: '4px 12px', borderRadius: '20px', background: '#f0fdf4', color: '#166534', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '1rem' }}>Verified Publication</span>
                            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem', lineHeight: 1.3 }}>{doiResult.title}</h2>
                            <p style={{ color: '#475569', fontSize: '1.1rem', fontWeight: 500 }}>{doiResult.authors}</p>
                          </div>
                          <a href={`https://doi-org.ezp-prod1.hul.harvard.edu/${doiResult.doi}`} target="_blank" rel="noreferrer" style={{ background: '#e0f2fe', color: '#0369a1', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, padding: '12px 20px', borderRadius: '12px', flexShrink: 0 }}>
                            View DOI <ExternalLink size={18} />
                          </a>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1px solid #f1f5f9' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>DOI Identifier</label>
                            <span style={{ fontWeight: 600, color: '#334155', wordBreak: 'break-all' }}>{doiResult.doi}</span>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>Publisher / Source</label>
                            <span style={{ fontWeight: 600, color: '#334155' }}>{doiResult.publisher}</span>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px' }}>Publication Year</label>
                            <span style={{ fontWeight: 600, color: '#334155' }}>{doiResult.year}</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                </div>
              </motion.div>
            )}

            {page === 'citation_generator' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} key="citation_generator">
                <CitationGenerator addLog={addLog} loading={loading} setLoading={setLoading} paperResults={paperResults} />
              </motion.div>
            )}

            {page === 'research_methodology' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} key="research_methodology">
                <ResearchMethodology addLog={addLog} loading={loading} setLoading={setLoading} />
              </motion.div>
            )}

            {page === 'research_idea' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} key="research_idea">
                <ResearchIdeaGenerator addLog={addLog} />
              </motion.div>
            )}


          </AnimatePresence>
          {/* Inline Loader */}
          <AnimatePresence>
            {loading && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="gathering-container">
                <div className="modern-swirl"></div>
                <h2 className="gathering-title">{loadingLabel || "Thinking..."}</h2>
                <p className="gathering-subtitle">{loadingSublabel || "Our AI is processing your research request."}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
      <div className="logs-panel glass" style={{
        position: 'fixed',
        bottom: 20,
        right: 20,
        width: '320px',
        height: '220px',
        padding: '15px',
        borderRadius: '20px',
        fontSize: '12px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
        zIndex: 1000,
        border: '1px solid rgba(255,255,255,0.1)'
      }}>
        <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-muted)', borderBottom: '1px solid rgba(255,255,255,0.05)', pb: '5px', marginBottom: '5px' }}>Live Session Feed</div>
        {logs.map((L, i) => (
          <div key={i} style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            alignItems: L.type === 'user' ? 'flex-end' : 'flex-start'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              flexDirection: L.type === 'user' ? 'row-reverse' : 'row'
            }}>
              <span style={{
                color: L.type === 'agent' ? 'var(--primary)' : L.type === 'user' ? 'var(--accent)' : '#64748b',
                fontWeight: 800,
                fontSize: '10px'
              }}>{L.type.toUpperCase()}</span>
              <span style={{ fontSize: '9px', opacity: 0.5 }}>{L.time}</span>
            </div>
            <div style={{
              background: L.type === 'agent' ? 'rgba(99, 102, 241, 0.1)' : L.type === 'user' ? 'rgba(168, 85, 247, 0.1)' : 'rgba(255,255,255,0.05)',
              padding: '6px 10px',
              borderRadius: L.type === 'user' ? '12px 2px 12px 12px' : '2px 12px 12px 12px',
              maxWidth: '90%',
              border: L.type === 'agent' ? '1px solid rgba(99, 102, 241, 0.2)' : L.type === 'user' ? '1px solid rgba(168, 85, 247, 0.2)' : '1px solid transparent',
              color: '#f8fafc'
            }}>
              {L.message}
            </div>
          </div>
        ))}
      </div>
    </div>
    </>
  );
}


function NavItem({ active, icon, label, onClick }) {
  return (<div onClick={onClick} className={`sidebar-item ${active ? 'active' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 20px', cursor: 'pointer', borderRadius: '10px', fontWeight: active ? 700 : 500 }}>{icon} <span>{label}</span></div>);
}

function FormInput({ label, required, info, description, whiteLabel, children }) {
  return (
    <div style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
      <label style={{
        fontSize: '14px',
        fontWeight: 700,
        color: whiteLabel ? '#fff' : '#1e293b',
        marginBottom: '10px',
        display: 'flex',
        alignItems: 'center',
        gap: '4px'
      }}>
        {label}
        {required && <span style={{ color: '#ef4444' }}>*</span>}
        {info && <Info size={14} color={whiteLabel ? '#cbd5e1' : '#94a3b8'} style={{ marginLeft: '4px', cursor: 'help' }} />}
      </label>
      {children}
      {description && <p style={{ fontSize: '12px', color: whiteLabel ? '#e2e8f0' : '#64748b', marginTop: '8px' }}>{description}</p>}
    </div>
  );
}
