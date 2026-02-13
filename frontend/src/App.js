import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import SMSHealthGateway from './components/SMSHealthGateway';
import AnemiaEyeScanner from './components/AnemiaEyeScanner';
import CoughAnalyzer from './components/CoughAnalyzer';

function App() {
  // --- 1. STATE VARIABLES ---
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [currentView, setCurrentView] = useState('clinical'); // 'clinical', 'sms', 'anemia', 'cough'

  // SMS Gateway States
  const [selectedPatient] = useState({
    phone: '+917981544907',
    name: 'Ramesh Kumar',
    age: 45,
    village: 'Ramnagar'
  });

  // Clinical Intelligence States
  const [intelResult, setIntelResult] = useState(null);
  const [clinicalData, setClinicalData] = useState({
    age: '',
    temp: '',
    symptoms: '',
    history: '',
    bloodPressure: '',
    heartRate: '',
    respiratoryRate: '',
    oxygenSaturation: '',
    bloodGlucose: '',
    chiefComplaint: '',
    duration: ''
  });
  const [prevTemp, setPrevTemp] = useState('');
  const [prevBP, setPrevBP] = useState('');
  const [realTimeAnalysis, setRealTimeAnalysis] = useState(null);
  const [protocolCompliance, setProtocolCompliance] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // --- 2. HELPER FUNCTIONS ---
  const addNotification = (message, type = 'info') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  // --- 3. CLINICAL ANALYSIS FUNCTIONS ---

  const calculateRiskScore = () => {
    let score = 0;
    const age = parseInt(clinicalData.age) || 0;

    if (clinicalData.age) {
      if (age > 65) score += 2;
      if (age < 2) score += 2;
      if (age > 80) score += 3;
    }

    if (clinicalData.temp) {
      const temp = parseFloat(clinicalData.temp);
      if (temp > 38.5) score += 2;
      if (temp < 35) score += 3;
      if (temp > 40) score += 4;
    }

    if (clinicalData.heartRate) {
      const hr = parseInt(clinicalData.heartRate);
      if (hr > 100) score += 2;
      if (hr < 60) score += 1;
      if (hr > 120) score += 3;
    }

    if (clinicalData.respiratoryRate) {
      const rr = parseInt(clinicalData.respiratoryRate);
      if (rr > 20) score += 2;
      if (rr < 12) score += 2;
      if (rr > 30) score += 4;
    }

    if (clinicalData.oxygenSaturation) {
      const o2 = parseInt(clinicalData.oxygenSaturation);
      if (o2 < 95) score += 2;
      if (o2 < 90) score += 4;
      if (o2 < 85) score += 5;
    }

    if (clinicalData.bloodPressure) {
      const bp = clinicalData.bloodPressure.split('/').map(Number);
      if (bp.length === 2 && !isNaN(bp[0]) && !isNaN(bp[1])) {
        if (bp[0] > 140 || bp[1] > 90) score += 2;
        if (bp[0] > 180 || bp[1] > 110) score += 4;
        if (bp[0] < 90 || bp[1] < 60) score += 3;
      }
    }

    if (clinicalData.bloodGlucose) {
      const glucose = parseInt(clinicalData.bloodGlucose);
      if (glucose > 200) score += 3;
      if (glucose < 70) score += 2;
      if (glucose > 400) score += 4;
    }

    if (clinicalData.symptoms || clinicalData.chiefComplaint) {
      const symptoms = clinicalData.symptoms.toLowerCase();
      const chiefComplaint = clinicalData.chiefComplaint.toLowerCase();

      const criticalKeywords = ['chest pain', 'shortness of breath', 'unconscious', 'bleeding', 'stroke', 'seizure'];
      const seriousKeywords = ['fever', 'headache', 'vomiting', 'diarrhea', 'abdominal pain'];

      criticalKeywords.forEach(keyword => {
        if (symptoms.includes(keyword) || chiefComplaint.includes(keyword)) score += 5;
      });

      seriousKeywords.forEach(keyword => {
        if (symptoms.includes(keyword) || chiefComplaint.includes(keyword)) score += 2;
      });
    }

    return {
      total: Math.min(score, 25),
      severity: score < 5 ? 'Low' : score < 10 ? 'Moderate' : score < 15 ? 'High' : 'Critical',
      color: score < 5 ? '#10b981' : score < 10 ? '#f59e0b' : score < 15 ? '#f97316' : '#ef4444',
      icon: score < 5 ? '🟢' : score < 10 ? '🟡' : score < 15 ? '🟠' : '🔴'
    };
  };

  const detectRedFlags = () => {
    const flags = [];

    if (clinicalData.temp) {
      const temp = parseFloat(clinicalData.temp);
      if (temp > 39.5) flags.push({ severity: 'critical', title: 'Severe Hyperthermia', description: 'Risk of heat stroke', action: 'Immediate cooling measures' });
      if (temp < 35) flags.push({ severity: 'critical', title: 'Severe Hypothermia', description: 'Immediate warming required', action: 'Active rewarming protocol' });
    }

    if (clinicalData.heartRate) {
      const hr = parseInt(clinicalData.heartRate);
      if (hr > 130) flags.push({ severity: 'high', title: 'Severe Tachycardia', description: 'Cardiac stress', action: 'Cardiac monitoring' });
      if (hr < 50) flags.push({ severity: 'high', title: 'Severe Bradycardia', description: 'Risk of heart block', action: 'ECG required' });
    }

    if (clinicalData.respiratoryRate) {
      const rr = parseInt(clinicalData.respiratoryRate);
      if (rr > 30) flags.push({ severity: 'critical', title: 'Severe Tachypnea', description: 'Respiratory distress', action: 'Oxygen therapy' });
      if (rr < 10) flags.push({ severity: 'critical', title: 'Severe Bradypnea', description: 'Respiratory failure risk', action: 'Ventilation support' });
    }

    if (clinicalData.oxygenSaturation) {
      const o2 = parseInt(clinicalData.oxygenSaturation);
      if (o2 < 90) flags.push({ severity: 'critical', title: 'Severe Hypoxemia', description: 'Oxygen therapy needed', action: 'Immediate O2 supplementation' });
    }

    if (clinicalData.bloodPressure) {
      const bp = clinicalData.bloodPressure.split('/').map(Number);
      if (bp.length === 2 && !isNaN(bp[0]) && !isNaN(bp[1])) {
        if (bp[0] > 180) flags.push({ severity: 'critical', title: 'Hypertensive Crisis', description: 'Immediate BP control', action: 'IV antihypertensives' });
        if (bp[0] < 90) flags.push({ severity: 'high', title: 'Severe Hypotension', description: 'Shock risk', action: 'Fluid resuscitation' });
      }
    }

    if (clinicalData.bloodGlucose) {
      const glucose = parseInt(clinicalData.bloodGlucose);
      if (glucose > 350) flags.push({ severity: 'high', title: 'Severe Hyperglycemia', description: 'DKA risk', action: 'Insulin therapy' });
      if (glucose < 55) flags.push({ severity: 'critical', title: 'Severe Hypoglycemia', description: 'Immediate glucose needed', action: 'Oral/IV glucose' });
    }

    if (clinicalData.symptoms || clinicalData.chiefComplaint) {
      const symptoms = (clinicalData.symptoms + ' ' + clinicalData.chiefComplaint).toLowerCase();

      if (symptoms.includes('chest pain') && (symptoms.includes('shortness of breath') || symptoms.includes('arm'))) {
        flags.push({ severity: 'critical', title: 'Potential Myocardial Infarction', description: 'Cardiac protocol required', action: 'Activate cath lab' });
      }
      if (symptoms.includes('sudden') && symptoms.includes('headache') && symptoms.includes('vision')) {
        flags.push({ severity: 'critical', title: 'Potential Stroke', description: 'FAST assessment needed', action: 'Stroke code' });
      }
      if (symptoms.includes('blood') && symptoms.includes('vomit')) {
        flags.push({ severity: 'critical', title: 'Upper GI Bleed', description: 'Urgent endoscopy needed', action: 'IV access and cross-match' });
      }
      if (symptoms.includes('head injury') && symptoms.includes('confusion')) {
        flags.push({ severity: 'critical', title: 'Traumatic Brain Injury', description: 'Neuro assessment required', action: 'Immediate CT scan' });
      }
    }

    return flags;
  };

  const determineTriageLevel = () => {
    const risk = calculateRiskScore();
    const redFlags = detectRedFlags().length;

    const hasData = Object.values(clinicalData).some(v => v !== '');

    if (!hasData) {
      return { level: 5, name: 'Non-Urgent', color: '#3b82f6', description: 'No patient data entered' };
    }

    if (redFlags > 3 || risk.total > 18) return { level: 1, name: 'Resuscitation', color: '#ef4444', description: 'Immediate life-saving intervention required' };
    if (redFlags > 1 || risk.total > 12) return { level: 2, name: 'Emergency', color: '#f97316', description: 'High risk, rapid intervention needed' };
    if (risk.total > 8) return { level: 3, name: 'Urgent', color: '#f59e0b', description: 'Stable but requires multiple assessments' };
    if (risk.total > 4) return { level: 4, name: 'Semi-Urgent', color: '#10b981', description: 'Standard assessment, stable' };
    return { level: 5, name: 'Non-Urgent', color: '#3b82f6', description: 'Low risk, can wait' };
  };

  const checkSepsisProtocol = () => {
    if (!clinicalData.temp && !clinicalData.heartRate && !clinicalData.respiratoryRate) return true;

    const temp = parseFloat(clinicalData.temp) || 0;
    const hr = parseInt(clinicalData.heartRate) || 0;
    const rr = parseInt(clinicalData.respiratoryRate) || 0;
    const symptoms = clinicalData.symptoms.toLowerCase();

    if (clinicalData.temp && clinicalData.heartRate && clinicalData.respiratoryRate) {
      if ((temp > 38 || temp < 36) && (hr > 90 || rr > 20) &&
        (symptoms.includes('infection') || symptoms.includes('fever'))) {
        return false;
      }
    }
    return true;
  };

  const checkHypertensionProtocol = () => {
    if (!clinicalData.bloodPressure) return true;

    const bp = clinicalData.bloodPressure.split('/').map(Number);
    if (bp.length === 2 && !isNaN(bp[0]) && !isNaN(bp[1])) {
      return bp[0] <= 140 && bp[1] <= 90;
    }
    return true;
  };

  const checkDiabetesProtocol = () => {
    if (!clinicalData.bloodGlucose) return true;

    const glucose = parseInt(clinicalData.bloodGlucose);
    return !isNaN(glucose) && glucose >= 70 && glucose <= 180;
  };

  const checkRespiratoryProtocol = () => {
    if (!clinicalData.oxygenSaturation && !clinicalData.respiratoryRate) return true;

    if (clinicalData.oxygenSaturation) {
      const o2 = parseInt(clinicalData.oxygenSaturation);
      return o2 >= 92;
    }
    if (clinicalData.respiratoryRate) {
      const rr = parseInt(clinicalData.respiratoryRate);
      return rr >= 12 && rr <= 20;
    }
    return true;
  };

  const checkACSProtocol = () => {
    if (!clinicalData.symptoms && !clinicalData.chiefComplaint) return true;

    const symptoms = clinicalData.symptoms.toLowerCase() + ' ' + clinicalData.chiefComplaint.toLowerCase();
    return !symptoms.includes('chest pain') || symptoms.includes('aspirin');
  };

  const checkStrokeProtocol = () => {
    if (!clinicalData.symptoms && !clinicalData.chiefComplaint) return true;

    const symptoms = clinicalData.symptoms.toLowerCase() + ' ' + clinicalData.chiefComplaint.toLowerCase();
    const duration = parseInt(clinicalData.duration) || 999;
    return !symptoms.includes('stroke') || (symptoms.includes('fast') && duration < 4.5);
  };

  const generateComplianceRecommendations = (protocols) => {
    const recommendations = [];
    protocols.forEach(p => {
      if (!p.compliant) {
        recommendations.push(`Initiate ${p.name} - immediate action required`);
      }
    });
    return recommendations;
  };

  const checkProtocolCompliance = () => {
    const protocols = [
      { name: 'Sepsis Protocol', compliant: checkSepsisProtocol(), icon: '🦠' },
      { name: 'Hypertension Protocol', compliant: checkHypertensionProtocol(), icon: '❤️' },
      { name: 'Diabetes Protocol', compliant: checkDiabetesProtocol(), icon: '🍬' },
      { name: 'Respiratory Protocol', compliant: checkRespiratoryProtocol(), icon: '🫁' },
      { name: 'ACS Protocol', compliant: checkACSProtocol(), icon: '💔' },
      { name: 'Stroke Protocol', compliant: checkStrokeProtocol(), icon: '🧠' }
    ];

    return {
      overall: protocols.every(p => p.compliant) ? 'COMPLIANT' : 'PARTIAL',
      protocols: protocols,
      recommendations: generateComplianceRecommendations(protocols)
    };
  };

  const generateDifferentialDiagnosis = () => {
    const diagnoses = [];

    if (!clinicalData.symptoms && !clinicalData.chiefComplaint) {
      return [{ name: 'Enter symptoms for differential diagnosis', probability: 'low', icon: '📝' }];
    }

    const symptoms = (clinicalData.symptoms + ' ' + clinicalData.chiefComplaint).toLowerCase();

    if (symptoms.includes('fever') && symptoms.includes('cough')) {
      diagnoses.push({ name: 'Upper Respiratory Infection', probability: 'high', icon: '🤧' });
      diagnoses.push({ name: 'Pneumonia', probability: 'moderate', icon: '🫁' });
      diagnoses.push({ name: 'Bronchitis', probability: 'moderate', icon: '🌬️' });
    }
    if (symptoms.includes('chest pain')) {
      diagnoses.push({ name: 'Angina', probability: 'moderate', icon: '💓' });
      diagnoses.push({ name: 'Myocardial Infarction', probability: 'low', icon: '💔' });
      diagnoses.push({ name: 'GERD', probability: 'high', icon: '🔥' });
    }
    if (symptoms.includes('headache')) {
      diagnoses.push({ name: 'Migraine', probability: 'high', icon: '🤕' });
      diagnoses.push({ name: 'Tension Headache', probability: 'high', icon: '😣' });
      diagnoses.push({ name: 'Hypertension', probability: 'moderate', icon: '📈' });
    }
    if (symptoms.includes('abdominal pain')) {
      diagnoses.push({ name: 'Gastritis', probability: 'high', icon: '🫀' });
      diagnoses.push({ name: 'Appendicitis', probability: 'low', icon: '⚠️' });
      diagnoses.push({ name: 'Cholecystitis', probability: 'low', icon: '💊' });
    }

    return diagnoses.length ? diagnoses : [{ name: 'No specific pattern detected', probability: 'low', icon: '🔍' }];
  };

  const interpretVitalSigns = () => {
    const interpretation = [];

    if (clinicalData.temp) {
      const temp = parseFloat(clinicalData.temp);
      if (!isNaN(temp)) {
        interpretation.push({
          sign: 'Temperature',
          value: `${temp}°C`,
          status: temp >= 36.5 && temp <= 37.5 ? 'Normal' : temp > 37.5 ? 'Elevated' : 'Low',
          icon: '🌡️',
          normalRange: '36.5-37.5°C'
        });
      }
    }

    if (clinicalData.heartRate) {
      const hr = parseInt(clinicalData.heartRate);
      if (!isNaN(hr)) {
        interpretation.push({
          sign: 'Heart Rate',
          value: `${hr} bpm`,
          status: hr >= 60 && hr <= 100 ? 'Normal' : hr > 100 ? 'Tachycardia' : 'Bradycardia',
          icon: '💓',
          normalRange: '60-100 bpm'
        });
      }
    }

    if (clinicalData.respiratoryRate) {
      const rr = parseInt(clinicalData.respiratoryRate);
      if (!isNaN(rr)) {
        interpretation.push({
          sign: 'Respiratory Rate',
          value: `${rr} /min`,
          status: rr >= 12 && rr <= 20 ? 'Normal' : rr > 20 ? 'Tachypnea' : 'Bradypnea',
          icon: '🫁',
          normalRange: '12-20/min'
        });
      }
    }

    if (clinicalData.oxygenSaturation) {
      const o2 = parseInt(clinicalData.oxygenSaturation);
      if (!isNaN(o2)) {
        interpretation.push({
          sign: 'O2 Saturation',
          value: `${o2}%`,
          status: o2 >= 95 ? 'Normal' : o2 >= 92 ? 'Mild Hypoxia' : 'Severe Hypoxia',
          icon: '🩸',
          normalRange: '95-100%'
        });
      }
    }

    if (clinicalData.bloodPressure) {
      const bp = clinicalData.bloodPressure.split('/').map(Number);
      if (bp.length === 2 && !isNaN(bp[0]) && !isNaN(bp[1])) {
        interpretation.push({
          sign: 'Blood Pressure',
          value: `${bp[0]}/${bp[1]}`,
          status: bp[0] <= 120 && bp[1] <= 80 ? 'Normal' : bp[0] > 140 ? 'Hypertensive' : 'Elevated',
          icon: '❤️',
          normalRange: '≤120/80 mmHg'
        });
      }
    }

    return interpretation;
  };

  const analyzeTemporalTrends = () => {
    const trends = [];

    if (prevTemp && clinicalData.temp) {
      const tempDiff = parseFloat(clinicalData.temp) - parseFloat(prevTemp);
      if (!isNaN(tempDiff)) {
        trends.push({
          parameter: 'Temperature',
          change: tempDiff > 0 ? 'increasing' : 'decreasing',
          magnitude: Math.abs(tempDiff).toFixed(1),
          unit: '°C',
          icon: '📈'
        });
      }
    }

    if (prevBP && clinicalData.bloodPressure) {
      const bpCurrent = clinicalData.bloodPressure.split('/').map(Number);
      const bpPrev = prevBP.split('/').map(Number);
      if (bpCurrent.length === 2 && bpPrev.length === 2 &&
        !isNaN(bpCurrent[0]) && !isNaN(bpPrev[0])) {
        trends.push({
          parameter: 'Systolic BP',
          change: bpCurrent[0] > bpPrev[0] ? 'increasing' : 'decreasing',
          magnitude: Math.abs(bpCurrent[0] - bpPrev[0]),
          unit: 'mmHg',
          icon: '📊'
        });
      }
    }

    return trends;
  };

  const generateRecommendations = () => {
    const recs = [];
    const risk = calculateRiskScore();
    const redFlags = detectRedFlags();
    const vitalSigns = interpretVitalSigns();

    const hasData = Object.values(clinicalData).some(v => v !== '');

    if (!hasData) {
      return [{
        priority: 'low',
        action: 'Enter patient data',
        details: 'Start by entering vital signs and symptoms',
        icon: '📝'
      }];
    }

    vitalSigns.forEach(vs => {
      if (vs.status !== 'Normal') {
        recs.push({
          priority: vs.status.includes('Severe') || vs.status.includes('Crisis') ? 'critical' :
            vs.status.includes('High') || vs.status.includes('Tachy') ? 'high' : 'medium',
          action: `Address ${vs.sign}`,
          details: `${vs.value} - ${vs.status}`,
          icon: '⚕️'
        });
      }
    });

    if (risk.total > 12) {
      recs.push({
        priority: 'critical',
        action: 'Immediate physician consultation',
        details: 'Patient requires urgent medical review',
        icon: '🚨'
      });
    }

    if (redFlags.length > 0) {
      recs.push({
        priority: 'critical',
        action: 'Address red flags immediately',
        details: `${redFlags.length} critical findings detected`,
        icon: '⚠️'
      });
    }

    return recs.length ? recs : [{
      priority: 'low',
      action: 'Continue current management',
      details: 'Routine follow-up in 24-48 hours',
      icon: '✅'
    }];
  };

  // --- 4. SIMPLE SOLUTION: Just use the function directly without useCallback ---
  const analyzeClinicalData = () => {
    const analysis = {
      riskScore: calculateRiskScore(),
      redFlags: detectRedFlags(),
      triageLevel: determineTriageLevel(),
      protocolStatus: checkProtocolCompliance(),
      differentialDiagnosis: generateDifferentialDiagnosis(),
      recommendations: generateRecommendations(),
      vitalSignsInterpretation: interpretVitalSigns(),
      temporalAnalysis: analyzeTemporalTrends()
    };

    setRealTimeAnalysis(analysis);
    setProtocolCompliance(analysis.protocolStatus);
  };

  // --- 5. useEffect with eslint-disable comment (SIMPLE FIX) ---
  useEffect(() => {
    if (Object.values(clinicalData).some(value => value !== '')) {
      analyzeClinicalData();
    } else {
      setRealTimeAnalysis(null);
      setProtocolCompliance(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicalData, prevTemp, prevBP]);

  // --- 6. BACKEND API CALLS ---
  const runIntelligenceAudit = async () => {
    // Validation: Ensure minimal data exists
    if (!clinicalData.age && !clinicalData.symptoms) {
      addNotification('Please enter at least Age and Symptoms/Complaint', 'error');
      return;
    }

    const formData = new FormData();
    if (clinicalData.age) formData.append('age', clinicalData.age);
    if (clinicalData.temp) formData.append('temp', clinicalData.temp);
    if (clinicalData.symptoms) formData.append('symptoms', clinicalData.symptoms);
    if (clinicalData.history) formData.append('history', clinicalData.history);
    if (prevTemp) formData.append('last_temp', prevTemp);
    if (clinicalData.heartRate) formData.append('heart_rate', clinicalData.heartRate);
    if (clinicalData.bloodPressure) formData.append('bp', clinicalData.bloodPressure);
    if (clinicalData.oxygenSaturation) formData.append('o2', clinicalData.oxygenSaturation);
    if (clinicalData.bloodGlucose) formData.append('glucose', clinicalData.bloodGlucose);

    setLoading(true);
    try {
      const res = await axios.post('http://localhost:8000/api/clinical-intelligence', formData);
      setIntelResult(res.data);
      addNotification('Nexus AI Audit completed successfully', 'success');
    } catch (err) {
      console.error(err);
      let msg = 'AI Server Connection Failed';
      if (err.response && err.response.data && err.response.data.detail) {
        msg = `AI Error: ${JSON.stringify(err.response.data.detail)}`;
      }
      addNotification(msg, 'error');
    }
    setLoading(false);
  };

  // --- 7. UI COMPONENTS ---
  const NotificationCenter = () => (
    <div className="notification-center">
      {notifications.map(n => (
        <div key={n.id} className={`notification ${n.type}`}>
          <span>{n.message}</span>
        </div>
      ))}
    </div>
  );

  const VitalSignsMonitor = () => {
    const vitalSigns = interpretVitalSigns();
    if (vitalSigns.length === 0) return null;

    return (
      <div className="vital-monitor">
        <div className="monitor-header">
          <h4>📡 Vital Signs Monitor</h4>
          <span className="live-badge">LIVE</span>
        </div>
        <div className="vital-grid-modern">
          {vitalSigns.map((vs, i) => (
            <div key={i} className="vital-card">
              <div className="vital-icon">{vs.icon}</div>
              <div className="vital-info">
                <span className="vital-label">{vs.sign}</span>
                <span className="vital-value">{vs.value}</span>
                <span className={`vital-status ${vs.status.toLowerCase().replace(' ', '-')}`}>
                  {vs.status}
                </span>
                <span className="vital-range">{vs.normalRange}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const RiskMeter = ({ score }) => (
    <div className="risk-meter">
      <div className="risk-header">
        <span className="risk-icon">{score.icon}</span>
        <span className="risk-label">Risk Level</span>
        <span className="risk-value" style={{ color: score.color }}>{score.severity}</span>
      </div>
      <div className="risk-bar">
        <div
          className="risk-fill"
          style={{
            width: `${(score.total / 25) * 100}%`,
            backgroundColor: score.color
          }}
        />
      </div>
      <span className="risk-score">Score: {score.total}/25</span>
    </div>
  );

  const TriageBadge = ({ triage }) => (
    <div className="triage-badge" style={{ borderColor: triage.color }}>
      <div className="triage-level" style={{ backgroundColor: triage.color }}>
        Level {triage.level}
      </div>
      <div className="triage-info">
        <span className="triage-name">{triage.name}</span>
        <span className="triage-desc">{triage.description}</span>
      </div>
    </div>
  );

  const ProtocolDashboard = ({ protocols }) => (
    <div className="protocol-dashboard">
      <h4>📋 Protocol Compliance</h4>
      <div className="protocol-grid">
        {protocols.map((p, i) => (
          <div key={i} className={`protocol-card ${p.compliant ? 'compliant' : 'non-compliant'}`}>
            <span className="protocol-icon">{p.icon}</span>
            <span className="protocol-name">{p.name}</span>
            <span className="protocol-status">
              {p.compliant ? '✓' : '⚠️'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  const RedFlagTimeline = ({ flags }) => (
    <div className="redflag-timeline">
      <h4>🚩 Critical Findings Timeline</h4>
      <div className="timeline">
        {flags.map((flag, i) => (
          <div key={i} className={`timeline-item ${flag.severity}`}>
            <div className="timeline-marker" />
            <div className="timeline-content">
              <h5>{flag.title}</h5>
              <p>{flag.description}</p>
              <span className="timeline-action">→ {flag.action}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const DiagnosisCloud = ({ diagnoses }) => (
    <div className="diagnosis-cloud">
      <h4>🔬 Differential Diagnosis</h4>
      <div className="cloud">
        {diagnoses.map((dx, i) => (
          <div
            key={i}
            className={`cloud-item ${dx.probability}`}
            style={{
              fontSize: dx.probability === 'high' ? '1.2rem' :
                dx.probability === 'moderate' ? '1rem' : '0.9rem',
              '--i': i
            }}
          >
            <span className="dx-icon">{dx.icon}</span>
            <span className="dx-name">{dx.name}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const RecommendationCard = ({ recs }) => (
    <div className="recommendation-card">
      <h4>🎯 Action Plan</h4>
      <div className="action-list">
        {recs.map((rec, i) => (
          <div key={i} className={`action-item ${rec.priority}`}>
            <span className="action-icon">{rec.icon}</span>
            <div className="action-content">
              <span className="action-title">{rec.action}</span>
              <span className="action-details">{rec.details}</span>
            </div>
            <span className="action-priority">{rec.priority}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const TrendChart = ({ trends }) => (
    <div className="trend-chart">
      <h4>📈 Temporal Trends</h4>
      <div className="trends">
        {trends.map((trend, i) => (
          <div key={i} className="trend-item">
            <span className="trend-icon">{trend.icon}</span>
            <div className="trend-info">
              <span className="trend-param">{trend.parameter}</span>
              <span className={`trend-change ${trend.change}`}>
                {trend.change === 'increasing' ? '↑' : '↓'} {trend.magnitude}{trend.unit}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // --- 8. MAIN RENDER ---
  return (

    <div className={`app-container ${isDarkMode ? 'dark' : 'light'}`}>
      <NotificationCenter />

      {/* Sidebar Navigation */}
      <aside className="app-sidebar">
        <div className="brand-section">
          <span className="brand-icon">🏥</span>
          <div>
            <div className="brand-name">Nexus</div>
            <span className="brand-badge">PRO</span>
          </div>
        </div>

        <nav className="nav-links">
          <button
            className={`nav-item ${currentView === 'clinical' ? 'active' : ''}`}
            onClick={() => setCurrentView('clinical')}
          >
            <span className="nav-icon">🧠</span>
            Clinical Hub
          </button>
          <button
            className={`nav-item ${currentView === 'sms' ? 'active' : ''}`}
            onClick={() => setCurrentView('sms')}
          >
            <span className="nav-icon">📨</span>
            SMS Gateway
          </button>
          <button
            className={`nav-item ${currentView === 'anemia' ? 'active' : ''}`}
            onClick={() => setCurrentView('anemia')}
          >
            <span className="nav-icon">🫀</span>
            Anemia Scanner
          </button>
          <button
            className={`nav-item ${currentView === 'cough' ? 'active' : ''}`}
            onClick={() => setCurrentView('cough')}
          >
            <span className="nav-icon">🔊</span>
            Cough Analyzer
          </button>
        </nav>

        <div className="sidebar-footer">
          <button
            className="action-btn theme-toggle"
            onClick={() => setIsDarkMode(!isDarkMode)}
            title="Toggle Theme"
          >
            {isDarkMode ? '🌞 Light Mode' : '🌙 Dark Mode'}
          </button>
        </div>
      </aside>


      <main className="main-wrapper">
        {currentView === 'sms' ? (
          <SMSHealthGateway patient={selectedPatient} />
        ) : currentView === 'anemia' ? (
          <AnemiaEyeScanner />
        ) : currentView === 'cough' ? (
          <CoughAnalyzer />
        ) : (
          <div className="intelligence-hub">
            <div className="dashboard-grid">

              <div className="glass-card patient-card">
                <div className="card-header">
                  <h3>👤 Patient Assessment</h3>
                  {realTimeAnalysis && (
                    <RiskMeter score={realTimeAnalysis.riskScore} />
                  )}
                </div>

                <div className="patient-form">
                  <div className="form-section">
                    <h4>Demographics</h4>
                    <div className="input-group">
                      <input
                        type="number"
                        placeholder="Age"
                        value={clinicalData.age}
                        onChange={e => setClinicalData({ ...clinicalData, age: e.target.value })}
                      />
                      <input
                        type="text"
                        placeholder="Chief Complaint"
                        value={clinicalData.chiefComplaint}
                        onChange={e => setClinicalData({ ...clinicalData, chiefComplaint: e.target.value })}
                      />
                      <input
                        type="text"
                        placeholder="Duration (e.g., 2 days)"
                        value={clinicalData.duration}
                        onChange={e => setClinicalData({ ...clinicalData, duration: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-section">
                    <h4>Vital Signs</h4>
                    <div className="input-grid">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="🌡️ Temperature (°C)"
                        value={clinicalData.temp}
                        onChange={e => setClinicalData({ ...clinicalData, temp: e.target.value })}
                      />
                      <input
                        type="number"
                        placeholder="💓 Heart Rate (bpm)"
                        value={clinicalData.heartRate}
                        onChange={e => setClinicalData({ ...clinicalData, heartRate: e.target.value })}
                      />
                      <input
                        type="number"
                        placeholder="🫁 Respiratory Rate"
                        value={clinicalData.respiratoryRate}
                        onChange={e => setClinicalData({ ...clinicalData, respiratoryRate: e.target.value })}
                      />
                      <input
                        type="number"
                        placeholder="🩸 O2 Saturation (%)"
                        value={clinicalData.oxygenSaturation}
                        onChange={e => setClinicalData({ ...clinicalData, oxygenSaturation: e.target.value })}
                      />
                      <input
                        type="text"
                        placeholder="❤️ Blood Pressure (e.g., 120/80)"
                        value={clinicalData.bloodPressure}
                        onChange={e => setClinicalData({ ...clinicalData, bloodPressure: e.target.value })}
                      />
                      <input
                        type="number"
                        placeholder="🍬 Blood Glucose (mg/dL)"
                        value={clinicalData.bloodGlucose}
                        onChange={e => setClinicalData({ ...clinicalData, bloodGlucose: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-section">
                    <h4>History & Trends</h4>
                    <div className="input-group">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Previous Temperature (24h)"
                        value={prevTemp}
                        onChange={e => setPrevTemp(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="Previous BP (24h)"
                        value={prevBP}
                        onChange={e => setPrevBP(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-section full-width">
                    <h4>Symptoms & History</h4>
                    <textarea
                      placeholder="Describe symptoms, medical history, medications..."
                      value={clinicalData.symptoms}
                      onChange={e => setClinicalData({ ...clinicalData, symptoms: e.target.value })}
                      rows="4"
                    />
                  </div>
                </div>

                <button
                  className="glow-button audit-btn"
                  onClick={runIntelligenceAudit}
                  disabled={loading}
                >
                  {loading ? (
                    <span className="button-loader">⚕️ Processing...</span>
                  ) : (
                    <span>🧠 Run Clinical Audit</span>
                  )}
                </button>
              </div>

              <div className="results-panel">
                {realTimeAnalysis ? (
                  <div className="results-scroll">
                    <div className="glass-card triage-section">
                      <TriageBadge triage={realTimeAnalysis.triageLevel} />
                    </div>

                    <VitalSignsMonitor />

                    {realTimeAnalysis.redFlags.length > 0 && (
                      <div className="glass-card redflag-section">
                        <RedFlagTimeline flags={realTimeAnalysis.redFlags} />
                      </div>
                    )}

                    {protocolCompliance && (
                      <div className="glass-card">
                        <ProtocolDashboard protocols={protocolCompliance.protocols} />
                      </div>
                    )}

                    <div className="glass-card">
                      <DiagnosisCloud diagnoses={realTimeAnalysis.differentialDiagnosis} />
                    </div>

                    {realTimeAnalysis.temporalAnalysis.length > 0 && (
                      <div className="glass-card">
                        <TrendChart trends={realTimeAnalysis.temporalAnalysis} />
                      </div>
                    )}

                    <div className="glass-card">
                      <RecommendationCard recs={realTimeAnalysis.recommendations} />
                    </div>

                    {intelResult && (
                      <div className="glass-card backend-section">
                        <h4>🖥️ Backend Analysis</h4>
                        <pre>{JSON.stringify(intelResult, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="glass-card empty-state">
                    <div className="empty-animation">
                      <span className="empty-icon">🧠</span>
                      <h3>Awaiting Patient Data</h3>
                      <p>Enter vital signs to begin real-time analysis</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;