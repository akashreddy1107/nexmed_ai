# Nexus Medical Suite (formerly RuralMediLink)

> **Explainable Multi-Modal AI Framework for Medical Diagnosis**

## 1. Problem Statement
Healthcare AI solutions often fail in resource-constrained hospitals due to data silos, lack of interpretability, and fairness concerns. There is a need for a clinically reliable and explainable AI system that can integrate diverse medical data while adhering to ethical and regulatory requirements.

### Problem Description
Participants must design a multi-modal diagnostic AI framework integrating medical images, EHRs, lab reports, and wearable data.

### Objectives
- **Enable accurate multi-modal medical diagnosis**
- **Ensure model explainability and trust**
- **Detect and mitigate demographic bias**
- **Enable deployment in low-resource settings**

### Constraints
- Limited computational and storage resources
- Regulatory and privacy constraints
- Trade-off between accuracy and interpretability
- Integration with existing clinical workflows

### Expected Deliverables
- Multi-modal AI diagnostic model
- Explainability module (visual/textual)
- Bias and fairness evaluation report
- Deployment feasibility analysis
- Demonstration prototype

---

## 2. System Overview & UI/UX Design
The **Nexus (RuralMediLink)** user interface represents a sophisticated, modern medical application design that simultaneously achieves professional clinical credibility and approachable usability for rural health workers with varying levels of digital literacy.

- **Glassmorphism Design**: The design system implements frosted glass effects, subtle backdrop blurs, and semi-transparent cards with elegant border highlights that create a sense of depth and technological sophistication while maintaining readability in low-light clinic conditions.
- **Adaptive Theme**: The dark and light mode toggle is fully implemented and persistently maintained across session navigation, allowing health workers to adapt the interface to their environment and personal preference.
- **Responsive Layout**: The layout engine successfully reconfigures all interface components across mobile phones, tablets, and desktop displays, ensuring usability on low-cost Android tablets commonly deployed in rural ASHA worker programs.
- **Visual Engagement**: The animated background system generates subtle floating gradient spheres and a moving grid pattern that creates visual interest without distracting from clinical data.
- **Notification Center**: Displays non-intrusive toast alerts that slide in from the screen edge for successful operations, warnings, errors, and informational messages, automatically disappearing after five seconds with distinct color coding for each message type.
- **Real-Time Indicators**: Live indicators feature pulsing badges that clearly communicate real-time connection status, WebSocket health, and active monitoring states.
- **Protocol Compliance**: Status badges for protocol compliance display clear visual indicators with checkmarks for compliant status and warning symbols for non-compliant protocols.
- **Empty States**: Empty states throughout the application feature friendly animations and encouraging messages that guide users to enter data rather than displaying blank screens.
- **Loading States**: Incorporates pulse animations on buttons and skeleton screens that maintain layout stability during asynchronous operations.
- **Navigation**: Tab navigation provides clear, unambiguous switching between the Clinical Intelligence Hub, SMS Health Gateway, and AI Scanners with active state highlighting.

---

## 3. Technical Architecture
Nexus is built as a **Multi-Modal AI System** composed of three interconnected microservices:

### A. Frontend (React.js)
- **Framework**: Create React App (CRA)
- **UI Library**: Custom Glassmorphism CSS (No external UI kits for maximum performance)
- **Features**: Real-time Webcam integration, Audio recording/processing, Socket.IO client.

### B. AI Brain (Python FastAPI) - Port 8000
- **Computer Vision (Anemia Scanner)**:
    - **Algorithm**: Contrast Limited Adaptive Histogram Equalization (CLAHE) for low-light enhancement.
    - **Logic**: Analyzes conjunctiva pallor (Red/Green channel ratios) to estimate Hemoglobin levels.
    - **Outputs**: Erythema Index, Image Quality Score (Blur/Brightness), Heatmap Overlay.
- **Clinical Intelligence Hub**:
    - **Logic**: Deterministic rule-based engine for high reliability.
    - **Features**: 
        - **SIRS Scoring**: Systemic Inflammatory Response Syndrome calculation.
        - **Hypoxia Guard**: SpO2 monitoring and grading.
        - **Risk Engine**: Weighted risk projection engine.
    - **Explainability**: Returns text-based "Feature Stories" explaining *why* a risk was flagged.

### C. Communications Hub (Node.js) - Port 3005
- **Function**: Handles low-bandwidth text communications.
- **Cough Analyzer**: 
    - **Input**: Audio files via WebSocket.
    - **Processing**: Spectral analysis (RMS, Zero-Crossing Rate).
    - **Output**: Respiratory health classification with Confidence Scores.

---

## 4. Key AI Components
1.  **Anemia Eye Scanner**: Uses "Night Vision" technology (CLAHE) to detect anemia in poor lighting. It provides a visual heatmap validation to trust the AI's focus area.
2.  **Cough Audio Analyzer**: Listens to patient coughs and categorizes them (Dry/Wet/Wheezing) to assist in respiratory diagnosis, robust to background noise.
3.  **Clinical Triage Engine**: Validates inputs against medical protocols (e.g., Sepsis criteria) and assigns a Triage Level (1-5) to prioritize patient care.

## 5. How to Run
1.  **Start the System**: Double-click `start_app.bat` (Windows).
    - This launches all 3 servers automatically.
2.  **Manual Start**:
    - **Frontend**: `cd frontend && npm start` (Port 3000)
    - **Python Brain**: `python -m uvicorn backend.main:app --reload --port 8000`
    - **SMS Hub**: `node backend/sms-server.js` (Port 3005)
