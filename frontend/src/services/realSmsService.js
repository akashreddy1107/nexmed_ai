// REAL SMS Gateway Service - Actually sends messages via Twilio
import { io } from 'socket.io-client';
import axios from 'axios';

class RealSMSGateway {
  constructor() {
    this.socket = null;
    this.messageHandlers = [];
    this.patientSubscriptions = new Map();
    this.initWebSocket();
  }

  // Initialize WebSocket for real-time message reception
  initWebSocket() {
    const WS_URL = process.env.REACT_APP_WEBSOCKET_URL || 'ws://localhost:3001';
    this.socket = io(WS_URL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity
    });

    this.socket.on('connect', () => {
      console.log('📱 SMS Gateway Connected - Ready to send/receive messages');
      this.notifyHandlers({ type: 'CONNECTED', message: 'SMS Gateway Online' });
    });

    this.socket.on('disconnect', () => {
      console.log('📱 SMS Gateway Disconnected');
      this.notifyHandlers({ type: 'DISCONNECTED', message: 'SMS Gateway Offline' });
    });

    // REAL INCOMING MESSAGES - From patients via Twilio
    this.socket.on('incoming_sms', (data) => {
      console.log('📨 REAL INCOMING MESSAGE:', data);
      this.processIncomingMessage(data);
    });

    // Message delivery status
    this.socket.on('message_status', (data) => {
      console.log('📬 Message Status Update:', data);
      this.notifyHandlers({ type: 'STATUS_UPDATE', data });
    });

