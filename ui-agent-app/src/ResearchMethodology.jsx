import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Brain, BookOpen, Layers, Type, Key, Loader, CheckCircle, RefreshCw, ChevronDown, ChevronRight, Check, ExternalLink, FileText, ChevronUp } from 'lucide-react';

const ResearchMethodology = ({ addLog, setLoading, loading }) => {
  const [searchMode, setSearchMode] = useState('simple');
  const [papers, setPapers] = useState(null);
  const [expandedPaper, setExpandedPaper] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    subject: '',
    discipline: '',
    domain: '',
    researchIdea: '',
    keywords: ''
  });
  
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [result, setResult] = useState(null);
  const [gapsData, setGapsData] = useState(null);
  const [paperGaps, setPaperGaps] = useState(null);
  const [scopeResult, setScopeResult] = useState(null);
  const [currentAgent, setCurrentAgent] = useState(0); 
  const [expandedSections, setExpandedSections] = useState(new Set());
  const [isGenerating, setIsGenerating] = useState(false); // local generation state
  
  // Ref to hold the latest state and handlers to avoid closure traps in useEffect
  const stateRef = useRef({ papers, formData, handleSearch, handleGenerateScope, handleRunMethodology });
  useEffect(() => {
    stateRef.current = { papers, formData, handleSearch, handleGenerateScope, handleRunMethodology };
  });

  useEffect(() => {
    const handleVoiceField = (e) => {
      const { field_name, value } = e.detail;
      const cleanField = String(field_name).trim();
      if (cleanField === 'search_mode' || cleanField === 'searchMode') {
        setSearchMode(value);
      }
      setFormData(prev => ({ ...prev, [cleanField]: value }));
    };
    const handleVoiceMode = (e) => {
      setSearchMode(e.detail.mode);
    };
    const handleVoiceSearch = (e) => {
      // If voice provides specific fields, we update the local form and pass them to search
      if (e.detail.subject) setFormData(prev => ({ ...prev, subject: e.detail.subject }));
      if (e.detail.title) setFormData(prev => ({ ...prev, title: e.detail.title }));
      if (e.detail.domain) setFormData(prev => ({ ...prev, domain: e.detail.domain }));
      if (e.detail.discipline) setFormData(prev => ({ ...prev, discipline: e.detail.discipline }));
      if (e.detail.keywords) {
        const kw = Array.isArray(e.detail.keywords) ? e.detail.keywords.join(', ') : e.detail.keywords;
        setFormData(prev => ({ ...prev, keywords: kw }));
      }
      
      stateRef.current.handleSearch(e.detail.search_mode || 'simple', e.detail);
    };
    const handleVoiceScope = () => {
      stateRef.current.handleGenerateScope();
    };
    const handleVoiceRun = () => {
      stateRef.current.handleRunMethodology();
    };
    const handleVoiceExpand = (e) => {
      let paperIdx = e.detail.calculatedIndex;
      
      if (paperIdx === undefined || paperIdx === -1) {
        const iden = String(e.detail.index || e.detail.identifier || '0').toLowerCase().trim();
        const kwMap = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4 };
        if (kwMap[iden] !== undefined) paperIdx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) paperIdx = parseInt(iden) - 1;
      }
      
      if (paperIdx !== -1 && paperIdx !== undefined) {
        setExpandedPaper(prev => prev === paperIdx ? null : paperIdx);
      }
    };
    const handleVoiceOpenLink = (e) => {
      let paperIdx = e.detail.calculatedIndex;

      if (paperIdx === undefined || paperIdx === -1) {
        const iden = String(e.detail.index || e.detail.identifier || '0').toLowerCase().trim();
        const kwMap = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, '1st': 0, '2nd': 1, '3rd': 2, '4th': 3, '5th': 4 };
        if (kwMap[iden] !== undefined) paperIdx = kwMap[iden];
        else if (!isNaN(parseInt(iden))) paperIdx = parseInt(iden) - 1;
      }

      const currentPapers = stateRef.current.papers;
      if (paperIdx !== -1 && paperIdx !== undefined && currentPapers && currentPapers[paperIdx]) {
        const url = currentPapers[paperIdx].url || currentPapers[paperIdx].link || '#';
        if (url !== '#') window.open(url, '_blank');
      }
    };

    window.addEventListener('set_methodology_field', handleVoiceField);
    window.addEventListener('set_methodology_search_mode', handleVoiceMode);
    window.addEventListener('run_methodology_search', handleVoiceSearch);
    window.addEventListener('generate_methodology_scope', handleVoiceScope);
    window.addEventListener('run_33_point_methodology', handleVoiceRun);
    window.addEventListener('expand_paper_summary', handleVoiceExpand);
    window.addEventListener('open_link', handleVoiceOpenLink);

    return () => {
      window.removeEventListener('set_methodology_field', handleVoiceField);
      window.removeEventListener('set_methodology_search_mode', handleVoiceMode);
      window.removeEventListener('run_methodology_search', handleVoiceSearch);
      window.removeEventListener('generate_methodology_scope', handleVoiceScope);
      window.removeEventListener('run_33_point_methodology', handleVoiceRun);
      window.removeEventListener('expand_paper_summary', handleVoiceExpand);
      window.removeEventListener('open_link', handleVoiceOpenLink);
    };
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  async function handleSearch(mode = searchMode, overrideData = null) {
    const activeMode = mode || searchMode;
    setSearchMode(activeMode);
    setLoading(true);
    setResult(null);
    setPapers(null);
    setGapsData(null);
    setPaperGaps(null);
    setScopeResult(null);
    setCurrentAgent(0);
    setProgress(0);

    try {
      setStatusText('Searching basepapers...');
      addLog('system', 'Initiating ' + activeMode + ' search for methodology basepapers...');
      setProgress(40);

      // Use overrides from voice if available, otherwise fallback to formData
      const subject = overrideData?.title || overrideData?.subject || formData.title || formData.subject;
      const specialization = overrideData?.domain || formData.domain;
      let keywords = overrideData?.keywords || formData.keywords;
      
      if (Array.isArray(keywords)) {
        keywords = keywords; // already a list
      } else if (typeof keywords === 'string') {
        keywords = keywords.split(',').map(k => k.trim()).filter(Boolean);
      } else {
        keywords = [];
      }

      const searchRes = await fetch('/api/methodology/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject,
          specialization: specialization,
          keywords: keywords,
          is_deep: activeMode === 'deep'
        })
      });
      const searchData = await searchRes.json();
      if (searchData.error || !searchData.papers || searchData.papers.length === 0) {
        throw new Error(searchData.error || "No papers found. Try adjusting keywords.");
      }

      const topPapers = searchData.papers.slice(0, 5);
      setPapers(topPapers);
      setProgress(60);
      setStatusText('Fetching research gaps for each paper...');
      addLog('system', 'Running gap analysis for all 5 papers...');

      // Call get-gaps for all 5 papers so expanded cards can show gaps
      try {
        const gapsRes = await fetch('/api/methodology/get-gaps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ papers: topPapers })
        });
        const gapsJson = await gapsRes.json();
        if (!gapsJson.error && gapsJson.results) {
          setPaperGaps(gapsJson.results); // array of per-paper objects
          addLog('agent', `Gap analysis complete for ${gapsJson.results.length} papers. Expand any card to view gaps.`);
        }
      } catch (e) {
        addLog('system', 'Gap fetch skipped: ' + e.message);
      }

      setProgress(100);
      setStatusText('Search Complete');
      addLog('agent', `Found ${topPapers.length} papers. Click "Generate Scope Objectives" to continue.`);

    } catch (err) {
      addLog('system', 'Search failed: ' + err.message);
      setStatusText('Failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  async function handleGenerateScope() {
    setLoading(true);
    setProgress(10);

    try {
      if (!papers || papers.length === 0) {
        throw new Error('No papers found to analyze. Please run a search first.');
      }
      const ideasList = formData.researchIdea.split(',').map(i => i.trim()).filter(Boolean);
      const ideasWithTitle = [formData.title, ...ideasList].filter(Boolean);

      // Reuse already-fetched gaps, or fetch now
      let gaps_resources = gapsData?.gaps_resources;
      let scope_objectives = gapsData?.scope_objectives;

      if (!gaps_resources) {
        addLog('agent', 'Analyzing literature gaps and resources...');
        setStatusText('Analyzing literature gaps and resources...');
        const analyzeRes = await fetch('/api/methodology/analyze-literature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ papers: papers.slice(0, 3), research_ideas: ideasWithTitle })
        });
        const analyzeData = await analyzeRes.json();
        if (analyzeData.error) throw new Error(analyzeData.error);
        gaps_resources = analyzeData.gaps_resources;
        scope_objectives = analyzeData.scope_objectives;
        setGapsData(analyzeData);
      } else {
        addLog('system', 'Reusing pre-fetched gap analysis.');
        scope_objectives = gapsData.scope_objectives;
      }

      setProgress(100);
      setStatusText('Scope & Objectives Ready');
      setScopeResult(scope_objectives);
      addLog('agent', 'Scope, Objectives & Hypothesis generated. Click Research Methodology to build your 33-point plan.');

    } catch (err) {
      addLog('system', 'Scope generation failed: ' + err.message);
      setStatusText('Failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  async function handleRunMethodology() {
    setIsGenerating(true);
    setProgress(0);
    setCurrentAgent(1);
    
    // Smooth scroll to results
    setTimeout(() => {
      const el = document.getElementById('methodology-results');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    try {
      const scope_objectives = scopeResult;
      const gaps_resources = gapsData?.gaps_resources;
      if (!gaps_resources) throw new Error('Gap analysis data not found. Please regenerate scope.');

      setStatusText('Loading ...');
      setProgress(5);
      const templateRes = await fetch('/api/methodology/get-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discipline: formData.discipline, domain: formData.domain, title: formData.title })
      });
      const templateData = await templateRes.json();
      if (templateData.error) throw new Error(templateData.error);
      const template = templateData.results;

      const ideasList = formData.researchIdea.split(',').map(i => i.trim()).filter(Boolean);
      const ideasWithTitle = [formData.title, ...ideasList].filter(Boolean);

      let previous_suggestions = [];
      const agents = ['Design Mapper', 'Sampling Planner', 'Analysis Designer', 'Context Finalizer'];

      for (let i = 1; i <= 4; i++) {
        setCurrentAgent(i);
        setProgress(5 + (i - 1) * 22);
        setStatusText(`Running Agent ${i}: ${agents[i-1]}...`);
        addLog('system', `Executing ${agents[i-1]} Agent...`);

        const agentRes = await fetch('/api/methodology/run-agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agent_num: i,
            scope: scope_objectives?.scope_overview || scope_objectives?.scope || "",
            objectives: scope_objectives?.objective || scope_objectives?.objectives || [],
            hypotheses: scope_objectives?.hypothesis || scope_objectives?.hypotheses || [],
            research_ideas: ideasWithTitle,
            gaps_resources: gaps_resources, // backend will flatten this
            template: template,
            previous_suggestions: i > 1 ? previous_suggestions : null
          })
        });
        const agentData = await agentRes.json();
        if (agentData.error) throw new Error(`Agent ${i} Error: ${agentData.error}`);

        const agentResults = agentData.results || agentData;
        let newSections = [];
        
        // Helper to sanitize content - CRITICAL to prevent React crashes
        const sanitize = (val) => {
          if (val === null || val === undefined) return "";
          if (typeof val === 'string' || Array.isArray(val)) return val;
          if (typeof val === 'object') {
            // If it's a single key object, take its value, else JSON stringify
            const entries = Object.entries(val);
            if (entries.length === 1) return sanitize(entries[0][1]);
            return JSON.stringify(val, null, 2);
          }
          return String(val);
        };

        if (Array.isArray(agentResults)) {
          newSections = agentResults.map(s => ({
            title: s.title || s.section_key || "Methodology Section",
            description: sanitize(s.description || s.content || s.text || s),
            section_key: s.section_key || ""
          }));
        } else if (agentResults && typeof agentResults === 'object') {
          Object.entries(agentResults).forEach(([key, val]) => {
            if (val && typeof val === 'object') {
              newSections.push({ 
                section_key: key, 
                title: val.title || key, 
                description: sanitize(val.description || val.content || val.text || val) 
              });
            } else {
              newSections.push({ 
                section_key: key, 
                title: key, 
                description: sanitize(val) 
              });
            }
          });
        }
        
        if (newSections.length > 0) {
          const updatedResults = [...(previous_suggestions || []), ...newSections];
          previous_suggestions = updatedResults;
          setResult(updatedResults);
          
          setExpandedSections(prev => {
            const next = new Set(prev);
            updatedResults.forEach((_, idx) => next.add(idx));
            return next;
          });
        } else {
          addLog('agent', `Warning: Agent ${i} (${agents[i-1]}) returned no methodology sections. Continuing...`);
          console.warn(`[Agent ${i}] No sections found in response:`, agentData);
        }

        setProgress(5 + i * 22);
      }

      setCurrentAgent(5); // done
      setProgress(100);
      setStatusText('Complete!');
      addLog('agent', 'I have generated your comprehensive 33-point Research Methodology.');

    } catch (err) {
      addLog('system', 'Methodology generation failed: ' + err.message);
      setStatusText('Failed: ' + err.message);
      setCurrentAgent(0);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ width: '100%', maxWidth: '1200px', margin: '0 auto', paddingBottom: '100px' }}>
      <header className="hero" style={{ marginBottom: '2rem', textAlign: 'center' }}>
        <h1 className="hero-title" style={{ fontSize: '2.8rem', marginBottom: '0.5rem', color: 'white' }}>Research Methodology</h1>
        <p className="hero-subtitle" style={{ color: '#94a3b8' }}>Automate your rigorous, 33-point research plan in seconds.</p>
      </header>

      <div className="form-section" style={{ display: (!papers && !scopeResult && !result) ? 'block' : 'none' }}>
        {/* Toggle Simple/Deep Search */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '2rem' }}>
          <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '100px', padding: '0.25rem', display: 'flex' }}>
            <button
              onClick={() => setSearchMode('simple')}
              style={{
                background: searchMode === 'simple' ? '#ef4444' : 'transparent',
                color: searchMode === 'simple' ? 'white' : 'var(--text-muted)',
                padding: '0.5rem 1.5rem',
                borderRadius: '100px',
                fontWeight: 600,
                fontSize: '0.9rem',
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
            >
              Simple Search
            </button>
            <button
              onClick={() => setSearchMode('deep')}
              style={{
                background: searchMode === 'deep' ? '#ef4444' : 'transparent',
                color: searchMode === 'deep' ? 'white' : 'var(--text-muted)',
                padding: '0.5rem 1.5rem',
                borderRadius: '100px',
                fontWeight: 600,
                fontSize: '0.9rem',
                border: 'none',
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
            >
              Deep Search
            </button>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card" 
          style={{ padding: '3rem', borderRadius: '24px' }}
        >
          <div className="space-y-6">
            
            <div className="field-wrapper">
              <label><Type size={14} color="var(--primary)" /> Title</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="title"
                  className="premium-input"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g Enter the title for your research idea"
                  style={{ paddingLeft: '3rem' }}
                />
                <BookOpen size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)' }} />
              </div>
            </div>

            <div className="field-wrapper">
              <label><BookOpen size={14} color="var(--accent)" /> Subject</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="subject"
                  className="premium-input"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="e.g. Computer Science"
                  style={{ paddingLeft: '3rem' }}
                />
                <BookOpen size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)' }} />
              </div>
            </div>

            <div className="field-wrapper">
              <label><Brain size={14} color="var(--primary)" /> Discipline</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="discipline"
                  className="premium-input"
                  value={formData.discipline}
                  onChange={handleChange}
                  placeholder="e.g. Machine Learning"
                  style={{ paddingLeft: '3rem' }}
                />
                <Brain size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)' }} />
              </div>
            </div>

            <div className="field-wrapper">
              <label><Layers size={14} color="var(--accent)" /> Domain</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="domain"
                  className="premium-input"
                  value={formData.domain}
                  onChange={handleChange}
                  placeholder="e.g. Healthcare"
                  style={{ paddingLeft: '3rem' }}
                />
                <BookOpen size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)' }} />
              </div>
            </div>

            <div className="field-wrapper">
              <label><Search size={14} color="#fbbf24" /> Your Research Idea (comma-separated)</label>
              <textarea
                name="researchIdea"
                className="premium-input"
                value={formData.researchIdea}
                onChange={handleChange}
                placeholder="Idea1, Idea2, Idea3"
                rows={3}
              />
            </div>

            {searchMode === 'deep' && (
              <div className="field-wrapper">
                <label><Key size={14} color="var(--primary)" /> Keywords</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    name="keywords"
                    className="premium-input"
                    value={formData.keywords}
                    onChange={handleChange}
                    placeholder="neural, network, ai"
                    style={{ paddingLeft: '3rem' }}
                  />
                  <Key size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)' }} />
                </div>
              </div>
            )}

            <div style={{ marginTop: '2rem', textAlign: 'center' }}>
              <button
                className="btn-primary"
                onClick={handleSearch}
                disabled={loading || !formData.title || !formData.domain}
                style={{ width: '100%', maxWidth: '300px', height: '56px', fontSize: '1.1rem', borderRadius: '16px', background: 'var(--primary)' }}
              >
                {loading ? <RefreshCw className="animate-spin" /> : <>{searchMode === 'deep' ? 'Deep Search' : 'Simple Search'}</>}
              </button>
            </div>
            
            {loading && !papers && (
              <div style={{ marginTop: '2rem', background: 'rgba(255,255,255,0.05)', padding: '1.5rem', borderRadius: '16px', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  <span>{statusText}</span>
                  <span>{progress}%</span>
                </div>
                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '100px', overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: 'var(--primary)', transition: 'width 0.5s ease-out' }} />
                </div>
              </div>
            )}
            
          </div>
        </motion.div>
      </div>

      {/* Papers List & Generate Scope button */}
      {papers && !scopeResult && !result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="papers-list" style={{ marginTop: '1rem', paddingBottom: '3rem' }}>
          
          <div style={{ marginBottom: '1rem' }}>
            <button onClick={() => setPapers(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
          </div>

          <div style={{ textAlign: 'center', marginBottom: '3rem', padding: '0 2rem' }}>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'white', lineHeight: '1.4' }}>
              Top {papers.length} Literature Reviews based on your Keywords and Research Idea by reading 1 million+ Papers on Web and found Similarity.
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '900px', margin: '0 auto' }}>
            {papers.map((p, idx) => {
              const isExpanded = expandedPaper === idx;

              return (
                <div key={idx} className="glass-card" style={{ background: 'white', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
                  {/* Header row */}
                  <div style={{ padding: '1.5rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>{p.title || p.PaperTitle}</h3>
                      <a href={p.url || p.link || '#'} target="_blank" rel="noreferrer" style={{ color: '#3b82f6', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 600 }}>
                        View Full Paper <ExternalLink size={14} />
                      </a>
                    </div>
                    <button
                      onClick={() => setExpandedPaper(isExpanded ? null : idx)}
                      style={{ background: '#e11d48', width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexShrink: 0, cursor: 'pointer', border: 'none', transition: 'all 0.2s' }}
                    >
                      {isExpanded ? <ChevronRight size={20} style={{ transform: 'rotate(-90deg)' }} /> : <ChevronDown size={20} />}
                    </button>
                  </div>

                  {/* Expanded content */}
                  {isExpanded && (() => {
                    // Find this paper's entry in paperGaps by index or title match
                    const entry = Array.isArray(paperGaps)
                      ? (paperGaps[idx] ?? paperGaps.find(g =>
                          (g.title || '').toLowerCase().includes((p.title || '').slice(0, 20).toLowerCase())
                        ))
                      : null;

                    // research_gaps_and_resources is the array of {gaps, resources} from the API
                    const gapItems = entry?.research_gaps_and_resources || [];

                    return (
                      <div style={{ borderTop: '1px solid #f1f5f9', padding: '1.5rem 2rem', background: '#fafafa', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                        {/* Loading state */}
                        {!paperGaps && loading && (
                          <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                            <RefreshCw size={14} className="animate-spin" /> Fetching gap analysis...
                          </p>
                        )}

                        {/* No gaps yet (gaps API not called yet) */}
                        {!paperGaps && !loading && (
                          <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0, textAlign: 'center' }}>
                            Gap analysis runs alongside the search. Please wait for it to complete.
                          </p>
                        )}

                        {/* paperGaps loaded but no entry for this paper */}
                        {paperGaps && gapItems.length === 0 && (
                          <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0, textAlign: 'center' }}>
                            No gap data available for this paper.
                          </p>
                        )}

                        {/* Render gap + resource cards */}
                        {gapItems.map((g, gi) => {
                          const gapText = typeof g === 'object' ? (g.gaps || g.gap || g.text || '') : String(g);
                          const resourceText = typeof g === 'object' ? (g.resources || g.resource || g.suggested_resource || '') : '';
                          return (
                            <div key={gi} style={{ background: 'white', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              {gapText && (
                                <p style={{ margin: 0, fontSize: '0.9rem', color: '#1e293b', lineHeight: '1.6' }}>
                                  <span style={{ marginRight: '6px' }}>🔍</span>
                                  <strong>Gap {gi + 1}:</strong> {gapText}
                                </p>
                              )}
                              {resourceText && (
                                <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: '1.6' }}>
                                  <span style={{ marginRight: '6px' }}>🔧</span>
                                  <strong>Suggested Resource:</strong> {resourceText}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>


          <div style={{ marginTop: '3rem', textAlign: 'center' }}>
            <button
              className="btn-primary"
              onClick={handleGenerateScope}
              disabled={loading}
              style={{ background: '#e11d48', color: 'white', padding: '14px 32px', borderRadius: '12px', fontSize: '1.1rem', fontWeight: 700, border: 'none', cursor: 'pointer', boxShadow: '0 8px 25px rgba(225, 29, 72, 0.4)' }}
            >
              Generate Scope Objectives
            </button>
          </div>

          {loading && (
              <div style={{ marginTop: '2rem', background: 'rgba(255,255,255,0.05)', padding: '1.5rem', borderRadius: '16px', textAlign: 'center', maxWidth: '600px', margin: '2rem auto 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  <span>{statusText}</span>
                  <span>{progress}%</span>
                </div>
                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '100px', overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: 'var(--primary)', transition: 'width 0.5s ease-out' }} />
                </div>
              </div>
          )}

        </motion.div>
      )}

      {/* ── Scope / Objectives / Hypothesis Summary ── */}
      {scopeResult && !result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ paddingBottom: '4rem' }}>
          
          <div style={{ marginBottom: '1.5rem' }}>
            <button onClick={() => setScopeResult(null)} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
          </div>

          <div style={{ maxWidth: '800px', margin: '0 auto', background: 'white', borderRadius: '24px', padding: '3rem', boxShadow: '0 8px 40px rgba(0,0,0,0.1)' }}>
            
            {/* Scope */}
            {(scopeResult.scope_overview || scopeResult.scope) && (
              <div style={{ marginBottom: '2.5rem' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.4rem' }}>🎯</span> Scope
                </h2>
                <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: '1.8', marginBottom: '1rem' }}>
                  {scopeResult.scope_overview || scopeResult.scope}
                </p>
                {/* Scope bullet points if present */}
                {Array.isArray(scopeResult.scope_points || scopeResult.scope_list) && (
                  <ul style={{ paddingLeft: '1.5rem', color: '#475569', fontSize: '0.9rem', lineHeight: '2', margin: 0 }}>
                    {(scopeResult.scope_points || scopeResult.scope_list).map((s, i) => <li key={i}>{typeof s === 'object' ? (s.text || s.point || JSON.stringify(s)) : s}</li>)}
                  </ul>
                )}
              </div>
            )}

            {/* Objectives */}
            {(scopeResult.objective || scopeResult.objectives) && (
              <div style={{ marginBottom: '2.5rem' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#6366f1', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.4rem' }}>🎓</span> Objective
                </h2>
                {(scopeResult.objective_overview || scopeResult.objectives_overview) && (
                  <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: '1.8', marginBottom: '1rem' }}>
                    {scopeResult.objective_overview || scopeResult.objectives_overview}
                  </p>
                )}
                <ul style={{ paddingLeft: '1.5rem', color: '#475569', fontSize: '0.9rem', lineHeight: '2.2', margin: 0 }}>
                  {(Array.isArray(scopeResult.objective) ? scopeResult.objective : Array.isArray(scopeResult.objectives) ? scopeResult.objectives : []).map((o, i) => (
                    <li key={i} style={{ color: '#6366f1' }}>
                      <span style={{ color: '#475569' }}>{typeof o === 'object' ? (o.text || o.objective || JSON.stringify(o)) : o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Hypothesis */}
            {(scopeResult.hypothesis || scopeResult.hypotheses) && (
              <div style={{ marginBottom: '2rem' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#ec4899', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.4rem' }}>🔬</span> Hypothesis
                </h2>
                <ul style={{ paddingLeft: '1.5rem', color: '#475569', fontSize: '0.9rem', lineHeight: '2.2', margin: 0, listStyle: 'none', padding: 0 }}>
                  {(Array.isArray(scopeResult.hypothesis) ? scopeResult.hypothesis : Array.isArray(scopeResult.hypotheses) ? scopeResult.hypotheses : []).map((h, i) => {
                    const text = typeof h === 'object' ? (h.text || h.hypothesis || JSON.stringify(h)) : h;
                    const isNull = text.toLowerCase().includes('null') || text.toLowerCase().includes('h0:') || text.toLowerCase().includes('null hypothesis');
                    return (
                      <li key={i} style={{ marginBottom: '0.75rem', paddingLeft: '0', display: 'flex', gap: '8px' }}>
                        <span style={{ fontWeight: 700, color: isNull ? '#64748b' : '#ec4899', minWidth: '28px' }}>{isNull ? 'H0:' : `H${i + 1}:`}</span>
                        <span style={{ color: '#475569', lineHeight: '1.7' }}>{text.replace(/^H\d+:|^H0:/i, '').trim()}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Research Methodology Button */}
          <div style={{ marginTop: '3rem', textAlign: 'center' }}>
            <button
              className="btn-primary"
              onClick={handleRunMethodology}
              disabled={loading}
              style={{ background: '#e11d48', color: 'white', padding: '16px 40px', borderRadius: '14px', fontSize: '1.1rem', fontWeight: 700, border: 'none', cursor: 'pointer', boxShadow: '0 8px 30px rgba(225, 29, 72, 0.4)', display: 'inline-flex', alignItems: 'center', gap: '10px' }}
            >
              {loading ? <RefreshCw size={18} className="animate-spin" /> : <Brain size={18} />}
              {loading ? statusText || 'Generating...' : 'Research Methodology'}
            </button>
          </div>

          {loading && (
            <div style={{ marginTop: '2rem', background: 'rgba(255,255,255,0.05)', padding: '1.5rem', borderRadius: '16px', textAlign: 'center', maxWidth: '600px', margin: '2rem auto 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <span>{statusText}</span>
                <span>{progress}%</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '100px', overflow: 'hidden' }}>
                <div style={{ width: `${progress}%`, height: '100%', background: '#e11d48', transition: 'width 0.5s ease-out' }} />
              </div>
            </div>
          )}

        </motion.div>
      )}

      {/* ── Results: Agent Progress + Accordion ── */}
      {(result?.length > 0 || isGenerating) && (
        <motion.div
          id="methodology-results"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ width: '100%', paddingBottom: '6rem' }}
        >
          {/* Refined Progress Bar (Matching Image) */}
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', fontSize: '14px', fontWeight: 600, color: '#64748b' }}>
              <span style={{ fontSize: '15px' }}>Progress</span>
              <span style={{ color: '#1e293b' }}>{progress}%</span>
            </div>
            <div style={{ width: '100%', height: '10px', background: '#f1f5f9', borderRadius: '5px', overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: '#6366f1', borderRadius: '5px', transition: 'width 0.5s ease' }} />
            </div>

            {/* Agent Status Indicators */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2.5rem', padding: '0 1rem' }}>
              {['Design Mapper', 'Sampling Planner', 'Analysis Designer', 'Context Finalizer'].map((agentName, idx) => {
                const stepNum = idx + 1;
                const isComplete = (currentAgent > stepNum) || currentAgent === 5;
                const isActive = currentAgent === stepNum;
                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <div style={{ 
                      width: '32px', height: '32px', borderRadius: '50%', 
                      border: isComplete ? '2px solid #22c55e' : (isActive ? '2px solid #6366f1' : '2px solid #e2e8f0'),
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: isComplete ? '#f0fdf4' : 'white',
                      color: isComplete ? '#22c55e' : (isActive ? '#6366f1' : '#94a3b8'),
                      transition: 'all 0.3s ease'
                    }}>
                      {isComplete ? <Check size={18} strokeWidth={3} /> : (isActive ? <RefreshCw size={16} className="animate-spin" /> : <div style={{ width: '8px', height: '8px', background: '#e2e8f0', borderRadius: '50%' }} />)}
                    </div>
                    <span style={{ 
                      fontSize: '12.5px', fontWeight: 700, 
                      color: isComplete ? '#22c55e' : (isActive ? '#6366f1' : '#94a3b8'),
                      textAlign: 'center'
                    }}>
                      {agentName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Accordion Sections */}
          {result && result.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {result.map((section, idx) => {
                const isOpen = expandedSections.has(idx);
                const title = section.title || section.section_key || `Section ${idx + 1}`;
                const subtitle = section.section_key || section.sub_title || '';
                // Capitalize words helper
                const toTitle = s => String(s).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                const titleDisplay = toTitle(String(title));
                const subtitleDisplay = subtitle && subtitle !== title ? toTitle(String(subtitle)) : '';

                return (
                  <div
                    key={idx}
                    style={{ background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}
                  >
                    {/* Header */}
                    <button
                      onClick={() => setExpandedSections(prev => {
                        const next = new Set(prev);
                        if (next.has(idx)) next.delete(idx);
                        else next.add(idx);
                        return next;
                      })}
                      style={{ width: '100%', background: 'none', border: 'none', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer', textAlign: 'left' }}
                    >
                      <div style={{ background: '#eef2ff', color: '#6366f1', padding: '10px', borderRadius: '10px', display: 'flex' }}>
                        <FileText size={20} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1e293b' }}>
                          {titleDisplay}
                        </div>
                        {subtitleDisplay && (
                          <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '2px', fontWeight: 500 }}>{subtitleDisplay}</div>
                        )}
                      </div>
                      <div style={{ color: '#94a3b8', flexShrink: 0 }}>
                        {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                      </div>
                    </button>

                    {/* Body */}
                    {isOpen && (
                      <div style={{ padding: '0 1.5rem 1.5rem 3.2rem', borderTop: '1px solid #f1f5f9' }}>
                        {Array.isArray(section.description) ? (
                          // Flowchart or list
                          section.description.map((step, si) => (
                            <div key={si} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: si === 0 ? '1rem' : 0, width: '100%' }}>
                              <div style={{ background: '#6366f1', color: 'white', borderRadius: '12px', padding: '12px 24px', fontSize: '0.9rem', fontWeight: 600, width: 'fit-content', maxWidth: '650px', textAlign: 'center', boxShadow: '0 4px 12px rgba(99,102,241,0.2)' }}>
                                {typeof step === 'object' ? (step.step || step.text || JSON.stringify(step)) : step}
                              </div>
                              {si < section.description.length - 1 && (
                                <div style={{ color: '#6366f1', fontSize: '1.5rem', lineHeight: '1.2', margin: '4px 0' }}>↓</div>
                              )}
                            </div>
                          ))
                        ) : (
                          <p style={{ margin: '1rem 0 0', fontSize: '0.9rem', color: '#3b82f6', lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>
                            {section.description}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            isGenerating && (
              <div style={{ padding: '4rem 2rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: '24px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                <RefreshCw size={40} className="animate-spin" style={{ color: '#6366f1', marginBottom: '1.5rem', opacity: 0.5 }} />
                <h3 style={{ color: 'white', fontSize: '1.2rem', fontWeight: 600, marginBottom: '0.5rem' }}>Architecting Methodology...</h3>
                <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>{statusText || "Agent is synthesizing your 33-point research plan."}</p>
              </div>
            )
          )}
        </motion.div>
      )}
    </div>
  );
};

export default ResearchMethodology;
