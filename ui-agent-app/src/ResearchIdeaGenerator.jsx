import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronUp,
  GitBranch,
  Table,
  Target,
  Brain,
  Sparkles,
  Search,
  FileText,
  Trash2,
  AlertCircle,
  Loader2,
  ChevronDown,
  Globe,
  Database,
  PieChart,
  Layout,
  Download,
  Zap,
  ChevronRight,
  CheckCircle,
  Plus,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ResearchIdeaGenerator = ({ addLog }) => {
  const [step, setStep] = useState(1); // 1: Search, 2: Selection, 3: Processing/LR, 4: Ideas, 5: Flowchart
  const [loading, setLoading] = useState(false);
  const [searchMode, setSearchMode] = useState('deep');
  const [searchData, setSearchData] = useState({
    subject: '',
    specialization: '',
    keywords: [],
    currentKeyword: ''
  });

  const [searchResults, setSearchResults] = useState([]);
  const [selectedPapers, setSelectedPapers] = useState([]);
  const [extractionResults, setExtractionResults] = useState([]);
  const [consolidatedLR, setConsolidatedLR] = useState(null);
  const [researchIdeas, setResearchIdeas] = useState([]);
  const [selectedIdea, setSelectedIdea] = useState(null);
  const [flowchart, setFlowchart] = useState(null);
  const [processingPaperIndex, setProcessingPaperIndex] = useState(-1);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [showSubjectInput, setShowSubjectInput] = useState(false);
  const [subjectInput, setSubjectInput] = useState('');
  const fileInputRef = useRef(null);


  useEffect(() => {
    const handleVoiceAction = (e) => {
      const { action, params } = e.detail;

      switch (action) {
        case 'set_research_idea_mode':
          if (params.mode) {
            setSearchMode(params.mode);
            addLog('system', `Switched to ${params.mode} mode via voice.`);
          }
          break;
        case 'upload_research_idea_papers':
          if (fileInputRef.current) {
            fileInputRef.current.click();
            addLog('system', 'Opening file picker via voice...');
          }
          break;
        case 'start_idea_extraction':
          stateRef.current.startExtraction();
          break;
        case 'generate_research_ideas':
          stateRef.current.generateIdeas();
          break;
        case 'select_research_idea': {
          const ideas = stateRef.current.researchIdeas;
          if (params.index && ideas && ideas[params.index - 1]) {
            stateRef.current.handleSelectIdea(ideas[params.index - 1]);
          }
          break;
        }
        case 'submit_idea_subject':
          if (params.subject) {
            stateRef.current.handleSubjectSubmit(params.subject);
          }
          break;
        case 'generate_idea_flowchart':
          stateRef.current.startFlowchartGeneration();
          break;
        case 'update_research_field': {
          const { field_name, value } = params;
          if (field_name === 'subject') setSearchData(prev => ({ ...prev, subject: value }));
          else if (field_name === 'specialization') setSearchData(prev => ({ ...prev, specialization: value }));
          else if (field_name === 'keywords') {
            const kws = Array.isArray(value) ? value : String(value).split(',').map(s => s.trim());
            setSearchData(prev => ({ ...prev, keywords: kws }));
          }
          break;
        }
        case 'run_methodology_search':
          if (params.subject) setSearchData(prev => ({ ...prev, subject: params.subject }));
          stateRef.current.handleSearch();
          break;
        case 'select_research_papers': {
          const ids = params.identifiers || [];
          const results = stateRef.current.searchResults;
          if (!results || results.length === 0) break;

          const wordMap = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4 };
          ids.forEach(id => {
            const lowerId = String(id).toLowerCase();
            let matchedIdx = -1;
            if (wordMap[lowerId] !== undefined) matchedIdx = wordMap[lowerId];
            else if (!isNaN(parseInt(lowerId))) matchedIdx = parseInt(lowerId) - 1;
            else matchedIdx = results.findIndex(p => (p.title || "").toLowerCase().includes(lowerId));

            if (matchedIdx !== -1 && matchedIdx < results.length) {
              stateRef.current.togglePaperSelection(results[matchedIdx]);
            }
          });
          break;
        }
      }
    };

    window.addEventListener('research_idea_action', handleVoiceAction);
    return () => window.removeEventListener('research_idea_action', handleVoiceAction);
  }, []);

  // --- Handlers ---

  const handleAddKeyword = () => {
    if (searchData.currentKeyword.trim() && !searchData.keywords.includes(searchData.currentKeyword.trim())) {
      setSearchData(prev => ({
        ...prev,
        keywords: [...prev.keywords, prev.currentKeyword.trim()],
        currentKeyword: ''
      }));
    }
  };

  const handleRemoveKeyword = (kw) => {
    setSearchData(prev => ({
      ...prev,
      keywords: prev.keywords.filter(k => k !== kw)
    }));
  };

  const handleSearch = async () => {
    setLoading(true);
    addLog('system', `Starting ${searchMode} search for base papers...`);
    try {
      const response = await fetch('/api/research-ideas/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: searchData.subject,
          specialization: searchData.specialization,
          keywords: searchData.keywords,
          mode: searchMode
        })
      });
      const data = await response.json();
      const papers = data.papers || [];
      setSearchResults(papers);
      if (papers.length === 0) {
        addLog('agent', "No papers found for your search criteria.");
      } else {
        addLog('agent', `Found ${papers.length} relevant publications.`);
      }
    } catch (error) {
      addLog('system', `Search failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const togglePaperSelection = (paper) => {
    if (paper.pdf_availabilty !== "Free PDF available") {
      addLog('agent', "This paper is not available for free access. Please select papers with PDF available.");
      return;
    }

    setSelectedPapers(prev => {
      const isSelected = prev.find(p => p.link === paper.link);
      if (isSelected) {
        return prev.filter(p => p.link !== paper.link);
      } else {
        if (prev.length >= 5) {
          addLog('agent', "You can select a maximum of 5 papers.");
          return prev;
        }
        return [...prev, paper];
      }
    });
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (uploadedFiles.length + files.length > 5) {
      addLog('agent', "You can upload a maximum of 5 papers.");
      return;
    }

    const newFiles = files.map(file => ({
      file,
      name: file.name,
      id: Math.random().toString(36).substr(2, 9),
      status: 'pending'
    }));

    setUploadedFiles(prev => [...prev, ...newFiles]);
  };

  const removeUploadedFile = (id) => {
    setUploadedFiles(prev => prev.filter(f => f.id !== id));
  };

  const startExtraction = async () => {
    if (searchMode === 'upload' ? uploadedFiles.length === 0 : selectedPapers.length === 0) return;
    setStep(3);
    setExtractionResults([]);

    addLog('system', "Initializing secure folder and starting paper extraction...");

    try {
      // 1. Create Folder
      await fetch('/api/research-ideas/create-folder', { method: 'POST' });

      const papersToProcess = searchMode === 'upload' ? uploadedFiles : selectedPapers;
      const results = [];

      for (let i = 0; i < papersToProcess.length; i++) {
        setProcessingPaperIndex(i);
        const paper = papersToProcess[i];
        const paperTitle = searchMode === 'upload' ? paper.name : paper.title;
        addLog('agent', `Processing paper ${i + 1}/${papersToProcess.length}: ${paperTitle}`);

        try {
          let paperUrl = '';
          if (searchMode === 'upload') {
            // Upload to S3 first
            const formData = new FormData();
            formData.append('file', paper.file);
            const uploadRes = await fetch('/api/research-ideas/upload', {
              method: 'POST',
              body: formData
            });
            const uploadData = await uploadRes.json();
            paperUrl = uploadData.results?.s3_url || uploadData.s3_url;
          } else {
            paperUrl = paper.link;
          }

          const res = await fetch('/api/research-ideas/extract-lr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              urlLR: paperUrl,
              pdf_url: paperUrl,
              citation_format: 'APA',
              api_key: localStorage.getItem('api_key') || '',
              openapikey: localStorage.getItem('api_key') || ''
            })
          });
          const lrData = await res.json();
          results.push({
            ...lrData,
            originalPaper: paper
          });
          setExtractionResults([...results]);
        } catch (err) {
          addLog('system', `Failed to process paper: ${paper.title}`);
        }
      }

      setProcessingPaperIndex(-1);
      addLog('agent', "Extraction complete. Synthesizing consolidated literature review...");

      // 2. Consolidate
      setIsSynthesizing(true);
      const consRes = await fetch('/api/research-ideas/consolidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          combinedLR: results.map(r => ({
            individual_title: r.title,
            literature_review: r.literature_review,
            citation: r.citation
          }))
        })
      });
      const consData = await consRes.json();
      const lrContent = consData.results?.['consolidated lr'] || consData.results || "Consolidation failed";
      setConsolidatedLR(typeof lrContent === 'object' ? JSON.stringify(lrContent, null, 2) : String(lrContent));
      setIsSynthesizing(false);
      addLog('agent', "Literature Review consolidation complete. You can now generate research ideas.");
    } catch (error) {
      addLog('system', `Workflow failed: ${error.message}`);
      setStep(2);
    }
  };

  const generateIdeas = async () => {
    setLoading(true);
    addLog('agent', "Generating research ideas based on the literature review...");
    try {
      const ideasRes = await fetch('/api/research-ideas/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: searchData.subject || subjectInput,
          combinedLR: extractionResults.map(r => ({
            individual_title: r.title,
            literature_review: r.literature_review,
            citation: r.citation
          }))
        })
      });
      const ideasData = await ideasRes.json();
      const rawIdeas = ideasData.results?.Research_Ideas || ideasData.Research_Ideas || [];
      const normalizedIdeas = rawIdeas.map(i => {
        if (typeof i === 'string') return { idea: i };
        if (i && typeof i === 'object') return { ...i, idea: i.idea || i.concept || i.title || "Proposed Research Idea" };
        return { idea: String(i) };
      });

      setResearchIdeas(normalizedIdeas);
      setStep(4);
      addLog('agent', `Generated ${normalizedIdeas.length} unique research ideas for you.`);
    } catch (error) {
      addLog('system', `Idea generation failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectIdea = (idea) => {
    setSelectedIdea(idea);
    setShowSubjectInput(true);
    addLog('agent', "Great choice! Now, please provide the Subject of Study for this research idea.");
  };

  const handleSubjectSubmit = (externalSubject = null) => {
    const finalSubject = (typeof externalSubject === 'string' ? externalSubject : subjectInput).trim();
    if (!finalSubject) {
      addLog('system', "Please enter a Subject of Study.");
      return;
    }
    setSearchData(prev => ({ ...prev, subject: finalSubject }));
    setSubjectInput(finalSubject);
    setShowSubjectInput(false);
    addLog('agent', "Subject set. Should I generate the methodology flowchart for you?");
  };

  const startFlowchartGeneration = async () => {
    const currentSubject = subjectInput || searchData.subject;
    const ideaText = typeof selectedIdea === 'object' ? selectedIdea.idea : selectedIdea;

    if (!currentSubject) {
      addLog('agent', "Please provide a Subject of Study before generating the methodology.");
      setShowSubjectInput(true);
      return;
    }

    setStep(5);
    setLoading(true);
    addLog('system', `Generating methodology flowchart for: ${ideaText}`);

    try {
      const res = await fetch('/api/research-ideas/flowchart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          research_idea: ideaText,
          subject: currentSubject
        })
      });
      const data = await res.json();

      // Strict parsing according to provided schema
      const results = data.results || data;
      const extractedPhases = (results.Phases || []).map(p => ({
        Name: p.Name || "Phase",
        Steps: p.Steps || []
      }));

      const normalized = {
        Chart_Title: results.Chart_Title || "Methodology Flowchart",
        Phases: extractedPhases
      };

      if (extractedPhases.length === 0) {
        addLog('system', "The AI returned a valid response but no phase steps were found.");
      }

      setFlowchart(normalized);
      addLog('agent', "Methodology flowchart generated successfully.");
    } catch (error) {
      addLog('system', `Flowchart generation failed: ${error.message}`);
      setFlowchart({ Phases: [], error: error.message });
    } finally {
      setLoading(false);
    }
  };

  // --- Voice AI Interaction ---
  const stateRef = useRef({
    searchMode, searchData, searchResults, uploadedFiles, researchIdeas, selectedIdea,
    handleSearch, startExtraction, generateIdeas, handleSelectIdea, handleSubjectSubmit, startFlowchartGeneration,
    togglePaperSelection
  });

  useEffect(() => {
    stateRef.current = {
      searchMode, searchData, searchResults, uploadedFiles, researchIdeas, selectedIdea,
      handleSearch, startExtraction, generateIdeas, handleSelectIdea, handleSubjectSubmit, startFlowchartGeneration,
      togglePaperSelection
    };
  });

  // --- UI Components ---

  const renderSearch = () => (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        style={{ maxWidth: '1000px', margin: '0 auto' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h2 style={{ fontSize: '42px', fontWeight: 900, marginBottom: '8px' }}>
            <span style={{ color: '#d32f2f' }}>Research</span> Idea Discovery
          </h2>
          <p style={{ fontSize: '15px', color: '#64748b', maxWidth: '600px', margin: '0 auto', lineHeight: '1.5' }}>
            Identify gaps and generate groundbreaking research concepts using automated literature synthesis.
          </p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
          <button
            onClick={() => setSearchMode('simple')}
            style={{
              padding: '12px 32px', borderRadius: '12px', border: searchMode === 'simple' ? 'none' : '1px solid #e2e8f0',
              background: searchMode === 'simple' ? '#d32f2f' : 'white',
              color: searchMode === 'simple' ? 'white' : '#64748b',
              fontWeight: 800, cursor: 'pointer', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', fontSize: '15px',
              boxShadow: searchMode === 'simple' ? '0 4px 12px rgba(211,47,47,0.2)' : 'none'
            }}>Simple Search</button>
          <button
            onClick={() => setSearchMode('deep')}
            style={{
              padding: '12px 32px', borderRadius: '12px', border: searchMode === 'deep' ? 'none' : '1px solid #e2e8f0',
              background: searchMode === 'deep' ? '#d32f2f' : 'white',
              color: searchMode === 'deep' ? 'white' : '#64748b',
              fontWeight: 800, cursor: 'pointer', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', fontSize: '15px',
              boxShadow: searchMode === 'deep' ? '0 4px 12px rgba(211,47,47,0.2)' : 'none'
            }}>Deep Search</button>
          <button
            onClick={() => setSearchMode('upload')}
            style={{
              padding: '12px 32px', borderRadius: '12px', border: searchMode === 'upload' ? 'none' : '1px solid #e2e8f0',
              background: searchMode === 'upload' ? '#d32f2f' : 'white',
              color: searchMode === 'upload' ? 'white' : '#64748b',
              fontWeight: 800, cursor: 'pointer', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', fontSize: '15px',
              boxShadow: searchMode === 'upload' ? '0 4px 12px rgba(211,47,47,0.2)' : 'none'
            }}>Upload Papers</button>
        </div>

        <div className="glass-card" style={{ padding: '3rem', background: 'white', color: '#1e293b', borderRadius: '24px', boxShadow: '0 10px 40px rgba(0,0,0,0.06)', border: '1px solid #f1f5f9' }}>

          {searchMode === 'upload' ? (
            <div style={{ textAlign: 'center' }}>
              <input type="file" ref={fileInputRef} multiple accept=".pdf" style={{ display: 'none' }} onChange={handleFileChange} />
              <div
                onClick={() => fileInputRef.current.click()}
                style={{
                  border: '2px dashed #cbd5e1', borderRadius: '24px', padding: '3rem 2rem',
                  cursor: 'pointer', background: '#f8fafc', transition: 'all 0.3s ease'
                }}
                onMouseOver={(e) => e.currentTarget.style.borderColor = '#d32f2f'}
                onMouseOut={(e) => e.currentTarget.style.borderColor = '#cbd5e1'}
              >
                <div style={{ width: '48px', height: '48px', background: 'rgba(211, 47, 47, 0.05)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem auto', color: '#d32f2f' }}>
                  <Plus size={24} />
                </div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '4px' }}>Upload Research Papers</h3>
                <p style={{ color: '#64748b', fontSize: '13px' }}>Drag and drop or click to upload PDF publications (Max 5)</p>
              </div>


              {uploadedFiles.length > 0 && (
                <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'left' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#1e293b', textTransform: 'uppercase' }}>Selected Files ({uploadedFiles.length})</h4>
                  {uploadedFiles.map(file => (
                    <div key={file.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 1rem', background: '#f1f5f9', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <FileText size={18} color="#d32f2f" />
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{file.name}</span>
                      </div>
                      <Trash2 size={16} color="#94a3b8" style={{ cursor: 'pointer' }} onClick={() => removeUploadedFile(file.id)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', alignItems: 'flex-start' }}>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', gridColumn: searchMode === 'simple' ? 'span 2' : 'span 1' }}>
                <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Subject of Study</label>
                <div style={{ position: 'relative' }}>
                  < Globe size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="text"
                    placeholder="e.g. Artificial Intelligence"
                    value={searchData.subject}
                    onChange={(e) => setSearchData({ ...searchData, subject: e.target.value })}
                    className="premium-input"
                    style={{ paddingLeft: '40px' }}
                  />
                </div>
              </div>

              {searchMode === 'deep' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Specialization</label>
                  <div style={{ position: 'relative' }}>
                    <Target size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="text"
                      placeholder="e.g. Deep Learning"
                      value={searchData.specialization}
                      onChange={(e) => setSearchData({ ...searchData, specialization: e.target.value })}
                      className="premium-input"
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </div>
              )}

              {searchMode === 'deep' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', gridColumn: 'span 2' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Target Keywords</label>
                  <div style={{ position: 'relative' }}>
                    <Database size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="text"
                      placeholder="Type and press Enter to add keywords"
                      value={searchData.currentKeyword}
                      onChange={(e) => setSearchData({ ...searchData, currentKeyword: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddKeyword()}
                      className="premium-input"
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                    {searchData.keywords.map(kw => (
                      <span key={kw} className="tag" style={{ background: '#f1f5f9', padding: '4px 10px', borderRadius: '4px', fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {kw}
                        <Trash2 size={14} style={{ cursor: 'pointer', opacity: 0.5 }} onClick={() => handleRemoveKeyword(kw)} />
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: '2.5rem', display: 'flex', justifyContent: 'center' }}>
            <button
              className="btn-primary"
              onClick={searchMode === 'upload' ? startExtraction : handleSearch}
              disabled={loading || (searchMode === 'upload' ? uploadedFiles.length === 0 : !searchData.subject)}
              style={{
                background: '#d32f2f', color: 'white', padding: '14px 45px',
                borderRadius: '30px', border: 'none', fontWeight: 800, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 8px 25px rgba(211,47,47,0.2)',
                fontSize: '16px'
              }}>
              {loading ? <Loader2 size={20} className="animate-spin" /> : (searchMode === 'upload' ? <Sparkles size={20} /> : <Search size={20} />)}
              {loading ? 'Processing...' : (searchMode === 'upload' ? 'Start Idea Generation' : 'Discover Base Papers')}
            </button>
          </div>
        </div>
      </motion.div>

      {searchMode !== 'upload' && searchResults.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: '3rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '20px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Database size={20} color="#d32f2f" />
              Available Publications ({searchResults.length})
            </h3>
            <div style={{ fontSize: '13px', color: '#64748b' }}>
              Select up to 5 papers with <span style={{ color: '#166534', fontWeight: 700 }}>Free PDF</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '1.5rem' }}>
            {searchResults.map((paper, idx) => {
              const isSelected = selectedPapers.find(p => p.link === paper.link);
              const isPdf = paper.pdf_availabilty === "Free PDF available";

              return (
                <div
                  key={idx}
                  onClick={() => togglePaperSelection(paper)}
                  className={`glass-card ${isSelected ? 'selected' : ''}`}
                  style={{
                    padding: '1.5rem', cursor: 'pointer', position: 'relative',
                    border: isSelected ? '2px solid #d32f2f' : '1px solid #e2e8f0',
                    background: isSelected ? 'rgba(211, 47, 47, 0.02)' : 'white',
                    opacity: !isPdf && !isSelected ? 0.6 : 1,
                    filter: !isPdf && !isSelected ? 'grayscale(0.5)' : 'none',
                    display: 'flex', flexDirection: 'column', gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <span style={{
                        fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '10px',
                        background: isPdf ? '#dcfce7' : '#fee2e2',
                        color: isPdf ? '#166534' : '#991b1b'
                      }}>
                        {isPdf ? 'PDF Available' : 'No Free Access'}
                      </span>
                      <span style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8' }}>{paper.source} • {paper.year}</span>
                    </div>
                    {isSelected && <CheckCircle size={18} color="#d32f2f" />}
                  </div>
                  <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#1e293b', lineHeight: '1.4', margin: 0 }}>{paper.title}</h4>
                  <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>{paper.authors}</p>
                </div>
              );
            })}
          </div>

          <div style={{ position: 'sticky', bottom: '2rem', display: 'flex', justifyContent: 'center', marginTop: '3rem', zIndex: 10 }}>
            <button
              onClick={startExtraction}
              disabled={selectedPapers.length === 0}
              className="btn-primary"
              style={{
                background: '#d32f2f', padding: '14px 40px', borderRadius: '30px',
                boxShadow: '0 10px 30px rgba(211,47,47,0.3)', fontWeight: 800
              }}
            >
              Start Idea Generation ({selectedPapers.length}/5)
              <ChevronRight size={18} />
            </button>
          </div>
        </motion.div>
      )}
    </>
  );

  const renderProcessing = () => (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <h2 style={{ fontSize: '32px', fontWeight: 900, color: 'white', marginBottom: '8px' }}>Synthesizing Literature Landscape</h2>
        <p style={{ fontSize: '15px', color: '#94a3b8' }}>Extracting deep insights from your selected publications...</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '350px 1fr', gap: '3rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ fontSize: '12px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px', padding: '0 8px' }}>Pipeline Status</h3>
          {(Array.isArray(searchMode === 'upload' ? uploadedFiles : selectedPapers) ? (searchMode === 'upload' ? uploadedFiles : selectedPapers) : []).map((paper, idx) => {
            const isProcessing = processingPaperIndex === idx;
            const isDone = extractionResults.length > idx;
            const paperTitle = searchMode === 'upload' ? (paper?.name || 'Uploaded File') : (paper?.title || 'Unknown Paper');

            return (
              <div key={idx} className="glass-card" style={{
                padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem',
                border: isProcessing ? '1px solid #d32f2f' : isDone ? '1px solid #16a34a' : '1px solid var(--border-glass)',
                background: isProcessing ? 'rgba(211, 47, 47, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                opacity: isProcessing || isDone ? 1 : 0.4
              }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '12px', fontWeight: 800, background: 'rgba(255,255,255,0.05)', color: '#94a3b8'
                }}>
                  {isDone ? <CheckCircle size={18} color="#16a34a" /> : isProcessing ? <Loader2 size={18} className="animate-spin" color="#d32f2f" /> : idx + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: '14px', fontWeight: 700, color: 'white', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{paperTitle}</p>
                  <p style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', margin: '2px 0 0 0' }}>{isDone ? 'Completed' : isProcessing ? 'Extracting...' : 'Queued'}</p>
                </div>
              </div>
            );
          })}

          <div className="glass-card" style={{
            padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem',
            border: isSynthesizing ? '1px solid #9333ea' : '1px solid var(--border-glass)',
            background: isSynthesizing ? 'rgba(147, 51, 234, 0.05)' : 'rgba(255, 255, 255, 0.02)',
            opacity: isSynthesizing ? 1 : 0.4
          }}>
            <div style={{
              width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(255,255,255,0.05)', color: '#94a3b8'
            }}>
              {isSynthesizing ? <Loader2 size={18} className="animate-spin" color="#9333ea" /> : <GitBranch size={18} />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: '14px', fontWeight: 700, color: 'white', margin: 0 }}>Consolidated Synthesis</p>
              <p style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', margin: '2px 0 0 0' }}>{isSynthesizing ? 'In Progress...' : 'Waiting'}</p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <h3 style={{ fontSize: '12px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px', padding: '0 8px' }}>
            {consolidatedLR ? "Consolidated Literature Synthesis" : "Live Insights"}
          </h3>
          <AnimatePresence mode='wait'>
            {consolidatedLR ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                className="glass-card" style={{ padding: '2.5rem', borderLeft: '4px solid #9333ea', background: 'white' }}
              >
                {/* Synthesis report view remains same */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(147, 51, 234, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9333ea' }}>
                    <Layout size={24} />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', margin: 0 }}>Synthesis Report</h4>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>Aggregated insights from {extractionResults.length} publications</p>
                  </div>
                </div>

                <div style={{
                  fontSize: '15px', color: '#334155', lineHeight: '1.8', whiteSpace: 'pre-wrap',
                  background: '#f8fafc', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0'
                }}>
                  {consolidatedLR || ""}
                </div>

                <div style={{ marginTop: '2.5rem', display: 'flex', justifyContent: 'center' }}>
                  <button
                    onClick={generateIdeas}
                    disabled={loading}
                    className="btn-primary"
                    style={{
                      background: '#d32f2f', padding: '14px 40px', borderRadius: '30px',
                      boxShadow: '0 10px 30px rgba(211,47,47,0.3)', fontWeight: 800,
                      display: 'flex', alignItems: 'center', gap: '10px'
                    }}
                  >
                    {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                    Generate Research Ideas
                  </button>
                </div>
              </motion.div>
            ) : isSynthesizing ? (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', color: '#64748b' }}
              >
                <div className="modern-swirl"></div>
                <p style={{ fontSize: '15px', fontWeight: 600 }}>Synthesizing Consolidated Literature Review...</p>
              </motion.div>
            ) : extractionResults.length > 0 ? (
              <motion.div
                key={extractionResults.length}
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
              >
                {/* Individual results only shown while extraction is in progress, hidden when consolidation starts */}
                {extractionResults.map((res, i) => (
                  <div key={i} className="glass-card" style={{ padding: '2rem', borderLeft: '4px solid #d32f2f' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                      <h4 style={{ fontWeight: 800, color: '#d32f2f', fontSize: '16px', margin: 0 }}>{res.title}</h4>
                      <div style={{ fontSize: '10px', background: 'rgba(211, 47, 47, 0.1)', color: '#d32f2f', padding: '4px 10px', borderRadius: '4px', fontWeight: 800 }}>APA CITATION READY</div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                      <div>
                        <p style={{ fontSize: '11px', color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>Methodology</p>
                        <p style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: '1.6', margin: 0 }}>{res.literature_review?.Methodology}</p>
                      </div>
                      <div>
                        <p style={{ fontSize: '11px', color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>Key Novelty</p>
                        <p style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: '1.6', margin: 0 }}>{res.literature_review?.Novelty}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : (
              <div className="glass-card" style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', color: '#64748b' }}>
                <Brain size={48} style={{ opacity: 0.1 }} />
                <p style={{ fontSize: '15px' }}>Initializing analysis engine...</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );

  const renderIdeas = () => (
    <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '5rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
        <h2 style={{ fontSize: '42px', fontWeight: 900, marginBottom: '8px' }}>
          Generated <span style={{ color: '#d32f2f' }}>Research Concepts</span>
        </h2>
        <p style={{ fontSize: '15px', color: '#94a3b8' }}>Choose a research idea to generate its core methodology flowchart.</p>
      </div>

      {/* Removed Manual Subject Input as system now provides it */}

      {showSubjectInput && (
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="glass-card" style={{ padding: '2.5rem', marginBottom: '3rem', border: '2px solid #d32f2f', background: 'white' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 900, color: '#1e293b', marginBottom: '8px' }}>Subject of Study</h3>
              <p style={{ fontSize: '13px', color: '#64748b' }}>Please provide the specific subject area for: <strong>{selectedIdea?.idea}</strong></p>
            </div>
            <div style={{ position: 'relative' }}>
              <Globe size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#d32f2f' }} />
              <input
                type="text"
                placeholder="e.g. Artificial Intelligence and Ethics"
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                className="premium-input"
                style={{ paddingLeft: '48px', border: '1px solid #e2e8f0' }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={handleSubjectSubmit}
                className="btn-primary"
                style={{ background: '#d32f2f', padding: '12px 30px', borderRadius: '12px', fontWeight: 800 }}
              >
                Set Subject
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {selectedIdea && !showSubjectInput && step === 4 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          className="glass-card" style={{ padding: '2.5rem', marginBottom: '3rem', textAlign: 'center', border: '2px solid #16a34a', background: 'white' }}
        >
          <h3 style={{ fontSize: '20px', fontWeight: 900, color: '#1e293b', marginBottom: '1.5rem' }}>Ready to generate the flowchart?</h3>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
            <button
              onClick={startFlowchartGeneration}
              className="btn-primary"
              style={{ background: '#16a34a', padding: '14px 40px', borderRadius: '30px', fontWeight: 800 }}
            >
              <GitBranch size={20} /> Generate Flowchart
            </button>
            <button
              onClick={() => { setSelectedIdea(null); setStep(4); }}
              className="btn-primary"
              style={{ background: '#64748b', padding: '14px 40px', borderRadius: '30px', fontWeight: 800 }}
            >
              Change Idea
            </button>
          </div>
        </motion.div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '2rem' }}>
        {(researchIdeas || []).map((idea, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.1 }}
            onClick={() => {
              handleSelectIdea(idea);
            }}
            className="glass-card"
            style={{
              padding: '2.5rem', cursor: 'pointer', position: 'relative', overflow: 'hidden',
              display: 'flex', flexDirection: 'column', gap: '1.5rem', background: 'white',
              border: '1px solid #e2e8f0', borderRadius: '24px'
            }}
          >
            <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: '#d32f2f' }} />
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(211, 47, 47, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d32f2f' }}>
              <Sparkles size={20} />
            </div>
            <p style={{ fontSize: '18px', fontStyle: 'italic', fontWeight: 800, color: '#1e293b', leadingHeight: '1.5', margin: 0 }}>
              {idea.idea}
            </p>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', color: '#64748b', fontSize: '13px', fontWeight: 700 }}>
              Generate Methodology <ChevronRight size={16} style={{ marginLeft: '4px' }} />
            </div>
          </motion.div>
        ))}
      </div>

      {consolidatedLR && (
        <div className="glass-card" style={{ padding: '3rem', marginTop: '5rem', background: 'white', borderTop: '4px solid #d32f2f' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '2rem' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '16px', background: 'rgba(211, 47, 47, 0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d32f2f' }}>
              <FileText size={24} />
            </div>
            <h3 style={{ fontSize: '24px', fontWeight: 900, color: '#1e293b', margin: 0 }}>Consolidated Literature Synthesis</h3>
          </div>
          <div style={{ fontSize: '15px', color: '#475569', lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>
            {consolidatedLR}
          </div>
        </div>
      )}
    </div>
  );

  const renderFlowchart = () => (
    <div style={{ maxWidth: '1000px', margin: '0 auto', paddingBottom: '5rem' }}>
      <button
        onClick={() => setStep(4)}
        style={{ background: 'none', border: 'none', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 700, marginBottom: '2rem' }}
      >
        <ChevronRight size={18} style={{ transform: 'rotate(180deg)' }} /> Back to Ideas
      </button>

      <div className="glass-card" style={{ padding: '3.5rem', background: 'white', borderRadius: '32px', position: 'relative', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        <div style={{ position: 'absolute', top: '2rem', right: '2rem', opacity: 0.03 }}>
          <GitBranch size={160} />
        </div>

        <div style={{ marginBottom: '3.5rem' }}>
          <h2 style={{ fontSize: '32px', fontWeight: 900, color: '#1e293b', marginBottom: '1rem', lineHeight: '1.3' }}>
            {selectedIdea?.idea}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', background: '#f1f5f9', padding: '4px 12px', borderRadius: '4px' }}>Base Methodology</span>
            <span style={{ color: '#e2e8f0' }}>•</span>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>{searchData.subject}</span>
          </div>
        </div>

        {loading ? (
          <div style={{ height: '400px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem' }}>
            <div className="modern-swirl"></div>
            <p style={{ fontSize: '15px', color: '#64748b', fontWeight: 600 }}>Mapping architectural phases...</p>
          </div>
        ) : (flowchart && flowchart.Phases && flowchart.Phases.length > 0) ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: '2rem' }}>
              <div style={{ flex: 1, minWidth: '300px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Globe size={14} color="#d32f2f" />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#d32f2f', textTransform: 'uppercase', letterSpacing: '1px' }}>Subject of Study</span>
                </div>
                <h4 style={{ fontSize: '24px', fontWeight: 900, color: '#1e293b', margin: 0 }}>{subjectInput || searchData.subject}</h4>
              </div>
              <div style={{
                background: '#f8fafc', padding: '1rem 1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0',
                display: 'flex', alignItems: 'center', gap: '12px'
              }}>
                <Table size={20} color="#d32f2f" />
                <span style={{ fontWeight: 800, color: '#1e293b' }}>{flowchart.Chart_Title || "Conceptual Framework"}</span>
              </div>
            </div>

            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '3rem' }}>
              <div style={{ position: 'absolute', left: '24px', top: '30px', bottom: '30px', width: '2px', background: 'linear-gradient(to bottom, #d32f2f, #9333ea)', opacity: 0.1 }} />

              {flowchart.Phases.map((phase, pIdx) => (
                <motion.div
                  key={pIdx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: pIdx * 0.1 }}
                  style={{ position: 'relative', paddingLeft: '4rem' }}
                >
                  <div style={{
                    position: 'absolute', left: 0, top: 0, width: '48px', height: '48px',
                    borderRadius: '16px', background: 'white', border: '2px solid #f1f5f9',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#1e293b', fontWeight: 900, zIndex: 2, boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
                  }}>
                    {pIdx + 1}
                  </div>

                  <div className="glass-card" style={{ padding: '2rem', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b', marginBottom: '1.5rem' }}>{phase.Name || phase.title || phase.step || `Phase ${pIdx + 1}`}</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                      {(phase.Steps || []).map((step, sIdx) => (
                        <div key={sIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', color: '#475569', fontSize: '14px', lineHeight: '1.5' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#d32f2f', marginTop: '6px', flexShrink: 0, opacity: 0.5 }} />
                          {typeof step === 'object' ? (step.text || step.name || JSON.stringify(step)) : step}
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '2rem' }}>
              <button
                className="btn-primary"
                onClick={() => window.print()}
                style={{ background: '#1e293b', padding: '14px 40px', borderRadius: '30px', fontWeight: 800, gap: '10px' }}
              >
                <Download size={20} /> Export Methodology
              </button>
            </div>
          </div>
        ) : (
          <div style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', color: '#64748b' }}>
            <AlertCircle size={40} color="#d32f2f" style={{ opacity: 0.5 }} />
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontWeight: 700, margin: 0 }}>Failed to load flowchart structure.</p>
              <p style={{ fontSize: '13px', maxWidth: '300px', marginTop: '4px' }}>
                {flowchart?.error || "The methodology generation did not return a valid phase map. Please try again or check the subject input."}
              </p>
            </div>
            <button
              onClick={() => { setFlowchart(null); setStep(4); }}
              style={{ background: '#f1f5f9', border: 'none', padding: '8px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, color: '#1e293b' }}
            >
              Back to Ideas
            </button>
          </div>
        )
        }
      </div>
    </div>
  );

  return (
    <div className="min-h-screen pt-24 px-6 md:px-12 pb-32">
      {/* Breadcrumbs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', marginBottom: '4rem', flexWrap: 'wrap' }}>
        {[
          { n: 1, label: 'Discovery' },
          { n: 2, label: 'Selection' },
          { n: 3, label: 'Literature Review' },
          { n: 4, label: 'Research Ideas' },
          { n: 5, label: 'Methodology' }
        ].map(s => (
          <React.Fragment key={s.n}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', minWidth: '100px' }}>
              <div style={{
                width: '32px', height: '32px', borderRadius: '50%', border: '2px solid',
                borderColor: step === s.n ? '#d32f2f' : step > s.n ? '#16a34a' : '#e2e8f0',
                background: step === s.n ? '#d32f2f' : step > s.n ? '#16a34a' : 'transparent',
                color: step >= s.n ? 'white' : '#94a3b8',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 900,
                transition: 'all 0.3s ease'
              }}>
                {step > s.n ? <CheckCircle size={18} /> : s.n}
              </div>
              <span style={{
                fontSize: '11px', fontWeight: 800,
                color: step === s.n ? '#d32f2f' : step > s.n ? '#16a34a' : '#94a3b8',
                textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'center'
              }}>
                {s.label}
              </span>
            </div>
            {s.n < 5 && (
              <div style={{ color: '#e2e8f0', marginTop: '-20px' }}>
                <ChevronRight size={20} />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && renderSearch()}
        {step === 2 && renderSearch()} {/* Step 2 is still part of the search results view */}
        {step === 3 && renderProcessing()}
        {step === 4 && renderIdeas()}
        {step === 5 && renderFlowchart()}
      </AnimatePresence>
    </div>
  );
};

export default ResearchIdeaGenerator;
