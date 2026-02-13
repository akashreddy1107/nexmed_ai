import React, { useRef, useState } from 'react';
import axios from 'axios';
import './AnemiaEyeScanner.css';

const AnemiaEyeScanner = () => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Start camera

  const fileInputRef = useRef(null);
  const [previewImage, setPreviewImage] = useState(null);

  // Start camera
  const startCamera = async () => {
    try {
      setError(null);
      setPreviewImage(null); // Clear previous preview
      setResult(null); // Clear previous results
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setScanning(true);
      }
    } catch (err) {
      setError('Camera access denied: ' + err.message);
      console.error('Camera error:', err);
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      setScanning(false);
    }
  };

  // Handle File Upload
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Create a preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result);
        setScanning(false); // Stop camera if active
        // Stop any active streams
        if (videoRef.current && videoRef.current.srcObject) {
          const tracks = videoRef.current.srcObject.getTracks();
          tracks.forEach(track => track.stop());
        }
        setResult(null); // Clear previous results
        setError(null);
      };
      reader.readAsDataURL(file);

      // Analyze immediately or wait for user? 
      // User asked for "option for image uploading" and "image of taken photo"
      // Let's analyze upon button click to be consistent with camera flow, 
      // or we can auto-analyze. Let's add a button to analyze the uploaded image.
    }
  };

  const triggerFileUpload = () => {
    fileInputRef.current.click();
  };

  // Analyze the file (uploaded or captured)
  const analyzeImage = async (blob) => {
    try {
      setLoading(true);
      setError(null);

      const formData = new FormData();
      formData.append('file', blob, 'eye_scan.jpg');

      try {
        const response = await axios.post(
          'http://localhost:8000/api/anemia-eye-scanner',
          formData
        );

        if (response.data.status === 'success') {
          setResult(response.data);
        } else {
          setError('Analysis failed: ' + response.data.error);
        }
      } catch (err) {
        setError('API error: ' + err.message);
      } finally {
        setLoading(false);
      }
    } catch (err) {
      setError('Processing error: ' + err.message);
      setLoading(false);
    }
  };

  // Capture from Camera and Analyze
  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    try {
      const context = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      context.drawImage(videoRef.current, 0, 0);

      // Set preview
      const dataUrl = canvasRef.current.toDataURL('image/jpeg');
      setPreviewImage(dataUrl);

      // Stop camera after capture
      stopCamera();

      canvasRef.current.toBlob((blob) => {
        analyzeImage(blob);
      }, 'image/jpeg', 0.95);

    } catch (err) {
      setError('Capture error: ' + err.message);
    }
  };

  // Analyze Uploaded Image
  const analyzeUploadedImage = async () => {
    if (!previewImage) return;

    try {
      // Convert data URL to Blob
      const response = await fetch(previewImage);
      const blob = await response.blob();
      analyzeImage(blob);
    } catch (err) {
      setError('Error preparing image: ' + err.message);
    }
  };


  const getSeverityColor = (riskLevel) => {
    switch (riskLevel) {
      case 'Low':
        return '#4CAF50';
      case 'Medium':
        return '#FF9800';
      case 'High':
        return '#FF5722';
      case 'Critical':
        return '#D32F2F';
      default:
        return '#2196F3';
    }
  };

  return (
    <div className="anemia-scanner-container">
      <h1>🫀 Anemia Eye Scanner</h1>
      <p className="subtitle">Real-time hemoglobin detection via conjunctiva analysis</p>

      <div className="scanner-panel">
        {/* Hidden File Input */}
        <input
          type="file"
          accept="image/*"
          ref={fileInputRef}
          style={{ display: 'none' }}
          onChange={handleFileUpload}
        />

        {!scanning && !previewImage ? (
          <div className="initial-options">
            <button className="primary-btn" onClick={startCamera}>
              📷 Start Eye Scan
            </button>
            <button className="secondary-btn" onClick={triggerFileUpload} style={{ marginTop: '10px' }}>
              📂 Upload Image
            </button>
          </div>
        ) : scanning ? (
          <div className="camera-section">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="video-feed"
            />
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            <div className="controls">
              <button
                className="capture-btn"
                onClick={captureAndAnalyze}
                disabled={loading}
              >
                {loading ? '⏳ Analyzing...' : '📸 Capture & Analyze'}
              </button>
              <button className="stop-btn" onClick={stopCamera}>
                ⏹ Stop Camera
              </button>
            </div>
          </div>
        ) : (
          <div className="preview-section">
            <h3>Captured/Uploaded Image</h3>
            <img src={previewImage} alt="Preview" className="preview-image" />
            <div className="controls" style={{ marginTop: '15px' }}>
              <button
                className="capture-btn"
                onClick={analyzeUploadedImage}
                disabled={loading || (result !== null)} // Disable if already analyzed or loading
              >
                {loading ? '⏳ Analyzing...' : (result ? '✅ Analyzed' : '🔬 Analyze Image')}
              </button>
              <button className="stop-btn" onClick={() => {
                setPreviewImage(null);
                setResult(null);
                setError(null);
              }}>
                🔄 Retake / Upload New
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="error-box">
          ⚠️ {error}
        </div>
      )}

      {result && (
        <div className="results-panel">
          <div className="result-card" style={{ borderColor: getSeverityColor(result.risk_level) }}>
            <h2>📊 Analysis Results</h2>

            <div className="status-indicator" style={{ backgroundColor: getSeverityColor(result.risk_level) }}>
              <span className="status-title">{result.hemoglobin_status}</span>
              <span className="risk-badge">{result.risk_level} Risk</span>
            </div>

            {/* NEW: AI Quality & Confidence Metrics */}
            <div className="quality-metrics-container">
              <div className="metric-chip">
                <span className="chip-label">AI Confidence:</span>
                <span className={`chip-value ${result.confidence_score === 'High' ? 'good' : 'bad'}`}>
                  {result.confidence_score}
                </span>
              </div>
              <div className="metric-chip">
                <span className="chip-label">Lighting:</span>
                <span className="chip-value">{result.image_quality ? result.image_quality.lighting : 'Unknown'}</span>
              </div>
            </div>

            <div className="metrics-grid">
              <div className="metric-card">
                <h3>Hb Estimate</h3>
                <p className="metric-value">{result.hgb_estimate} <small>g/dL</small></p>
              </div>
              <div className="metric-card">
                <h3>Erythema Index</h3>
                <p className="metric-value">{result.erythema_index || 'N/A'}</p>
                <small>Redness intensity</small>
              </div>
              <div className="metric-card">
                <h3>Severity</h3>
                <p className="metric-text">{result.severity}</p>
              </div>
            </div>

            {result.processed_image && (
              <div className="heatmap-section">
                <h3>👁️ AI Vision Heatmap</h3>
                <img src={`data:image/jpeg;base64,${result.processed_image}`} alt="AI Analysis" className="processed-image" />
                <p className="citation">Green/Red zones indicate areas analyzed for vascularization.</p>
              </div>
            )}
            <div className="metric">
              <label>Hemoglobin Status</label>
              <span>{result.hemoglobin_status}</span>
            </div>
            <div className="metric">
              <label>Est. Hemoglobin Level</label>
              <span>{result.estimated_hemoglobin} g/dL</span>
            </div>
            <div className="metric">
              <label>Severity</label>
              <span>{result.severity}</span>
            </div>
            <div className="metric">
              <label>Risk Level</label>
              <span style={{ color: getSeverityColor(result.risk_level) }}>
                {result.risk_level}
              </span>
            </div>
          </div>

          <div className="color-analysis">
            <h3>🎨 Color Analysis</h3>
            {result.color_analysis ? (
              <div className="analysis-grid">
                <div>
                  <strong>Red Intensity:</strong> {result.color_analysis.red_intensity}
                </div>
                <div>
                  <strong>Green Intensity:</strong> {result.color_analysis.green_intensity}
                </div>
                <div>
                  <strong>Color Ratio:</strong> {result.color_analysis.color_ratio}
                </div>
              </div>
            ) : <p>Color analysis data unavailable</p>}
          </div>

          <div className="recommendations">
            <h3>💊 Medical Recommendations</h3>
            <ul>
              {result.recommendations && Array.isArray(result.recommendations) ? (
                result.recommendations.map((rec, idx) => (
                  <li key={idx}>✓ {rec}</li>
                ))) : <li>No specific recommendations generated.</li>}
            </ul>
          </div>
          {result.image && (
            <div className="analysis-image">
              <h3>📸 Analyzed Image with Overlay</h3>
              <img src={result.image} alt="Analysis" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AnemiaEyeScanner;
