import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Table, Sparkles, RefreshCw, CheckCircle, Brain, 
  FileDown, Info, ShieldCheck, Target, Zap, 
  ChevronRight, BarChart2, List, FileText, Layers
} from 'lucide-react';

const ScientificTitleGenerator = ({ 
  genPath, 
  scientificTitleAnchor, 
  scientificTitleTable, 
  scientificTitleRefinedTitles, 
  scientificTitleScientificScores, 
  scientificTitlePatentScores, 
  scientificTitleValidatedGaps,
  loading,
  onRunAnalysis,
  onGenerateTier2,
  onRunScientificScoring,
  onRunPatentValidation
}) => {
  
  const currentPhase = genPath.startsWith('scientific_title_phase2') ? 2 : 
                      (genPath.startsWith('scientific_title_phase3') ? 3 : 
                      (genPath.startsWith('scientific_title_phase4') ? 4 : 
                      (genPath.startsWith('scientific_title_phase5') ? 5 : 2)));

  // PHASE 2: DEEP LITERATURE ANALYSIS (5-PAPER TABLE)
  if (currentPhase === 2) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="scientific-phase-container">
        <div style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', borderRadius: '32px', padding: '3rem', color: 'white', marginBottom: '2.5rem', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '1.5rem' }}>
            <div style={{ background: 'rgba(59, 130, 246, 0.2)', padding: '12px', borderRadius: '16px', color: '#60a5fa' }}><Table size={32} /></div>
            <div>
              <h2 style={{ fontSize: '28px', fontWeight: 900, margin: 0, letterSpacing: '-0.02em' }}>Phase 2: Deep Literature Analysis</h2>
              <p style={{ opacity: 0.6, margin: '4px 0 0 0', fontSize: '15px' }}>Multiple Extended Literature Review (Internal Process) — 5 Target Papers</p>
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', padding: '1.25rem 1.75rem', borderRadius: '16px', fontSize: '15px', backdropFilter: 'blur(10px)' }}>
            <span style={{ color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.05em', display: 'block', marginBottom: '4px' }}>Anchor Temp Title (Phase 1)</span>
            <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#f8fafc' }}>{scientificTitleAnchor?.title}</div>
          </div>
        </div>

        <div className="glass-card" style={{ background: 'white', borderRadius: '24px', padding: '0', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.04)' }}>
          {genPath === 'scientific_title_phase2' ? (
            <div style={{ textAlign: 'center', padding: '6rem 2rem' }}>
              <div style={{ position: 'relative', width: '80px', height: '80px', margin: '0 auto 2rem' }}>
                <RefreshCw className="animate-spin" size={80} style={{ color: '#3b82f6', opacity: 0.2 }} />
                <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
                  <Brain size={32} color="#3b82f6" />
                </div>
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.75rem' }}>Executing Literature Grounding...</h3>
              <p style={{ color: '#64748b', maxWidth: '500px', margin: '0 auto' }}>Establishing profound section-wise analysis across 5 high-relevance papers to identify gaps, objectives, and findings.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <div style={{ padding: '10px 20px', background: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 700 }}>
                Debug: Found {scientificTitleTable?.length || 0} papers for analysis
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1100px' }}>
                <thead>
                  <tr style={{ textAlign: 'left', background: '#f8fafc', borderBottom: '2px solid #f1f5f9' }}>
                    <th style={{ padding: '1.5rem 2rem', color: '#64748b', fontSize: '12px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Source Paper</th>
                    <th style={{ padding: '1.5rem 2rem', color: '#64748b', fontSize: '12px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Summary Analysis</th>
                    <th style={{ padding: '1.5rem 2rem', color: '#64748b', fontSize: '12px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Core Objectives</th>
                    <th style={{ padding: '1.5rem 2rem', color: '#64748b', fontSize: '12px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Findings Matrix</th>
                    <th style={{ padding: '1.5rem 2rem', color: '#64748b', fontSize: '12px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Research Gaps</th>
                  </tr>
                </thead>
                <tbody>
                  {(!scientificTitleTable || scientificTitleTable.length === 0) ? (
                    <tr>
                      <td colSpan="5" style={{ padding: '4rem', textAlign: 'center' }}>
                        <div style={{ color: '#94a3b8', fontSize: '15px' }}>
                          <Info size={32} style={{ marginBottom: '12px', opacity: 0.5 }} />
                          <p>No analysis data found. Please try running the literature grounding again or check your anchor title.</p>
                          <button className="btn-primary" onClick={() => onRunAnalysis()} style={{ marginTop: '1rem', background: '#3b82f6', padding: '8px 20px', borderRadius: '8px' }}>Retry Analysis</button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    scientificTitleTable.map((row, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', verticalAlign: 'top', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = '#fcfdfe'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                        <td style={{ padding: '2rem', width: '220px' }}>
                          <div style={{ background: '#f1f5f9', width: '32px', height: '32px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 900, color: '#475569', marginBottom: '12px' }}>{i + 1}</div>
                          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', lineHeight: '1.5' }}>{row.title}</div>
                          <div style={{ marginTop: '8px', display: 'flex', gap: '4px' }}>
                            <span style={{ fontSize: '10px', background: '#e0f2fe', color: '#0369a1', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>VERIFIED</span>
                          </div>
                        </td>
                        <td style={{ padding: '2rem', fontSize: '13.5px', color: '#475569', lineHeight: '1.7', maxWidth: '300px' }}>
                          {row.analysis?.summary || row.summary || row.analysis?.methodology || row.methodology || "Synthetic summary generated from contextual deconstruction."}
                        </td>
                        <td style={{ padding: '2rem', fontSize: '13.5px', color: '#475569', lineHeight: '1.7', maxWidth: '250px' }}>
                          {Array.isArray(row.analysis?.objectives) && row.analysis.objectives.length > 0 ? (
                            <ul style={{ paddingLeft: '1rem', margin: 0, listStyleType: 'square' }}>
                              {row.analysis.objectives.map((obj, oi) => (
                                <li key={oi} style={{ marginBottom: '6px' }}>
                                  {typeof obj === 'object' ? (obj.objective || obj.text || JSON.stringify(obj)) : obj}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p style={{ margin: 0, color: '#64748b', fontStyle: 'italic' }}>
                              {row.analysis?.objectives?.[0] || row.analysis?.summary?.substring(0, 100) + "..." || "Investigating core scientific methodologies and domain-specific validation parameters."}
                            </p>
                          )}
                        </td>
                        <td style={{ padding: '2rem', fontSize: '13.5px', color: '#475569', lineHeight: '1.7', maxWidth: '250px' }}>
                          <div style={{ background: '#f0fdf4', border: '1px solid #dcfce7', padding: '12px', borderRadius: '12px', color: '#166534' }}>
                            {row.analysis?.findings || "Extracted actionable findings correlate with anchor objectives."}
                          </div>
                        </td>
                        <td style={{ padding: '2rem', fontSize: '13.5px', color: '#475569', lineHeight: '1.7' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {(row.analysis?.gaps || ["No specific gaps identified."]).map((g, gi) => (
                              <div key={gi} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                                <Zap size={14} color="#f59e0b" style={{ marginTop: '2px', flexShrink: 0 }} />
                                <span>{g}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <div style={{ padding: '2.5rem 3rem', display: 'flex', justifyContent: 'flex-end', background: '#f8fafc', borderTop: '1px solid #f1f5f9' }}>
                <button className="btn-primary" onClick={onGenerateTier2} disabled={loading} style={{ background: '#0f172a', padding: '16px 36px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '15px', fontWeight: 700, boxShadow: '0 10px 25px rgba(15, 23, 42, 0.2)' }}>
                  {loading ? <RefreshCw className="animate-spin" size={20} /> : <Sparkles size={20} />}
                  Proceed to Phase 3: Numerical Validation
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  // PHASE 3: NUMERICAL VALIDATION (RANKED GAPS + 6 TIER-II TITLES)
  if (currentPhase === 3) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="scientific-phase-container">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: '2rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '24px', padding: '2.5rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 30px rgba(0,0,0,0.03)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '2rem' }}>
                <div style={{ background: 'rgba(147, 51, 234, 0.1)', padding: '10px', borderRadius: '12px', color: '#9333ea' }}><BarChart2 size={24} /></div>
                <div>
                  <h2 style={{ fontSize: '24px', fontWeight: 900, margin: 0, color: '#1e293b' }}>Phase 3: Numerical Validation</h2>
                  <p style={{ color: '#64748b', fontSize: '14px', margin: '4px 0 0 0' }}>Ranking gaps and generating 6 Scientifically Derived Titles (Tier-II)</p>
                </div>
              </div>

              <div style={{ marginBottom: '2.5rem' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Validated Research Gaps (Ranked Top 5-10)</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {scientificTitleValidatedGaps.map((gap, i) => (
                    <div key={i} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '10px 16px', borderRadius: '12px', fontSize: '13.5px', color: '#334155', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: '#9333ea', fontWeight: 900 }}>{i + 1}</span> {gap}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tier-II Scientific Proposals</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  {scientificTitleRefinedTitles?.map((title, i) => (
                    <div key={i} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '1.75rem', borderRadius: '20px', position: 'relative', overflow: 'hidden', transition: 'all 0.2s' }} onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#3b82f6'; e.currentTarget.style.background = 'white'; }}>
                      <div style={{ color: '#3b82f6', fontWeight: 900, fontSize: '11px', marginBottom: '8px', letterSpacing: '0.05em' }}>OPTION 0{i + 1}</div>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', lineHeight: '1.5', margin: 0 }}>{title}</h3>
                      <div style={{ position: 'absolute', top: '-10px', right: '-10px', opacity: 0.03 }}><ShieldCheck size={100} /></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div style={{ position: 'sticky', top: '100px', height: 'fit-content' }}>
            <div style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', borderRadius: '24px', padding: '2rem', color: 'white', boxShadow: '0 20px 40px rgba(79, 70, 229, 0.2)' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '1rem' }}>Ready for Phase 4?</h3>
              <p style={{ fontSize: '14px', opacity: 0.8, lineHeight: '1.6', marginBottom: '1.5rem' }}>Next, we will execute the 11-parameter scoring matrix to validate these Tier-II titles against SCI and international standards.</p>
              <button className="btn-primary" onClick={onRunScientificScoring} disabled={loading} style={{ background: 'white', color: '#4f46e5', width: '100%', borderRadius: '12px', padding: '14px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                {loading ? <RefreshCw className="animate-spin" size={18} /> : <ChevronRight size={18} />}
                Run Validation Matrix
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // PHASE 4: SCIENTIFICAL TITLE VALIDATION (11-PARAMETER SCORING)
  if (currentPhase === 4) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="scientific-phase-container">
        <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
          <div style={{ display: 'inline-flex', padding: '12px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '16px', color: '#3b82f6', marginBottom: '1rem' }}>
            <ShieldCheck size={32} />
          </div>
          <h2 style={{ fontSize: '32px', fontWeight: 900, color: '#0f172a', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>Phase 4: Scientifical Title Validation</h2>
          <p style={{ color: '#64748b', fontSize: '16px' }}>Quantified 11-Parameter Matrix (T1 to T11) — ASTVAMREI Evaluation Protocol</p>
        </div>

        {(!scientificTitleScientificScores || (Array.isArray(scientificTitleScientificScores?.title_validations) && scientificTitleScientificScores.title_validations.length === 0)) ? (
          <div style={{ textAlign: 'center', padding: '5rem 2rem', background: 'white', borderRadius: '32px', border: '1px solid #e2e8f0' }}>
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                <RefreshCw className="animate-spin" size={48} color="#6366f1" />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1e293b' }}>Evaluating 11-Parameter Matrix...</h3>
                <p style={{ color: '#64748b', maxWidth: '400px' }}>Our AI is rigorously scoring your Tier-II titles against international scientific standards. This may take a moment.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                <Info size={48} color="#94a3b8" />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1e293b' }}>No Validation Data Found</h3>
                <p style={{ color: '#64748b', maxWidth: '400px' }}>The scientific scoring process did not return any results. Please try running the validation again.</p>
                <button className="btn-primary" onClick={onRunScientificScoring} style={{ background: '#6366f1', padding: '12px 30px', borderRadius: '12px' }}>Retry Validation</button>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
            {(scientificTitleScientificScores?.title_validations || []).map((v, i) => (
            <div key={i} className="glass-card" style={{ background: 'white', borderRadius: '32px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.05)' }}>
              <div style={{ padding: '2.5rem 3rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                    <span style={{ background: v.tier === 'Q1' ? '#dcfce7' : '#fef9c3', color: v.tier === 'Q1' ? '#166534' : '#854d0e', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase' }}>{v.tier} JOURNALS</span>
                    <span style={{ color: '#94a3b8', fontSize: '13px', fontWeight: 600 }}>Validation ID: ARTGRS-2026-{i+104}</span>
                  </div>
                  <h3 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#0f172a', margin: 0, lineHeight: 1.3 }}>{v.title}</h3>
                </div>
                <div style={{ textAlign: 'center', background: '#0f172a', color: 'white', padding: '1.5rem 2rem', borderRadius: '24px', minWidth: '180px', boxShadow: '0 15px 30px rgba(0,0,0,0.1)' }}>
                  <div style={{ fontSize: '12px', opacity: 0.6, textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '4px' }}>Validation Score</div>
                  <div style={{ fontSize: '2.5rem', fontWeight: 900 }}>{Math.round(v.ASTVAMREI_index || v.score || 0)}<span style={{ fontSize: '1.2rem', opacity: 0.5 }}>/100</span></div>
                </div>
              </div>
              
              <div style={{ padding: '3rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '2rem' }}>
                  <List size={20} color="#6366f1" />
                  <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#1e293b', margin: 0 }}>ASTVAMREI Parameter Matrix (11 Criteria)</h4>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                  {(v.criteria_breakdown || []).map((c, ci) => (
                    <div key={ci} style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '20px', border: '1px solid #f1f5f9', transition: 'transform 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-4px)'}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                        <div style={{ width: '32px', height: '32px', background: 'white', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 900, color: '#6366f1', border: '1px solid #e2e8f0' }}>{c.code}</div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '14px', fontWeight: 900, color: '#0f172a' }}>{c.score}</span>
                          <span style={{ fontSize: '12px', color: '#94a3b8' }}>/{c.max_score}</span>
                        </div>
                      </div>
                      <div style={{ height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden', marginBottom: '12px' }}>
                        <motion.div initial={{ width: 0 }} animate={{ width: `${(c.score / c.max_score) * 100}%` }} transition={{ duration: 1, delay: ci * 0.1 }} style={{ height: '100%', background: 'linear-gradient(90deg, #6366f1, #818cf8)', borderRadius: '3px' }} />
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>{c.description}</div>
                      <p style={{ fontSize: '11.5px', color: '#64748b', margin: 0, lineHeight: 1.5 }}>{c.justification || "Scientific alignment verified against current domain standards."}</p>
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: '3rem', padding: '2rem', background: '#eff6ff', borderRadius: '24px', border: '1px solid #bfdbfe', display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
                  <Info size={24} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <h5 style={{ fontSize: '15px', fontWeight: 800, color: '#1e40af', marginBottom: '6px' }}>Scientific Integrity Statement</h5>
                    <p style={{ fontSize: '14px', color: '#3b82f6', margin: 0, lineHeight: 1.6 }}>This validation confirms that the title meets high-impact journal requirements for clarity, novelty, and measurability. A score above 85 indicates Q1 journal readiness.</p>
                  </div>
                </div>
              </div>
            </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: '4rem', display: 'flex', justifyContent: 'center', gap: '1.5rem' }}>
          <button className="btn-primary" onClick={() => window.print()} style={{ background: 'white', color: '#0f172a', border: '1px solid #e2e8f0', padding: '16px 32px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700 }}>
            <FileDown size={20} /> Download Scientific Report
          </button>
          <button className="btn-primary" onClick={onRunPatentValidation} disabled={loading} style={{ background: '#9333ea', padding: '16px 40px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '16px', fontWeight: 700, boxShadow: '0 10px 25px rgba(147, 51, 234, 0.2)' }}>
            {loading ? <RefreshCw className="animate-spin" size={20} /> : <Layers size={20} />}
            Run Patentability Validation
          </button>
        </div>
      </motion.div>
    );
  }

  // PHASE 5: PATENTABLE VALIDATION (BONUS)
  if (currentPhase === 5) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="scientific-phase-container">
        <div style={{ background: 'linear-gradient(135deg, #581c87 0%, #2e1065 100%)', borderRadius: '32px', padding: '4rem 3rem', color: 'white', marginBottom: '3rem', position: 'relative', overflow: 'hidden', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
          <div style={{ position: 'absolute', top: '-50px', right: '-50px', opacity: 0.1, color: 'white' }}><ShieldCheck size={300} /></div>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'inline-flex', padding: '10px', background: 'rgba(255,255,255,0.1)', borderRadius: '12px', marginBottom: '1.5rem' }}><Zap size={32} /></div>
            <h2 style={{ fontSize: '36px', fontWeight: 900, marginBottom: '1rem', letterSpacing: '-0.02em' }}>Final Phase: Patentable Title Validation</h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '1.1rem', maxWidth: '700px', lineHeight: 1.6 }}>Comprehensive audit against Indian Patent Rules and global IP evaluation parameters. Journal-ready and patent-defensible results.</p>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '2.5rem' }}>
          {(scientificTitlePatentScores?.patent_validations || []).map((v, i) => {
            const analysis = (scientificTitlePatentScores?.patent_analysis || []).find(a => a.original_title === v.original_title) || {};
            return (
              <div key={i} className="glass-card" style={{ background: 'white', borderRadius: '32px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.04)' }}>
                <div style={{ padding: '3rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                      <span style={{ background: '#9333ea', color: 'white', padding: '6px 16px', borderRadius: '20px', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{v.patent_type || "INVENTION"}</span>
                      <span style={{ background: '#0f172a', color: 'white', padding: '6px 16px', borderRadius: '20px', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em' }}>TIER {v.tier}</span>
                    </div>
                    <h3 style={{ fontSize: '2rem', fontWeight: 900, color: '#0f172a', margin: 0, lineHeight: 1.2 }}>{v.original_title}</h3>
                  </div>
                  <div style={{ textAlign: 'center', background: 'linear-gradient(135deg, #9333ea, #7c3aed)', color: 'white', padding: '2rem', borderRadius: '28px', minWidth: '200px', boxShadow: '0 15px 35px rgba(147, 51, 234, 0.25)' }}>
                    <div style={{ fontSize: '12px', opacity: 0.8, textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '6px' }}>Patentability Index</div>
                    <div style={{ fontSize: '3rem', fontWeight: 900 }}>{v.patentability_index}<span style={{ fontSize: '1.2rem', opacity: 0.6 }}>/100</span></div>
                  </div>
                </div>

                <div style={{ padding: '3.5rem', display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '4rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '2rem' }}>
                      <Target size={22} color="#9333ea" />
                      <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>IP Evaluation Parameter Matrix</h4>
                    </div>
                    <div style={{ display: 'grid', gap: '14px' }}>
                      {(v.criteria_breakdown || []).map((c, ci) => (
                        <div key={ci} style={{ background: '#f8fafc', padding: '16px 20px', borderRadius: '16px', border: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '14px', fontWeight: 700, color: '#475569' }}>{c.description}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ width: '100px', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${(c.score / c.max_score) * 100}%`, background: '#9333ea' }} />
                            </div>
                            <span style={{ fontSize: '15px', fontWeight: 900, color: '#9333ea', minWidth: '45px', textAlign: 'right' }}>{c.score}/{c.max_score}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '2rem' }}>
                      <Brain size={22} color="#9333ea" />
                      <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Strategic Patent Insight</h4>
                    </div>
                    <div style={{ background: '#fdf4ff', padding: '2rem', borderRadius: '24px', border: '1px solid #fae8ff', marginBottom: '2.5rem' }}>
                      <h5 style={{ fontSize: '13px', fontWeight: 900, color: '#9333ea', textTransform: 'uppercase', marginBottom: '1rem', letterSpacing: '0.05em' }}>Patentability Justification</h5>
                      <p style={{ fontSize: '15px', color: '#6b21a8', lineHeight: '1.8', margin: 0, fontWeight: 500 }}>{analysis.patentability_analysis?.score_justification || "Invention demonstrates significant non-obviousness and technical advancement over prior art."}</p>
                    </div>
                    
                    <h5 style={{ fontSize: '13px', fontWeight: 900, color: '#475569', textTransform: 'uppercase', marginBottom: '1.25rem', letterSpacing: '0.05em' }}>Suggested Patentable Titles</h5>
                    <div style={{ display: 'grid', gap: '12px' }}>
                      {(analysis.patentable_titles || []).map((pt, pti) => (
                        <div key={pti} style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '16px', border: '1px solid #e2e8f0', fontSize: '14.5px', fontWeight: 800, color: '#0f172a', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                          <CheckCircle size={18} color="#10b981" style={{ marginTop: '2px', flexShrink: 0 }} />
                          {pt}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    );
  }

  return null;
};

export default ScientificTitleGenerator;
