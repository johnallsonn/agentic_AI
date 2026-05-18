import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Book, GraduationCap, Link2, Download, Copy, Check, 
  ChevronDown, Sparkles, AlertCircle, FileText, Globe, Dna, 
  Microscope, Sun, Zap, FlaskConical, RefreshCw, Send, BookOpen,
  ArrowRight, Edit3, Save, FileJson, List
} from 'lucide-react';

const CitationGenerator = ({ addLog, setLoading, loading, paperResults }) => {
  const [inputType, setInputType] = useState('link'); // 'link', 'upload', 'article', 'json'
  const [pdfFile, setPdfFile] = useState(null);
  const [paperUrl, setPaperUrl] = useState('');
  const [citationStyle, setCitationStyle] = useState('IEEE');
  const [selectedPublisher, setSelectedPublisher] = useState('');
  const [resultsByMode, setResultsByMode] = useState({ link: null, upload: null, article: null });
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState('input'); // 'input', 'validation', 'result'
  const [validationData, setValidationData] = useState(null);
  const [selectedPaperIndex, setSelectedPaperIndex] = useState(null);
  
  const fileInputRef = React.useRef(null);
  const latestStateRef = React.useRef({ validationData, citationStyle, inputType, paperUrl, selectedPublisher, resultsByMode });

  // Keep the ref in sync with the state
  React.useEffect(() => {
    latestStateRef.current = { validationData, citationStyle, inputType, paperUrl, selectedPublisher, resultsByMode };
  }, [validationData, citationStyle, inputType, paperUrl, selectedPublisher, resultsByMode]);

  React.useEffect(() => {
    const handleSetUrl = (e) => {
      setPaperUrl(e.detail);
      addLog('agent', `I've set the citation URL to: ${e.detail}`);
    };
    const handleSetStyle = (e) => {
      setCitationStyle(e.detail);
      addLog('agent', `I've updated the citation style to: ${e.detail}`);
    };
    const handleSetPublisher = (e) => {
      const pubId = e.detail.toLowerCase();
      const validPubs = ['arxiv', 'pubmed', 'springer', 'core', 'ieee', 'science direct', 'wiley', 'general try', 'general'];
      if (validPubs.includes(pubId)) {
        setSelectedPublisher(pubId === 'general' ? 'general try' : pubId);
        addLog('agent', `I've selected ${e.detail} as the publisher.`);
      } else {
        addLog('system', `Unknown publisher: ${e.detail}`);
      }
    };
    const handleSelectPaper = (e) => {
      setInputType('json');
      setSelectedPaperIndex(e.detail.index);
      addLog('agent', `I've selected the paper for you.`);
    };
    const handleSetInputType = (e) => {
      setInputType(e.detail);
      addLog('agent', `I've switched to ${e.detail} mode.`);
    };
    const handleGenerateCommand = () => {
      handleExtractMetadata();
    };
    const handleFinalize = () => {
      // Use the ref to get the absolute latest state at the moment of the command
      const { validationData: latestData, citationStyle: latestStyle } = latestStateRef.current;
      handleFinalizeCitation(latestData, latestStyle);
    };

    window.addEventListener('set_citation_url', handleSetUrl);
    window.addEventListener('set_citation_style', handleSetStyle);
    window.addEventListener('set_citation_publisher', handleSetPublisher);
    window.addEventListener('set_citation_input_type', handleSetInputType);
    window.addEventListener('generate_citation', handleGenerateCommand);
    window.addEventListener('finalize_citation', handleFinalize);

    return () => {
      window.removeEventListener('set_citation_url', handleSetUrl);
      window.removeEventListener('set_citation_style', handleSetStyle);
      window.removeEventListener('set_citation_publisher', handleSetPublisher);
      window.removeEventListener('set_citation_input_type', handleSetInputType);
      window.removeEventListener('generate_citation', handleGenerateCommand);
      window.removeEventListener('finalize_citation', handleFinalize);
    };
  }, [paperUrl, selectedPublisher, citationStyle]);

  const publishers = [
    { id: 'arxiv', name: 'arXiv', icon: <FileText size={18} /> },
    { id: 'pubmed', name: 'PubMed', icon: <Dna size={18} /> },
    { id: 'springer', name: 'Springer', icon: <Microscope size={18} /> },
    { id: 'core', name: 'Core', icon: <Sun size={18} /> },
    { id: 'ieee', name: 'IEEE', icon: <Zap size={18} /> },
    { id: 'science direct', name: 'Science Direct', icon: <FlaskConical size={18} /> },
    { id: 'wiley', name: 'Wiley', icon: <Book size={18} /> },
    { id: 'general try', name: 'General', icon: <Globe size={18} /> },
  ];

  const handleExtractMetadata = async () => {
    setLoading(true);
    try {
      if (inputType === 'link') {
        if (!paperUrl || !selectedPublisher) {
          addLog('system', 'Please provide a URL and select a publisher.');
          setLoading(false);
          return;
        }
        const response = await fetch('/api/generate-citation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paper_url: paperUrl, publication: selectedPublisher })
        });
        const data = await response.json();
        if (data.error) throw new Error(data.error);
        
        setValidationData(data.results || data);
        setStep('validation');
        addLog('agent', 'I have extracted the metadata. Please verify the details on the screen.');

      } else if (inputType === 'article') {
        if (!paperUrl) {
          addLog('system', 'Please provide an article URL.');
          setLoading(false);
          return;
        }
        addLog('system', 'Extracting article details...');
        const response = await fetch('/api/citation/article-details', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ article_url: paperUrl, citation_format: citationStyle })
        });
        const data = await response.json();
        if (data.error) throw new Error(data.error);
        
        const extracted = data.results || data;
        if (extracted.articles_authors) extracted.authors = extracted.articles_authors;
        
        setValidationData(extracted);
        setStep('validation');
        addLog('agent', 'I have extracted the web article details. Please verify the metadata.');

      } else if (inputType === 'upload') {
        if (!pdfFile) {
          addLog('system', 'Please select a PDF file to upload.');
          setLoading(false);
          return;
        }
        addLog('system', 'Uploading PDF...');
        await fetch('/api/citation/create-user-folder', { method: 'POST' });

        const formData = new FormData();
        formData.append('file', pdfFile);
        const uploadRes = await fetch('/api/citation/upload-file', { method: 'POST', body: formData });
        const uploadData = await uploadRes.json();
        if (uploadData.error || !uploadData.s3_url) throw new Error(uploadData.error || 'Upload failed');
        
        addLog('system', 'Extracting citation details from PDF...');
        const extractRes = await fetch('/api/citation/extract-citation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pdf: uploadData.s3_url })
        });
        const extractData = await extractRes.json();
        if (extractData.error) throw new Error(extractData.error);
        
        const finalJson = extractData.results || extractData;
        if (!finalJson.authors && finalJson.uploaded_pdf_authors) {
           finalJson.authors = finalJson.uploaded_pdf_authors;
        }
        setValidationData(finalJson);
        setStep('validation');
        addLog('agent', 'Extraction complete. Please review the paper metadata.');
      }
    } catch (e) {
      addLog('system', 'Extraction failed: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFinalizeCitation = async (overrideData = null, overrideStyle = null) => {
    setLoading(true);
    try {
      const dataToUse = overrideData || validationData;
      const styleToUse = overrideStyle || citationStyle;

      if (!dataToUse) {
        addLog('system', 'Metadata is not ready yet. Please wait for the extraction to finish.');
        setLoading(false);
        return;
      }

      addLog('system', 'Generating professional citation...');
      const response = await fetch('/api/citation/format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          citation_format: styleToUse, 
          final_json: dataToUse
        })
      });
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      
      setResultsByMode(prev => ({ 
        ...prev, 
        [inputType]: {
          results: {
            ...validationData,
            formatted_citation: data.results
          }
        }
      }));
      setStep('result');
      addLog('agent', `Citation generated successfully in ${citationStyle} format.`);
    } catch (e) {
      addLog('system', 'Generation failed: ' + e.message);
    } finally {
      setLoading(false);
    }
  };


  const handleCopy = () => {
    const currentResult = resultsByMode[inputType];
    if (!currentResult?.results) return;
    const citation = currentResult.results.formatted_citation;
    navigator.clipboard.writeText(citation);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUpdateValidation = (field, value) => {
    setValidationData(prev => ({ ...prev, [field]: value }));
  };

  const handleUpdateAuthors = (index, value) => {
    const newAuthors = [...validationData.authors];
    newAuthors[index] = value;
    setValidationData(prev => ({ ...prev, authors: newAuthors }));
  };

  return (
    <div className="main-content" style={{ padding: '2rem 4rem' }}>
      <header className="hero" style={{ marginBottom: '4rem', textAlign: 'center' }}>
        <h1 className="hero-title" style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>Citation Generator</h1>
        <p className="hero-subtitle">Convert research discovery into perfectly formatted academic references in seconds.</p>
      </header>

      <AnimatePresence mode="wait">
        {step === 'input' && (
          <motion.div 
            key="input-step"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
          >
            <div className="form-section">
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginBottom: '2rem', flexWrap: 'wrap' }}>
                <button onClick={() => setInputType('link')} className={`btn-${inputType === 'link' ? 'primary' : 'outline'}`} style={{ borderRadius: '100px', padding: '0.6rem 1.5rem', fontSize: '0.9rem' }}>
                  <Link2 size={14} /> PDF URL
                </button>
                <button onClick={() => setInputType('upload')} className={`btn-${inputType === 'upload' ? 'primary' : 'outline'}`} style={{ borderRadius: '100px', padding: '0.6rem 1.5rem', fontSize: '0.9rem' }}>
                  <Download size={14} /> PDF Upload
                </button>
                <button onClick={() => setInputType('article')} className={`btn-${inputType === 'article' ? 'primary' : 'outline'}`} style={{ borderRadius: '100px', padding: '0.6rem 1.5rem', fontSize: '0.9rem' }}>
                  <Globe size={14} /> Web Article
                </button>
              </div>

              <motion.div className="glass-card" style={{ padding: '3rem', borderRadius: '24px' }}>
                <div className="space-y-10">
                  {inputType === 'upload' ? (
                    <div className="field-wrapper">
                      <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                        <Download size={14} color="var(--primary)" /> Upload PDF Document
                      </label>
                      <div style={{ position: 'relative', background: 'rgba(255,255,255,0.05)', border: '1px dashed var(--border-glass)', padding: '2rem', textAlign: 'center', borderRadius: '12px', cursor: 'pointer' }} onClick={() => fileInputRef.current?.click()}>
                        <input type="file" accept=".pdf" ref={fileInputRef} onChange={(e) => setPdfFile(e.target.files[0])} style={{ display: 'none' }} />
                        <Download size={32} style={{ color: 'var(--primary)', margin: '0 auto 1rem auto' }} />
                        <p style={{ color: 'white', fontWeight: 600 }}>{pdfFile ? pdfFile.name : "Click to select a PDF file"}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="field-wrapper">
                      <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                        <Globe size={14} color="var(--primary)" /> {inputType === 'link' ? 'Research Paper URL' : 'Web Article URL'}
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input type="text" className="premium-input" value={paperUrl} onChange={(e) => setPaperUrl(e.target.value)} placeholder="https://example.com/source-link" style={{ background: 'rgba(255,255,255,0.05)', color: 'white', border: '1px solid var(--border-glass)', paddingLeft: '3rem' }} />
                        <Link2 size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.2)' }} />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="field-wrapper">
                      <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                        <Book size={14} color="var(--accent)" /> Citation Style
                      </label>
                      <div style={{ position: 'relative' }}>
                        <select className="premium-input" value={citationStyle} onChange={(e) => setCitationStyle(e.target.value)} style={{ background: '#1a1b1e', color: 'white', border: '1px solid var(--border-glass)', paddingLeft: '3rem', appearance: 'none' }}>
                          <option value="APA">APA Style</option>
                          <option value="IEEE">IEEE Style</option>
                          <option value="MLA">MLA Style</option>
                          <option value="Chicago">Chicago/Turabian</option>
                          <option value="Harvard">Harvard</option>
                          <option value="AMA">AMA</option>
                          <option value="Vancouver">Vancouver</option>
                        </select>
                        <ChevronDown size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)', pointerEvents: 'none' }} />
                      </div>
                    </div>

                    {inputType === 'link' && (
                      <div className="field-wrapper" style={{ gridColumn: 'span 2' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', display: 'block' }}>
                          <Sparkles size={14} color="#fbbf24" /> Select Publisher Source
                        </label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' }}>
                          {publishers.map((pub) => (
                            <button
                              key={pub.id}
                              onClick={() => setSelectedPublisher(pub.id)}
                              style={{
                                padding: '0.8rem',
                                borderRadius: '12px',
                                border: '1px solid',
                                borderColor: selectedPublisher === pub.id ? 'var(--primary)' : 'var(--border-glass)',
                                background: selectedPublisher === pub.id ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.03)',
                                color: selectedPublisher === pub.id ? 'white' : 'var(--text-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                textAlign: 'left'
                              }}
                            >
                              <span style={{ color: selectedPublisher === pub.id ? 'var(--primary)' : 'inherit' }}>{pub.icon}</span>
                              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{pub.name}</span>
                              {selectedPublisher === pub.id && <Check size={14} style={{ marginLeft: 'auto' }} color="var(--primary)" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    className="btn-primary"
                    onClick={handleExtractMetadata}
                    disabled={loading || (inputType === 'link' ? (!paperUrl || !selectedPublisher) : inputType === 'article' ? !paperUrl : !pdfFile)}
                    style={{ width: '100%', height: '56px', fontSize: '1.1rem', borderRadius: '16px' }}
                  >
                    {loading ? <RefreshCw className="animate-spin" /> : <><Sparkles size={18} /> Extract Metadata & Validate</>}
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}

        {step === 'validation' && (
          <motion.div 
            key="validation-step"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card"
            style={{ padding: '3rem', borderRadius: '24px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2.5rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Edit3 size={20} color="var(--primary)" />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Metadata Validation</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Please review and edit the extracted details before final generation.</p>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <div className="field-wrapper">
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', marginBottom: '8px', display: 'block' }}>Title</label>
                <input 
                  type="text" 
                  className="premium-input" 
                  value={validationData.title || ''} 
                  onChange={(e) => handleUpdateValidation('title', e.target.value)}
                  style={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid var(--border-glass)' }}
                />
              </div>
              <div className="field-wrapper">
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', marginBottom: '8px', display: 'block' }}>Publication / Source</label>
                <input 
                  type="text" 
                  className="premium-input" 
                  value={validationData.source || ''} 
                  onChange={(e) => handleUpdateValidation('source', e.target.value)}
                  style={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid var(--border-glass)' }}
                />
              </div>
              <div className="field-wrapper">
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', marginBottom: '8px', display: 'block' }}>Publication Year</label>
                <input 
                  type="text" 
                  className="premium-input" 
                  value={validationData.year || ''} 
                  onChange={(e) => handleUpdateValidation('year', e.target.value)}
                  style={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid var(--border-glass)' }}
                />
              </div>
              <div className="field-wrapper">
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', marginBottom: '8px', display: 'block' }}>URL</label>
                <input 
                  type="text" 
                  className="premium-input" 
                  value={validationData.url || ''} 
                  onChange={(e) => handleUpdateValidation('url', e.target.value)}
                  style={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid var(--border-glass)' }}
                />
              </div>
            </div>

            <div className="field-wrapper" style={{ marginTop: '2rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', marginBottom: '8px', display: 'block' }}>Authors (One per line)</label>
              <textarea 
                className="premium-input" 
                rows={3}
                value={validationData.authors?.join('\n') || ''}
                onChange={(e) => handleUpdateValidation('authors', e.target.value.split('\n'))}
                style={{ background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid var(--border-glass)', padding: '1rem', resize: 'none' }}
              />
            </div>

            <div style={{ marginTop: '3rem', display: 'flex', gap: '1rem' }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => setStep('input')}>Back</button>
              <button className="btn-primary" style={{ flex: 2 }} onClick={() => handleFinalizeCitation()}>
                {loading ? <RefreshCw className="animate-spin" /> : <><Check size={18} /> Confirm & Generate Citation</>}
              </button>
            </div>
          </motion.div>
        )}

        {step === 'result' && resultsByMode[inputType] && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card"
            style={{ padding: '3rem', borderRadius: '24px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2.5rem' }}>
              <div>
                <div className="tag" style={{ background: 'var(--success)', color: 'white', border: 'none', marginBottom: '1rem' }}>
                  <Check size={12} /> Generated: {citationStyle}
                </div>
                <h2 style={{ fontSize: '2rem', fontWeight: 800 }}>Your Citation is Ready</h2>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                 <button className="btn-outline" onClick={() => setStep('input')}>New Citation</button>
                 <button className="btn-primary" onClick={handleCopy}>
                    {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy</>}
                 </button>
              </div>
            </div>

            <div style={{ padding: '2.5rem', background: 'rgba(99,102,241,0.05)', borderRadius: '20px', border: '1px solid var(--primary-glow)', marginBottom: '3rem' }}>
              <p style={{ fontStyle: 'italic', lineHeight: '1.8', fontSize: '1.3rem', color: 'white', fontFamily: 'serif' }}>
                {resultsByMode[inputType].results?.formatted_citation}
              </p>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CitationGenerator;
