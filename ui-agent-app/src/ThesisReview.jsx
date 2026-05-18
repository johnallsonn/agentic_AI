import React, { useState, useRef, useEffect } from 'react';
import { 
  FileUp, 
  ShieldCheck, 
  Zap, 
  Target, 
  Sparkles, 
  Download,
  Search,
  ChevronRight,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ThesisReview = ({ addLog, setLoadingState }) => {
  const [step, setStep] = useState(1); 
  const [file, setFile] = useState(null);
  const [subject, setSubject] = useState('General');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");
  const [targetSections, setTargetSections] = useState('Introduction');
  const fileInputRef = useRef(null);

  const styles = {
    container: {
      display: 'flex',
      flexDirection: 'column',
      gap: '2rem',
      animation: 'fadeIn 0.7s ease-out'
    },
    header: {
      position: 'relative',
      overflow: 'hidden',
      borderRadius: '24px',
      background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(168, 85, 247, 0.05))',
      padding: '2rem',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      backdropFilter: 'blur(12px)'
    },
    headerTitle: {
      fontSize: '2rem',
      fontWeight: 800,
      background: 'linear-gradient(to right, #fff, rgba(255, 255, 255, 0.6))',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      margin: '0 0 0.5rem 0'
    },
    uploadCard: {
      background: 'rgba(255, 255, 255, 0.03)',
      border: '2px dashed rgba(255, 255, 255, 0.1)',
      borderRadius: '24px',
      padding: '4rem 2rem',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      gap: '1.5rem',
      cursor: 'pointer',
      transition: 'all 0.3s ease'
    },
    configCard: {
      background: 'rgba(255, 255, 255, 0.03)',
      borderRadius: '24px',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      padding: '2rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem'
    },
    button: {
      background: '#6366f1',
      color: 'white',
      border: 'none',
      padding: '1rem 2rem',
      borderRadius: '16px',
      fontWeight: 700,
      fontSize: '1rem',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: '0.75rem',
      boxShadow: '0 10px 20px rgba(99, 102, 241, 0.2)',
      transition: 'all 0.2s ease'
    },
    input: {
      width: '100%',
      background: '#1e293b',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      borderRadius: '12px',
      padding: '0.75rem 1rem',
      color: 'white',
      outline: 'none',
      fontSize: '1rem',
      cursor: 'pointer'
    },
    progressBarContainer: {
      width: '100%',
      height: '12px',
      background: 'rgba(255, 255, 255, 0.1)',
      borderRadius: '100px',
      overflow: 'hidden',
      border: '1px solid rgba(255, 255, 255, 0.05)'
    },
    progressBar: {
      height: '100%',
      background: 'linear-gradient(90deg, #6366f1, #a855f7)',
      boxShadow: '0 0 20px rgba(99, 102, 241, 0.5)'
    },
    scoreCard: {
      padding: '2rem',
      borderRadius: '24px',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      background: 'rgba(255, 255, 255, 0.03)',
      flex: 1
    }
  };

  const handleFileUpload = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      addLog('system', `Loaded: ${selectedFile.name}`);
    }
  };

  const runFullEvaluation = async (overrideSubject, overrideTarget) => {
    if (!file) {
      addLog('agent', "Please upload your thesis document first before running the audit.");
      return;
    }
    const finalSubject = overrideSubject || subject;
    const finalTarget = overrideTarget || targetSections;

    setStep(2);
    setStatusLabel("Initializing Elite Audit...");
    setProgress(10);
    setLoadingState(true, "Processing Thesis...");

    const formData = new FormData();
    formData.append('file', file);
    formData.append('subject', finalSubject);
    formData.append('target_sections', finalTarget);

    try {
      const progressInterval = setInterval(() => {
        setProgress(prev => (prev < 90 ? prev + 2 : prev));
      }, 2000);

      const response = await fetch('/api/thesis/full-evaluation', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);
      const data = await response.json();

      if (data.error) {
        addLog('system', `Error: ${data.error}`);
        setStep(1);
      } else {
        setAnalysisResult(data);
        setProgress(100);
        setStep(4);
        addLog('agent', `Elite audit complete for ${targetSections}. I've analyzed your dissertation against 320 academic checkpoints.`);
      }
    } catch (err) {
      addLog('system', "Network error.");
      setStep(1);
    } finally {
      setLoadingState(false);
    }
  };

  useEffect(() => {
    const handleVoiceAudit = (e) => {
      const { subject: voiceSubject, target_sections: voiceTarget } = e.detail;
      setSubject(voiceSubject);
      setTargetSections(voiceTarget);
      runFullEvaluation(voiceSubject, voiceTarget);
    };
    
    window.addEventListener('run_thesis_audit', handleVoiceAudit);
    return () => window.removeEventListener('run_thesis_audit', handleVoiceAudit);
  }, [file]); // Depends on file so the latest file is used

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <div style={{ padding: '0.5rem', background: 'rgba(99, 102, 241, 0.2)', borderRadius: '10px' }}>
              <ShieldCheck size={24} color="#818cf8" />
            </div>
            <h2 style={styles.headerTitle}>Thesis Review & Analyzer</h2>
          </div>
          <p style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: '1.1rem', maxWidth: '800px', margin: 0 }}>
            Experience an elite academic audit. Our agent performs a 320-point quality assessment to move your research from standard to exceptional.
          </p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -20 }}
            style={{ display: 'flex', justifyContent: 'center' }}
          >
            {/* Elite Upload Card */}
            <div 
              style={{
                ...styles.uploadCard,
                width: '100%',
                maxWidth: '800px',
                padding: '5rem 2rem',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                position: 'relative',
                overflow: 'hidden'
              }} 
              onClick={() => fileInputRef.current.click()}
              onMouseEnter={(e) => e.currentTarget.style.borderColor = '#6366f1'}
              onMouseLeave={(e) => e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
            >
              {/* Decorative Glow */}
              <div style={{ position: 'absolute', top: '-50%', left: '-50%', width: '200%', height: '200%', background: 'radial-gradient(circle, rgba(99, 102, 241, 0.05) 0%, transparent 70%)', pointerEvents: 'none' }} />
              
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} style={{ display: 'none' }} accept=".pdf" />
              
              <div style={{ padding: '2rem', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '30px', border: '1px solid rgba(99, 102, 241, 0.2)', marginBottom: '1.5rem', position: 'relative' }}>
                <FileUp size={64} color="#818cf8" />
              </div>
              
              <div style={{ position: 'relative', zIndex: 1 }}>
                <h3 style={{ color: 'white', fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.75rem' }}>
                  {file ? file.name : "Secure Dissertation Upload"}
                </h3>
                <p style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: '1.1rem', maxWidth: '500px', margin: '0 auto 2rem auto' }}>
                  {file ? "Ready for an elite 320-point academic audit." : "Drag and drop your PDF dissertation here to initiate the multi-agent quality assessment."}
                </p>
                
                {file && (
                  <div style={{ maxWidth: '400px', margin: '0 auto 2rem auto' }}>
                    <p style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.9rem', marginBottom: '0.5rem', textAlign: 'left' }}>Target Section:</p>
                    <input 
                      type="text" 
                      value={targetSections} 
                      onChange={(e) => setTargetSections(e.target.value)}
                      placeholder="e.g. Introduction, Methodology"
                      style={styles.input}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                )}
              </div>

              {file && (
                <motion.button 
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  style={{ ...styles.button, fontSize: '1.2rem', padding: '1.25rem 3rem' }} 
                  onClick={(e) => { e.stopPropagation(); runFullEvaluation(); }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#4f46e5'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#6366f1'}
                >
                  <Zap size={22} fill="currentColor" /> Initialize Elite Audit
                </motion.button>
              )}

              <div style={{ marginTop: '3rem', display: 'flex', gap: '2rem', justifyContent: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'rgba(255, 255, 255, 0.3)', fontSize: '0.9rem' }}>
                  <ShieldCheck size={16} /> 320-Point Framework
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'rgba(255, 255, 255, 0.3)', fontSize: '0.9rem' }}>
                  <Target size={16} /> General Standards
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'rgba(255, 255, 255, 0.3)', fontSize: '0.9rem' }}>
                  <Sparkles size={16} /> Multi-Agent Orchestration
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {step > 1 && step < 4 && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }} 
            animate={{ opacity: 1, scale: 1 }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '4rem', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '24px', border: '1px solid rgba(255, 255, 255, 0.1)' }}
          >
            <div style={{ width: '100%', maxWidth: '400px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <h3 style={{ color: 'white', fontSize: '1.5rem', fontWeight: 700, fontStyle: 'italic', margin: 0 }}>{statusLabel}</h3>
              <div style={styles.progressBarContainer}>
                <motion.div style={{ ...styles.progressBar, width: `${progress}%` }} transition={{ duration: 0.5 }} />
              </div>
              <p style={{ color: 'rgba(255, 255, 255, 0.4)', margin: 0 }}>Orchestrating 320-Point Multi-Agent Audit...</p>
            </div>
          </motion.div>
        )}

        {step === 4 && analysisResult && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* Score Overview */}
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              <div style={{ ...styles.scoreCard, background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(30, 58, 138, 0.2))', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                <p style={{ color: 'rgba(129, 140, 248, 0.7)', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>Total Thesis Score</p>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                  <span style={{ fontSize: '3rem', fontWeight: 800, color: 'white' }}>{Math.round(analysisResult.total_thesis_score || 0)}</span>
                  <span style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: '1.25rem' }}>/ 100</span>
                </div>
              </div>
              <div style={styles.scoreCard}>
                <p style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>Evaluated Macropoints</p>
                <span style={{ fontSize: '3rem', fontWeight: 800, color: 'white' }}>{analysisResult.evaluation_report?.length || 0}</span>
              </div>
              <div style={styles.scoreCard}>
                <p style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>Sections Processed</p>
                <span style={{ fontSize: '3rem', fontWeight: 800, color: 'white' }}>{analysisResult.target_sections?.length || 0}</span>
              </div>
            </div>

            {/* Results List */}
            <div style={{ background: 'rgba(255, 255, 255, 0.03)', borderRadius: '24px', border: '1px solid rgba(255, 255, 255, 0.1)', overflow: 'hidden' }}>
              <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid rgba(255, 255, 255, 0.1)', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'white', fontWeight: 700 }}>320-Point Evaluation Matrix</span>
                <span style={{ color: 'rgba(255, 255, 255, 0.4)', fontWeight: 600 }}>Deep Audit Results</span>
              </div>
              <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
                {analysisResult.evaluation_report?.map((item, i) => (
                  <div key={i} style={{ padding: '2rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '24px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                      <div>
                        <span style={{ color: '#818cf8', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{item.section}</span>
                        <h4 style={{ color: 'white', fontSize: '1.5rem', fontWeight: 800, margin: '0.25rem 0 0 0' }}>{item.macropoint}</h4>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: '0.75rem', marginBottom: '0.25rem' }}>MACRO SCORE</div>
                        <div style={{ padding: '0.5rem 1.25rem', background: 'rgba(99, 102, 241, 0.2)', borderRadius: '16px', border: '1px solid rgba(99, 102, 241, 0.3)', color: '#818cf8', fontWeight: 800, fontSize: '1.25rem' }}>
                          {item.results?.results?.Section_Score_After || "0.0"}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      {item.results?.results?.Micropoint_Score_Table?.map((micro, mi) => (
                        <div key={mi} style={{ padding: '1.5rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                            <h5 style={{ color: 'white', fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>{micro.Micropoint}</h5>
                            <div style={{ color: '#818cf8', fontWeight: 700 }}>{micro.Current_Score}/10</div>
                          </div>
                          
                          <p style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
                            {micro.Justification}
                          </p>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                            <div style={{ padding: '1.25rem', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.1)' }}>
                              <span style={{ color: '#ef4444', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem', letterSpacing: '0.05em' }}>Identified Gaps</span>
                              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'rgba(252, 165, 165, 0.8)', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {micro.Identified_Gaps?.map((g, gi) => <li key={gi}>{g}</li>)}
                              </ul>
                            </div>
                            <div style={{ padding: '1.25rem', background: 'rgba(34, 197, 94, 0.05)', borderRadius: '16px', border: '1px solid rgba(34, 197, 94, 0.1)' }}>
                              <span style={{ color: '#22c55e', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: '0.75rem', letterSpacing: '0.05em' }}>Strategic Suggestions</span>
                              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'rgba(134, 239, 172, 0.8)', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {micro.Suggestions?.map((s, si) => <li key={si}>{s}</li>)}
                              </ul>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
              <button style={{ ...styles.button, background: 'rgba(255, 255, 255, 0.1)', boxShadow: 'none' }} onClick={() => setStep(1)}>New Audit</button>
              <button style={styles.button}><Download size={18} /> Export Elite Report</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ThesisReview;
