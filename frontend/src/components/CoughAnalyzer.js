import React, { useRef, useState } from 'react';
import axios from 'axios';
import './CoughAnalyzer.css';

const CoughAnalyzer = () => {
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const timerRef = useRef(null);

  // Start recording
  const startRecording = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true
        }
      });

      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
      setRecordingTime(0);

      // Timer
      timerRef.current = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);
    } catch (err) {
      setError('Microphone access denied: ' + err.message);
      console.error('Microphone error:', err);
    }
  };

  // Stop and analyze
  const stopAndAnalyze = async () => {
    if (!mediaRecorderRef.current) return;

    try {
      setLoading(true);
      setError(null);
      clearInterval(timerRef.current);

      mediaRecorderRef.current.stop();
      setRecording(false);

      // Wait a bit for ondataavailable to trigger
      setTimeout(async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

        // Convert to base64
        const reader = new FileReader();
        reader.onload = async () => {
          const base64Audio = reader.result.split(',')[1];

          try {
            const response = await axios.post(
              `${process.env.REACT_APP_API_URL || 'http://localhost:3005/api'}/cough-analyzer`,
              {
                audioData: base64Audio,
                duration: recordingTime * 1000,
                frequency: 'mono'
              }
            );

            if (response.data.status === 'success') {
              setResult(response.data);
            } else {
              setError('Analysis failed: ' + response.data.error);
            }
          } catch (err) {
            setError('API error: ' + (err.response?.data?.error || err.message));
          } finally {
            setLoading(false);
          }
        };
        reader.readAsDataURL(audioBlob);
      }, 500);
    } catch (err) {
      setError('Recording error: ' + err.message);
      setLoading(false);
    }
  };

  const getRiskColor = (riskLevel) => {
    switch (riskLevel) {
      case 'Low':
        return '#4CAF50';
      case 'Low-Medium':
        return '#8BC34A';
      case 'Medium':
        return '#FF9800';
      case 'Medium-High':
        return '#FF6F00';
      case 'High':
        return '#FF5722';
      case 'Critical':
        return '#D32F2F';
      default:
        return '#2196F3';
    }
  };

  return (
    <div className="cough-analyzer-container">
      <h1>🔊 Cough-to-Cure Audio Analyzer</h1>
      <p className="subtitle">Real-time respiratory condition detection via acoustic analysis</p>

      <div className="recorder-panel">
        {!recording ? (
          <button className="record-btn" onClick={startRecording}>
            🎤 Start Recording Cough
          </button>
        ) : (
          <div className="recording-section">
            <div className="recording-indicator">
              <span className="pulse"></span>
              Recording in progress...
            </div>
            <div className="recording-time">
              ⏱️ {Math.floor(recordingTime / 60)}:{String(recordingTime % 60).padStart(2, '0')}
            </div>
            <button
              className="stop-record-btn"
              onClick={stopAndAnalyze}
              disabled={loading}
            >
              {loading ? '⏳ Analyzing...' : '⏹ Stop & Analyze'}
            </button>
          </div>
        )}
      </div>

      <div className="tips-box">
        💡 <strong>Tips:</strong> Hold phone close to mouth, record in quiet area, 2-5 seconds of cough is sufficient
      </div>

      {error && (
        <div className="error-box">
          ⚠️ {error}
        </div>
      )}

      {result && (
        <div className="results-panel">
          <div className="result-card" style={{ borderColor: getRiskColor(result.risk_level) }}>
            <h2>📊 Cough Analysis Results</h2>

            <div className="cough-type-indicator" style={{ backgroundColor: getRiskColor(result.risk_level) }}>
              <span className="cough-type">{result.cough_type}</span>
              <span className="risk-level">{result.risk_level} Risk</span>
            </div>

            <div className="severity-info">
              <h3>Severity Level</h3>
              <p className="severity-text">{result.severity_level}</p>
            </div>

            <div className="acoustic-metrics">
              <h3>🎵 Acoustic Analysis</h3>

              {/* NEW: Confidence Score */}
              <div className="confidence-section">
                <label>AI Confidence Grade:</label>
                <span className={`confidence-badge ${result.confidence_score.toLowerCase()}`}>
                  {result.confidence_score}
                </span>
              </div>

              <div className="metrics-row">
                <div className="metric-box">
                  <label>Signal Energy</label>
                  <div className="metric-bar-container">
                    <div className="metric-bar" style={{ width: `${Math.min(result.acoustic_analysis.rms_energy * 20, 100)}%` }}></div>
                  </div>
                  <small>Loudness/Intensity</small>
                </div>
                <div className="metric-box">
                  <label>Frequency Match</label>
                  <div className="metric-bar-container">
                    <div className="metric-bar" style={{ width: `${Math.min(result.acoustic_analysis.zero_crossing_rate * 100, 100)}%` }}></div>
                  </div>
                  <small>Tone Texture</small>
                </div>
                <div className="metric-box">
                  <label>Spectral Centroid</label>
                  <span>{result.acoustic_analysis.spectral_centroid} Hz</span>
                  <small>Dominant Frequency</small>
                </div>
                <div className="metric-box">
                  <label>Duration</label>
                  <span>{result.acoustic_analysis.duration_ms}ms</span>
                  <small>Length</small>
                </div>
              </div>
            </div>

            <div className="pattern-analysis">
              <h3>🔍 Cough Pattern Analysis</h3>
              <div className="pattern-grid">
                <div className="pattern-item">
                  <strong>Intensity:</strong> {result.pattern_analysis.intensity_level}
                </div>
                <div className="pattern-item">
                  <strong>Frequency Content:</strong> {result.pattern_analysis.frequency_content}
                </div>
                <div className="pattern-item">
                  <strong>Est. Frequency:</strong> {result.pattern_analysis.estimated_frequency_hz} Hz
                </div>
                <div className="pattern-item">
                  <strong>Burst Type:</strong> {result.pattern_analysis.burst_detection}
                </div>
                <div className="pattern-item">
                  <strong>Duration:</strong> {result.pattern_analysis.duration_seconds}s
                </div>
              </div>
            </div>

            <div className="conditions-prediction">
              <h3>🏥 Predicted Conditions</h3>
              <ul>
                {result.predicted_conditions.map((condition, idx) => (
                  <li key={idx}>
                    <span className="condition-icon">⚠️</span> {condition}
                  </li>
                ))}
              </ul>
            </div>

            <div className="recommendations">
              <h3>💊 Medical Recommendations</h3>
              <ul>
                {result.recommendations.map((rec, idx) => (
                  <li key={idx}>✓ {rec}</li>
                ))}
              </ul>
            </div>

            {result.urgent_action && (
              <div className="urgent-alert">
                🚨 <strong>URGENT:</strong> High-risk respiratory condition detected.
                Please seek immediate medical attention or contact emergency services.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CoughAnalyzer;
