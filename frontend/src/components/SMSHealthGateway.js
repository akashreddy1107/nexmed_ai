import React, { useState, useEffect, useRef } from 'react';
import smsGateway from '../services/realSmsService';
import './SMSHealthGateway.css';

const SMSHealthGateway = ({ patient }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [status, setStatus] = useState('disconnected');
  const [healthReadings, setHealthReadings] = useState([]);
  const [emergencyMode, setEmergencyMode] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    // Subscribe to real SMS events
    const unsubscribe = smsGateway.onMessage((event) => {
      switch (event.type) {
        case 'CONNECTED':
          setStatus('connected');
          break;
        case 'DISCONNECTED':
          setStatus('disconnected');
          break;
        case 'INCOMING_MESSAGE':
          setMessages(prev => [...prev, event.message]);
          setTimeout(() => scrollToBottom(), 100);
          playNotification();
          break;
        case 'MESSAGE_SENT':
          setMessages(prev => [...prev, {
            id: event.sid,
            from: 'You',
            to: event.to,
            body: event.message,
            timestamp: new Date(),
            type: 'sent'
          }]);
          setTimeout(() => scrollToBottom(), 100);
          break;
        case 'AUTO_RESPONSE':
          setMessages(prev => [...prev, {
            id: `auto_${Date.now()}`,
            from: 'System',
            to: event.to,
            body: event.response,
            timestamp: new Date(),
            type: 'auto'
          }]);
          break;
        case 'HEALTH_READING':
          setHealthReadings(prev => [...prev, event.reading]);
          break;
        case 'EMERGENCY':
          setEmergencyMode(true);
          break;
        case 'ERROR':
          alert(`SMS Error: ${event.error}`);
          break;
        default:
          break;
      }
    });

    // Load conversation history
    if (patient?.phone) {
      loadConversationHistory(patient.phone);
    }

    return () => unsubscribe();
  }, [patient]);

  const loadConversationHistory = async (phone) => {
    const history = await smsGateway.getConversation(phone);
    setMessages(history);
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !patient?.phone) return;

    const result = await smsGateway.sendSMS(
      patient.phone,
      newMessage,
      'manual'
    );

    if (result.success) {
      setNewMessage('');
    }
  };

  const sendAppointmentReminder = async () => {
    await smsGateway.sendAppointmentReminder(patient, {
      date: new Date().toLocaleDateString(),
      time: '10:00 AM',
      location: 'Primary Health Center'
    });
  };

  const sendMedicineReminder = async () => {
    await smsGateway.sendMedicineReminder(patient, {
      name: 'Amlodipine',
      dosage: '5mg',
      time: '8:00 AM'
    });
  };

  const sendHealthTip = async () => {
    const tips = [
      'Drink at least 8 glasses of water daily',
      'Walk for 30 minutes every day',
      'Eat green leafy vegetables for iron',
      'Take medicines at the same time daily',
      'Monitor BP weekly if hypertensive'
    ];
    const randomTip = tips[Math.floor(Math.random() * tips.length)];
    await smsGateway.sendHealthTip(patient, randomTip);
  };

  const triggerEmergency = async () => {
    if (window.confirm('🚨 Send emergency alert to patient and health center?')) {
      await smsGateway.triggerEmergencyProtocol(patient.phone);
      setEmergencyMode(true);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const playNotification = () => {
    const audio = new Audio('/notification.mp3');
    audio.play().catch(e => console.log('Audio play failed:', e));
  };

  const formatTime = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="sms-gateway">
      <div className={`status-bar ${status}`}>
        <span className="status-indicator"></span>
        SMS Gateway: {status === 'connected' ? '🟢 Online' : '🔴 Offline'}
        {emergencyMode && <span className="emergency-badge">🚨 EMERGENCY MODE</span>}
      </div>

      <div className="gateway-container">
        <div className="patient-info-header">
          <div className="patient-avatar">👤</div>
          <div className="patient-details">
            <h3>{patient?.name || 'Unknown Patient'}</h3>
            <p>{patient?.phone || 'No phone number'}</p>
            {patient?.age && <p>Age: {patient.age}</p>}
            {patient?.village && <p>📍 {patient.village}</p>}
          </div>
        </div>

        <div className="chat-area">
          <div className="chat-header">
            <h3>💬 Conversation</h3>
            <div className="chat-actions">
              <button onClick={sendAppointmentReminder} className="action-btn" title="Send Appointment Reminder">
                📅 Appointment
              </button>
              <button onClick={sendMedicineReminder} className="action-btn" title="Send Medicine Reminder">
                💊 Medicine
              </button>
              <button onClick={sendHealthTip} className="action-btn" title="Send Health Tip">
                🌿 Health Tip
              </button>
              <button onClick={triggerEmergency} className="emergency-btn" title="Emergency Alert">
                🚨 Emergency
              </button>
            </div>
          </div>

          <div className="messages-container">
            {messages.length === 0 ? (
              <div className="no-messages">
                <span>💬</span>
                <h3>No messages yet</h3>
                <p>Send a message to start conversation with {patient?.name || 'patient'}</p>
              </div>
            ) : (
              <>
                {messages.map((msg, i) => (
                  <div key={i} className={`message ${msg.type || 'received'}`}>
                    <div className="message-header">
                      <span className="sender">{msg.from === 'You' ? 'You' : 'Patient'}</span>
                      <span className="time">{formatTime(msg.timestamp)}</span>
                    </div>
                    <div className="message-body">{msg.body}</div>
                    {msg.mediaUrl && (
                      <div className="message-media">
                        <a href={msg.mediaUrl} target="_blank" rel="noopener noreferrer">
                          📎 View Media
                        </a>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          <div className="message-input">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Type your message..."
              disabled={status !== 'connected'}
            />
            <button 
              onClick={sendMessage}
              disabled={!newMessage.trim() || status !== 'connected'}
              className="send-btn"
            >
              Send 📤
            </button>
          </div>
        </div>

        <div className="readings-panel">
          <h3>📊 Recent Health Readings</h3>
          <div className="readings-list">
            {healthReadings.length === 0 ? (
              <div className="no-readings">
                <span>📈</span>
                <p>No readings yet</p>
                <small>Patient can SMS BP, sugar, temperature readings</small>
              </div>
            ) : (
              healthReadings.slice(-5).reverse().map((reading, i) => (
                <div key={i} className="reading-item">
                  <span className="reading-icon">
                    {reading.type === 'bp' ? '❤️' : 
                     reading.type === 'glucose' ? '🍬' : 
                     reading.type === 'temperature' ? '🌡️' : '📊'}
                  </span>
                  <div className="reading-details">
                    <span className="reading-type">{reading.type}</span>
                    <span className="reading-value">
                      {reading.type === 'bp' 
                        ? `${reading.value.systolic}/${reading.value.diastolic}`
                        : `${reading.value}${reading.type === 'temperature' ? '°C' : ' mg/dL'}`}
                    </span>
                    <span className="reading-time">{formatTime(reading.timestamp)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SMSHealthGateway;