    // Error handling
    this.socket.on('sms_error', (error) => {
      console.error('❌ SMS Error:', error);
      this.notifyHandlers({ type: 'ERROR', error });
    });
  }

  // Process real incoming messages from patients
  processIncomingMessage(data) {
    const { from, body, timestamp, mediaUrl, location } = data;
    
    // Parse patient response
    const message = {
      id: `${timestamp}_${from}`,
      from: from,
      to: process.env.REACT_APP_TWILIO_PHONE_NUMBER,
      body: body,
      timestamp: new Date(timestamp),
      type: this.getMessageType(body),
      mediaUrl: mediaUrl,
      location: location,
      read: false
    };

    // Auto-respond based on message content
    this.autoRespond(message);

    // Notify UI
    this.notifyHandlers({ type: 'INCOMING_MESSAGE', message });
    
    // Update patient conversation
    this.updatePatientConversation(from, message);
  }

  // Get message type based on content
  getMessageType(body) {
    const text = body.toLowerCase().trim();
    if (text === 'c' || text.includes('confirm')) return 'appointment_confirmation';
    if (text === 'r' || text.includes('reschedule')) return 'appointment_reschedule';
    if (text === 'done' || text.includes('taken')) return 'medication_confirmation';
    if (text === 'view' || text.includes('report')) return 'report_request';
    if (text.includes('help') || text.includes('emergency') || text === '911') return 'emergency';
    if (text.includes('bp') || text.includes('blood pressure')) return 'health_reading_bp';
    if (text.includes('sugar') || text.includes('glucose')) return 'health_reading_sugar';
    if (text.includes('temp') || text.includes('fever')) return 'health_reading_temp';
    return 'general';
  }

  // Auto-responder for common queries
  autoRespond(message) {
    const response = this.generateResponse(message.body);
    if (response) {
      // Send auto-response immediately
      this.sendSMS(message.from, response, 'auto');
      
      // Log auto-response
      this.notifyHandlers({
        type: 'AUTO_RESPONSE',
        to: message.from,
        response: response
      });
    }
  }

  // Generate intelligent responses based on message content
  generateResponse(messageText) {
    const text = messageText.toLowerCase().trim();
    
    // Appointment confirmation
    if (text === 'c' || text.includes('confirm')) {
      return '✅ Your appointment is confirmed. We will send a reminder 1 hour before.';
    }
    
    // Reschedule
    if (text === 'r' || text.includes('reschedule')) {
      return '📅 Please reply with your preferred date (DD/MM) and time. Example: 25/12 10AM';
    }
    
    // Medicine confirmation
    if (text === 'done' || text.includes('taken')) {
      return '👍 Thank you for confirming. Your adherence is being recorded.';
    }
    
    // Request report
    if (text === 'view' || text.includes('report')) {
      return '📄 Your latest report will be sent via SMS shortly. Please confirm your identity:\n1. Date of birth (DD/MM/YYYY)\n2. PIN code';
    }
    
    // Emergency
    if (text.includes('help') || text.includes('emergency') || text === '911') {
      this.triggerEmergencyProtocol(messageText);
      return '🚨 EMERGENCY ALERT RECEIVED. Help is being dispatched. Stay on the line.';
    }
    
    // Blood pressure reading
    if (text.includes('bp') || text.includes('blood pressure')) {
      const bp = this.extractBPReading(text);
      if (bp) {
        this.saveHealthReading(messageText, 'bp', bp);
        return this.getBPAdvice(bp);
      }
    }
    
    // Sugar reading
    if (text.includes('sugar') || text.includes('glucose') || text.includes('diabetes')) {
      const sugar = this.extractSugarReading(text);
      if (sugar) {
        this.saveHealthReading(messageText, 'glucose', sugar);
        return this.getSugarAdvice(sugar);
      }
    }
    
    // Temperature reading
    if (text.includes('temp') || text.includes('fever')) {
      const temp = this.extractTemperature(text);
      if (temp) {
        this.saveHealthReading(messageText, 'temperature', temp);
        return this.getTemperatureAdvice(temp);
      }
    }
    
    // No auto-response needed
    return null;
  }

  // Extract BP from text like "120/80" or "bp 130/90"
  extractBPReading(text) {
    const match = text.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (match) {
      return { systolic: parseInt(match[1]), diastolic: parseInt(match[2]) };
    }
    return null;
  }

  // Extract sugar reading
  extractSugarReading(text) {
    const match = text.match(/(\d{2,3})\s*(mg\/dl|mg)?/i);
    return match ? parseInt(match[1]) : null;
  }

  // Extract temperature
  extractTemperature(text) {
    const match = text.match(/(\d{2,3}(\.\d)?)\s*(c|f)?/i);
    return match ? parseFloat(match[1]) : null;
  }

  // Get advice based on BP reading
  getBPAdvice(bp) {
    if (bp.systolic > 180 || bp.diastolic > 110) {
      return '🚨 CRITICAL: Very high BP. Please visit nearest PHC immediately.';
    }
    if (bp.systolic > 140 || bp.diastolic > 90) {
      return '⚠️ High BP detected. Please take prescribed medicine and rest.';
    }
    if (bp.systolic < 90 || bp.diastolic < 60) {
      return '⚠️ Low BP detected. Drink water and eat something salty.';
    }
    return '✅ BP is normal. Keep up the good work!';
  }

  // Get advice based on sugar reading
  getSugarAdvice(sugar) {
    if (sugar > 300) {
      return '🚨 CRITICAL: Very high blood sugar. Visit hospital immediately.';
    }
    if (sugar > 180) {
      return '⚠️ High blood sugar. Take insulin as prescribed.';
    }
    if (sugar < 70) {
      return '⚠️ Low blood sugar. Eat 15g carbs immediately.';
    }
    return '✅ Blood sugar is well controlled.';
  }

  // Get advice based on temperature
  getTemperatureAdvice(temp) {
    if (temp > 103) {
      return '🚨 High fever. Please visit doctor today.';
    }
    if (temp > 100) {
      return '⚠️ You have fever. Take paracetamol and rest.';
    }
    return '✅ Temperature is normal.';
  }

  // Save health reading to patient record
  saveHealthReading(phone, type, value) {
    this.notifyHandlers({
      type: 'HEALTH_READING',
      phone,
      reading: { type, value, timestamp: new Date() }
    });
  }

  // Trigger emergency protocol
  triggerEmergencyProtocol(patientPhone) {
    // Notify emergency contacts
    this.notifyEmergencyContacts(patientPhone);
    
    // Alert nearest health center
    this.alertHealthCenter(patientPhone);
    
    // Log emergency
    this.notifyHandlers({
      type: 'EMERGENCY',
      phone: patientPhone,
      timestamp: new Date()
    });
  }

  // REAL SMS SENDING FUNCTION
  async sendSMS(to, message, type = 'manual') {
    try {
      const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await axios.post(`${API_URL}/sms/send`, {
        to: this.formatPhoneNumber(to),
        from: process.env.REACT_APP_TWILIO_PHONE_NUMBER,
        body: message,
        type: type
      });

      console.log('✅ SMS Sent Successfully:', response.data);
      
      // Notify UI
      this.notifyHandlers({
        type: 'MESSAGE_SENT',
        to: to,
        message: message,
        sid: response.data.sid,
        status: response.data.status
      });

      return {
        success: true,
        sid: response.data.sid,
        status: response.data.status
      };

    } catch (error) {
      console.error('❌ Failed to send SMS:', error);
      
      this.notifyHandlers({
        type: 'SEND_FAILED',
        to: to,
        error: error.message
      });

      return {
        success: false,
        error: error.message
      };
    }
  }

  // Send WhatsApp message (better for rich media)
  async sendWhatsApp(to, message, mediaUrl = null) {
    try {
      const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      
      const response = await axios.post(`${API_URL}/whatsapp/send`, {
        to: this.formatPhoneNumber(to),
        from: `whatsapp:${process.env.REACT_APP_TWILIO_WHATSAPP_NUMBER}`,
        body: message,
        mediaUrl: mediaUrl
      });

      console.log('✅ WhatsApp Sent:', response.data);
      
      return {
        success: true,
        sid: response.data.sid
      };

    } catch (error) {
      console.error('❌ WhatsApp send failed:', error);
      return { success: false };
    }
  }

  // Send appointment reminder
  async sendAppointmentReminder(patient, appointment) {
    const message = `🏥 Reminder: You have an appointment at ${appointment.time} on ${appointment.date} at ${appointment.location}.
    
Reply:
C - Confirm
R - Reschedule
? - Help`;

    return this.sendSMS(patient.phone, message, 'appointment');
  }

  // Send medicine reminder
  async sendMedicineReminder(patient, medicine) {
    const message = `💊 Medicine Reminder: Take ${medicine.name} ${medicine.dosage} at ${medicine.time}.

After taking, reply: DONE`;

    return this.sendSMS(patient.phone, message, 'medicine');
  }

  // Send lab report
  async sendLabReport(patient, report) {
    const message = `📄 Lab Report Ready: ${report.testName}
Date: ${report.date}

Key Results:
${report.summary}

Reply VIEW to get full report via SMS`;

    return this.sendSMS(patient.phone, message, 'report');
  }

  // Send health tip
  async sendHealthTip(patient, tip) {
    const message = `🌿 Health Tip: ${tip}

Reply STOP to unsubscribe from tips.`;

    return this.sendSMS(patient.phone, message, 'tip');
  }

  // Send emergency alert
  async sendEmergencyAlert(patient, emergencyContact, details) {
    const message = `🚨 EMERGENCY ALERT for ${patient.name}
Location: ${details.location || 'Unknown'}
Condition: ${details.condition}

Please contact immediately.`;

    return this.sendSMS(emergencyContact.phone, message, 'emergency');
  }

  // Send bulk SMS to village/community
  async sendBulkSMS(phoneNumbers, message, campaign) {
    const results = [];
    for (const phone of phoneNumbers) {
      const result = await this.sendSMS(phone, message, 'bulk');
      results.push(result);
      // Rate limiting - 1 message per second
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    return results;
  }

  // Format phone number for Twilio
  formatPhoneNumber(number) {
    let clean = number.replace(/\D/g, '');
    if (clean.length === 10) {
      return `+91${clean}`; // India
    }
    if (clean.length === 11 && clean.startsWith('0')) {
      return `+91${clean.substring(1)}`;
    }
    if (!clean.startsWith('+')) {
      return `+${clean}`;
    }
    return clean;
  }

  // Subscribe to SMS events
  onMessage(callback) {
    this.messageHandlers.push(callback);
    return () => {
      this.messageHandlers = this.messageHandlers.filter(cb => cb !== callback);
    };
  }

  // Notify all handlers
  notifyHandlers(data) {
    this.messageHandlers.forEach(callback => callback(data));
  }

  // Get conversation history
  async getConversation(phoneNumber) {
    try {
      const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
      const response = await axios.get(`${API_URL}/conversations/${this.formatPhoneNumber(phoneNumber)}`);
      return response.data;
    } catch (error) {
      console.error('Failed to fetch conversation:', error);
      return [];
    }
  }

  // Update patient conversation
  updatePatientConversation(phone, message) {
    this.notifyHandlers({
      type: 'CONVERSATION_UPDATE',
      phone: phone,
      message: message
    });
  }

  // Notify emergency contacts
  async notifyEmergencyContacts(patientPhone) {
    // This would fetch emergency contacts from your database
    const emergencyContacts = [
      { name: 'Spouse', phone: '+91XXXXXXXXXX' },
      { name: 'ASHA Worker', phone: '+91XXXXXXXXXX' }
    ];

    for (const contact of emergencyContacts) {
      await this.sendSMS(
        contact.phone,
        `🚨 EMERGENCY: Patient ${patientPhone} needs immediate assistance. Please contact them.`,
        'emergency'
      );
    }
  }

  // Alert nearest health center
  async alertHealthCenter(patientPhone) {
    // This would get nearest PHC from your database
    await this.sendSMS(
      '+91XXXXXXXXXX', // PHC number
      `🚨 Emergency patient nearby: ${patientPhone}. Prepare for arrival.`,
      'emergency'
    );
  }
}

// Create singleton instance
const smsGateway = new RealSMSGateway();
export default smsGateway;