require('dotenv').config();

// DEBUG: Print what .env loaded
console.log('🔍 ENV CHECK:');
console.log('- TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID ? '✅ Loaded' : '❌ MISSING');
console.log('- TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN ? '✅ Loaded' : '❌ MISSING');
console.log('- TWILIO_PHONE_NUMBER:', process.env.TWILIO_PHONE_NUMBER ? '✅ Loaded' : '❌ MISSING');
console.log('- PORT:', process.env.PORT || '3001 (default)');

const express = require('express');
const twilio = require('twilio');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Get credentials from .env
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;

// DEBUG: Show exact values
console.log('📋 TWILIO_ACCOUNT_SID:', accountSid);
console.log('📋 TWILIO_AUTH_TOKEN length:', authToken ? authToken.length : 0);

// Validate before creating client
if (!accountSid) {
  console.error('❌ TWILIO_ACCOUNT_SID is missing from .env');
  process.exit(1);
}

if (!accountSid.startsWith('AC')) {
  console.error('❌ TWILIO_ACCOUNT_SID must start with "AC". Got:', accountSid);
  process.exit(1);
}

if (!authToken) {
  console.error('❌ TWILIO_AUTH_TOKEN is missing from .env');
  process.exit(1);
}

const client = twilio(accountSid, authToken);
console.log('✅ Twilio client initialized successfully');

// ... rest of your server code (keep everything else the same)

io.on('connection', (socket) => {
  console.log('📱 Frontend connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('❌ Frontend disconnected:', socket.id);
  });
});

app.post('/api/sms/send', async (req, res) => {
  try {
    const { to, from, body } = req.body;
    const message = await client.messages.create({
      body: body,
      from: from,
      to: to
    });
    io.emit('message_status', {
      sid: message.sid,
      status: message.status,
      to: to
    });
    res.json({ success: true, sid: message.sid, status: message.status });
  } catch (error) {
    console.error('SMS send error:', error);
    io.emit('sms_error', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.post('/webhook/sms', (req, res) => {
  const { From, Body, To, MessageSid } = req.body;
  console.log('📨 INCOMING SMS:', { From, Body });
  io.emit('incoming_sms', {
    from: From,
    to: To,
    body: Body,
    sid: MessageSid,
    timestamp: new Date()
  });
  res.send('<Response></Response>');
});

app.get('/api/conversations/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const messages = await client.messages.list({ to: phone, limit: 50 });
    const sentMessages = await client.messages.list({ from: phone, limit: 50 });
    const allMessages = [...messages, ...sentMessages]
      .sort((a, b) => new Date(a.dateSent) - new Date(b.dateSent))
      .map(msg => ({
        id: msg.sid,
        from: msg.from,
        to: msg.to,
        body: msg.body,
        timestamp: msg.dateSent,
        status: msg.status
      }));
    res.json(allMessages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- COUGH-TO-CURE AUDIO ANALYZER: Real-time Respiratory Analysis ---

app.post('/api/cough-analyzer', (req, res) => {
  try {
    const { audioData, duration, frequency } = req.body;

    if (!audioData) {
      return res.status(400).json({ error: 'No audio data provided', status: 'failed' });
    }

    // Convert base64 audio to buffer for analysis
    const buffer = Buffer.from(audioData, 'base64');

    // 1. AUDIO CHARACTERISTICS ANALYSIS
    // Analyze the raw audio buffer for cough patterns
    const audioArray = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.length / 4);

    // 2. CALCULATE ACOUSTIC FEATURES
    const rms = calculateRMS(audioArray);
    const zcr = calculateZeroCrossingRate(audioArray);
    const spectralCentroid = calculateSpectralCharacteristics(audioArray);

    // 3. COUGH PATTERN DETECTION
    const coughPattern = analyzeCoughPattern(rms, zcr, duration || 2000);

    // 4. SEVERITY ASSESSMENT based on refined acoustic features
    // NEW LOGIC: Dynamic Thresholding & Calibration

    // Normalize RMS based on typical recording levels (Auto-calibration simulation)
    // If audio is too quiet, we boost it mathematically for analysis
    let calibratedRMS = rms;
    if (rms < 0.1 && rms > 0.001) {
      calibratedRMS = rms * 3.0; // Boost quiet signals
    }

    let coughType = 'Uncertain';
    let severity = ' Analysis Inconclusive';
    let riskLevel = 'Low';
    let recommendations = ['Retake recording in a quiet environment'];
    let confidence = 'Low';

    // Rule Set v2.0 - More sensitive to variations
    if (calibratedRMS > 0.15) {
      if (zcr > 0.25) {
        // High frequency content = Dry/Wheeze
        coughType = 'DRY / IRRITATIVE COUGH';
        severity = 'Likely viral or allergic origin';
        riskLevel = 'Low-Medium';
        confidence = 'High';
        recommendations = [
          'Hydration & Lozenges',
          'Monitor for fever spikes',
          'Antihistamines if history of allergies'
        ];
      } else if (zcr < 0.15) {
        // Low frequency, high energy = Deep/Wet
        coughType = 'PRODUCTIVE (WET) COUGH';
        severity = 'Potential mucus accumulation';
        riskLevel = 'Medium';
        confidence = 'High';
        recommendations = [
          'Steam inhalation recommended',
          'Postural drainage may help',
          'Consult if sputum is discolored'
        ];
      } else {
        // Mixed features
        coughType = 'MIXED COUGH PATTERN';
        severity = 'General respiratory irritation';
        riskLevel = 'Low';
        confidence = 'Medium';
        recommendations = ['Symptomatic relief', 'Rest'];
      }
    } else {
      // Low energy signal
      coughType = 'WEAK / SUPPRESSED COUGH';
      severity = 'Could be early stage or poor recording';
      riskLevel = 'Low';
      confidence = 'Low';
    }

    // High Risk Override
    if (spectralCentroid > 3500 || (zcr > 0.45 && calibratedRMS > 0.1)) {
      coughType = 'WHEEZING / STRIDOR DETECTED';
      severity = 'Sign of airway narrowing';
      riskLevel = 'High';
      confidence = 'High';
      recommendations = [
        'URGENT: Check Oxygen Saturation',
        'Listen for audible whistling sounds',
        'Seek medical evaluation'
      ];
    }

    // 5. RESPIRATORY CONDITION PREDICTION (Heuristic Probability)
    let predictedCondition = [];
    if (spectralCentroid > 2500) predictedCondition.push('Upper Respiratory Infection');
    if (zcr > 0.35) predictedCondition.push('Possible Asthma/Allergy');
    if (calibratedRMS > 0.4 && zcr < 0.2) predictedCondition.push('Bronchitis Risk');
    if (predictedCondition.length === 0) predictedCondition.push('Common Cold / Normal Variation');

    // 6. SEND RESPONSE with real-time analysis
    res.json({
      status: 'success',
      cough_type: coughType,
      severity_level: severity,
      risk_level: riskLevel,
      confidence_score: confidence, // NEW FIELD
      acoustic_analysis: {
        rms_energy: calibrateRMS(rms), // visual only
        zero_crossing_rate: zcr.toFixed(3),
        spectral_centroid: spectralCentroid.toFixed(1),
        duration_ms: duration || 2000
      },
      pattern_analysis: analyzeCoughPattern(calibratedRMS, zcr, duration),
      predicted_conditions: predictedCondition,
      recommendations: recommendations,
      urgent_action: riskLevel === 'High' || riskLevel === 'Critical'
    });

  } catch (error) {
    console.error('Cough Analysis Error:', error);
    res.status(500).json({ error: error.message, status: 'failed' });
  }
});

// Helper: Visual RMS calibration
function calibrateRMS(val) {
  return (val * 10).toFixed(3); // Scale up for UI display
}

// Helper function: Calculate RMS (Root Mean Square) - sound energy
function calculateRMS(audioArray) {
  let sum = 0;
  for (let i = 0; i < audioArray.length; i++) {
    sum += audioArray[i] * audioArray[i];
  }
  return Math.sqrt(sum / audioArray.length);
}

// Helper function: Zero Crossing Rate - frequency characteristic
function calculateZeroCrossingRate(audioArray) {
  let zeroCrossings = 0;
  for (let i = 0; i < audioArray.length - 1; i++) {
    if ((audioArray[i] > 0 && audioArray[i + 1] < 0) ||
      (audioArray[i] < 0 && audioArray[i + 1] > 0)) {
      zeroCrossings++;
    }
  }
  return zeroCrossings / (audioArray.length - 1);
}

// Helper function: Spectral analysis
function calculateSpectralCharacteristics(audioArray) {
  // Simplified spectral centroid calculation
  let weightedSum = 0;
  let sum = 0;
  for (let i = 0; i < audioArray.length; i++) {
    const magnitude = Math.abs(audioArray[i]);
    weightedSum += i * magnitude;
    sum += magnitude;
  }
  return (weightedSum / (sum + 1)) * 10; // Normalized to approximate Hz range
}

// Helper function: Analyze cough pattern characteristics
function analyzeCoughPattern(rms, zcr, duration) {
  return {
    intensity_level: rms > 0.3 ? 'High' : rms > 0.15 ? 'Medium' : 'Low',
    frequency_content: zcr > 0.3 ? 'High frequency' : 'Low frequency',
    estimated_frequency_hz: Math.round((zcr * 22050) / 2), // Approximate Hz
    burst_detection: rms > 0.4 ? 'Strong Burst' : 'Mild Variation',
    duration_seconds: (duration / 1000).toFixed(1)
  };
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`📨 SMS Gateway Server running on port ${PORT}`);
  console.log(`🌐 WebSocket: ws://localhost:${PORT}`);
  console.log(`📱 Twilio webhook: http://localhost:${PORT}/webhook/sms`);
});