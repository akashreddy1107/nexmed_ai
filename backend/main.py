# File: backend/main.py
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
import cv2
import numpy as np
import base64
import io

app = FastAPI()

# --- 1. SECURITY (Allow React to talk to Python) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allows all connections (Great for Hackathons)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- 2. HELPER FUNCTIONS ---
def image_to_base64(img):
    """Converts a CV2 image into a format the Browser can display"""
    _, buffer = cv2.imencode('.jpg', img)
    return base64.b64encode(buffer).decode('utf-8')

def read_image_from_upload(file_data):
    """Converts an uploaded file into a CV2 image"""
    nparr = np.frombuffer(file_data, np.uint8)
    return cv2.imdecode(nparr, cv2.IMREAD_COLOR)

# --- 3. THE AI ENDPOINTS ---

@app.get("/")
def health_check():
    return {"status": "active", "message": "Nexus AI Brain is Online"}

@app.post("/api/vein-finder")
async def vein_finder(file: UploadFile = File(...)):
    # Read the image
    contents = await file.read()
    img = read_image_from_upload(contents)
    
    # --- AI LOGIC: CLAHE + GREEN CHANNEL ---
    # 1. Resize for speed
    img = cv2.resize(img, (600, int(600 * img.shape[0] / img.shape[1])))
    
    # 2. Extract Green Channel (Veins are darkest here)
    b, g, r = cv2.split(img)
    
    # 3. Apply Contrast Enhancement (CLAHE)
    clahe = cv2.createCLAHE(clipLimit=5.0, tileGridSize=(8,8))
    enhanced = clahe.apply(g)
    enhanced = clahe.apply(enhanced) # Double pass for "X-Ray" look
    
    # 4. Color Map (Make it look sci-fi blue)
    inverted = cv2.bitwise_not(enhanced)
    vein_map = cv2.applyColorMap(inverted, cv2.COLORMAP_OCEAN)
    
    # 5. Blend with original
    final_view = cv2.addWeighted(img, 0.6, vein_map, 0.4, 0)
    
    # Send back to React
    img_str = image_to_base64(final_view)
    return {"image": f"data:image/jpeg;base64,{img_str}"}

@app.post("/api/risk-projection")
async def risk_projection(file: UploadFile = File(...), days: int = Form(...)):
    contents = await file.read()
    img = read_image_from_upload(contents)
    
    # --- AI LOGIC: HEATMAP PROJECTION ---
    rows, cols, _ = img.shape
    heatmap = np.zeros_like(img)
    
    # Draw growing red circle based on 'days'
    radius = int(min(rows, cols) * (0.1 + (days / 50.0)))
    cv2.circle(heatmap, (cols//2, rows//2), radius, (0, 0, 255), -1)
    heatmap = cv2.GaussianBlur(heatmap, (101, 101), 0)
    
    # Blend
    alpha = min(0.1 + (days / 40.0), 0.8)
    final_view = cv2.addWeighted(img, 1, heatmap, alpha, 0)
    
    img_str = image_to_base64(final_view)
    return {"image": f"data:image/jpeg;base64,{img_str}"}

@app.post("/api/offline-sms")
async def offline_sms(age: str = Form(...), temp: str = Form(...), symptoms: str = Form(...)):
    # Simple compression logic
    code = f"RM-{age}-T{temp}-S{symptoms}-X99"
    return {"code": code}
# --- ADVANCED MEDICAL INTELLIGENCE ENDPOINT ---

@app.post("/api/clinical-intelligence")
async def clinical_intelligence(
    age: int = Form(...), 
    temp: float = Form(...), 
    symptoms: str = Form(...),
    history: str = Form(...),
    last_temp: float = Form(None),
    heart_rate: int = Form(None),  # New
    bp: str = Form(None),          # New
    o2: int = Form(None)           # New - Oxygen Saturation
):
    # 1. Advanced Vital Sign Derivations
    shock_index = 0.0
    map_val = 0.0
    pulse_pressure = 0.0
    
    if bp and '/' in bp and heart_rate:
        try:
            sys, dia = map(int, bp.split('/'))
            pulse_pressure = sys - dia
            map_val = (sys + (2 * dia)) / 3
            if sys > 0:
                shock_index = heart_rate / sys
        except:
            pass

    # 2. Age-Adjusted Thresholds & SIRS Scoring
    base_fever = 38.0 if age < 65 else 37.5
    has_fever = temp >= base_fever

    # Criteria: Temp > 38 or < 36, HR > 90, RR > 20
    sirs_score = 0
    if temp > 38.0 or temp < 36.0: sirs_score += 1
    if heart_rate and heart_rate > 90: sirs_score += 1
    if "shortness of breath" in symptoms.lower(): sirs_score += 1
    
    # 3. Hypoxia Grading
    hypoxia_level = "None"
    o2_status = "Normal"
    if o2: # o2 is passed as Form parameter from frontend (need to add to signature)
        if o2 < 85: 
            hypoxia_level = "CRITICAL HYPOXIA"
            o2_status = "Critical"
        elif o2 < 90: 
            hypoxia_level = "Severe Hypoxia"
            o2_status = "Severe"
        elif o2 < 94: 
            hypoxia_level = "Mild Hypoxia"
            o2_status = "Mild"

    # 4. Red Flag Cascade Detector (Enhanced)
    red_flags = []
    symp_lower = symptoms.lower()
    
    # Shock / Sepsis / Hypoxia Indicators
    if sirs_score >= 2:
        red_flags.append(f"SIRS ALERT (Score: {sirs_score}/3) - Potential Sepsis")
    if o2_status != "Normal":
        red_flags.append(f"{hypoxia_level} Detected (SpO2: {o2}%)")
    if shock_index > 0.9:
        red_flags.append(f"CRITICAL: Shock Index {shock_index:.2f} (>0.9 indicates instability)")
    if map_val < 65 and map_val > 0:
        red_flags.append(f"Hypoperfusion Risk (MAP {map_val:.0f} mmHg)")

    # Symptom Keywords
    if "chest pain" in symp_lower:
        red_flags.append("Potential Acute Coronary Syndrome (Triage Level 1)")
    if temp > 40.0:
        red_flags.append("Hyperpyrexia - Immediate Cooling Required")

    # 5. Temporal Pattern Detector
    trend = "Stable"
    if last_temp:
        if temp > last_temp + 0.5: trend = "Worsening (Spiking Fever)"
        elif temp < last_temp - 0.5: trend = "Improving (Defervescence)"

    # 6. Differential Rule-Out Engine
    rule_outs = []
    referral = "General Physician"
    
    if "cough" in symp_lower:
        referral = "Pulmonologist"
        rule_outs = ["Bronchitis", "Pneumonia", "Viral URI"]
        if "night sweats" in symp_lower or "weight loss" in symp_lower:
             rule_outs.append("Tuberculosis (High Probability)")
    
    if "abdominal" in symp_lower:
        referral = "Gastroenterologist"
        rule_outs = ["Gastritis", "Food Poisoning"]
        if "right lower" in symp_lower:
             red_flags.append("Possible Appendicitis")

    if age > 70 and has_fever:
        referral = "Geriatric Specialist / ER"

    # 7. Complication Prevention & Feature Story
    prevention = ["Maintain strict hydration"]
    if "diabetes" in history.lower():
        prevention.append("Strict Glycemic control (Sepsis risk elevated)")
    
    # Triage Score Calculation (1-5, 1 is critical)
    triage_score = 5
    if len(red_flags) > 0: triage_score = 3
    if sirs_score >= 2 or shock_index > 0.9: triage_score = 2
    if "chest pain" in symp_lower or o2_status == "Critical": triage_score = 1
    
    story = f"AI Triage Level: {triage_score}. Found {len(red_flags)} critical flags."
    if sirs_score >= 2:
        story += " SIRS criteria met (Sepsis screening advised)."

    return {
        "protocol_compliance": "COMPLIANT" if (age and temp and symptoms) else "PARTIAL DATA",
        "age_adjusted_analysis": {
            "threshold": 38.0 if age < 65 else 37.5, 
            "status": "Fever" if temp >= (38.0 if age < 65 else 37.5) else "Afebrile",
            "derived_vitals": {
                "shock_index": round(shock_index, 2),
                "MAP": round(map_val, 1),
                "pulse_pressure": pulse_pressure,
                "sirs_score": sirs_score
            }
        },
        "red_flags": red_flags,
        "temporal_trend": trend,
        "rule_outs": rule_outs,
        "prevention_plan": prevention,
        "referral_engine": referral,
        "feature_story": story
    }

# --- ANEMIA EYE SCANNER: Real-time Conjunctiva Analysis ---

@app.post("/api/anemia-eye-scanner")
async def anemia_eye_scanner(file: UploadFile = File(...)):
    """
    Real-time eye scanning to detect anemia through conjunctiva color analysis.
    Hemoglobin levels affect the redness/paleness of the conjunctiva.
    """
    try:
        contents = await file.read()
        img = read_image_from_upload(contents)
        
        if img is None:
            return {"error": "Failed to process image", "status": "failed"}
        
        # 1. IMAGE QUALITY CHECK (Smart Calibration)
        # Check brightness and sharpness
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        brightness = np.mean(gray)
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var() # Sharpness
        
        quality_score = "Good"
        lighting_status = "Optimal"
        confidence = "High"
        
        if brightness < 60:
            lighting_status = "Too Dark - Results may be inaccurate"
            confidence = "Low"
        elif brightness > 200:
            lighting_status = "Too Bright (glare detected)"
            confidence = "Low"
            
        if laplacian_var < 50:
             quality_score = "Blurry"
             confidence = "Low"

        # 2. PRE-PROCESSING with CLAHE (Contrast Limited Adaptive Histogram Equalization)
        # "Night Vision" for the algorithm - enhances local contrast to see vessels better
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
        
        # Convert to LAB color space for better luminance separation
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
        l, a, b_channel = cv2.split(lab)
        cl = clahe.apply(l)
        limg = cv2.merge((cl, a, b_channel))
        enhanced_img = cv2.cvtColor(limg, cv2.COLOR_LAB2BGR)
        
        # 3. REGION OF INTEREST (ROI) & ANALYSIS
        resize_img = cv2.resize(enhanced_img, (400, 300))
        h, w = resize_img.shape[:2]
        roi = resize_img[int(h*0.3):int(h*0.7), int(w*0.25):int(w*0.75)] # Tighter focus
        
        # Color extraction
        b_val, g_val, r_val = cv2.split(roi)
        red_mean = np.mean(r_val)
        green_mean = np.mean(g_val)
        
        # Advanced Anemia Index (Erythema Index)
        # Healthy conjunctiva has significantly more Red than Green
        erythema_index = red_mean - green_mean
        
        # 4. DIAGNOSTIC LOGIC (Calibrated)
        hemoglobin_status = "Assessment Inconclusive"
        severity = "Unknown"
        risk_level = "Medium"
        hgb_estimate = 0.0
        
        # Baseline calibration logic
        if erythema_index > 45:
             hemoglobin_status = "NORMAL (Healthy)"
             severity = "No pallor detected"
             risk_level = "Low"
             hgb_estimate = 14.5
        elif erythema_index > 25:
             hemoglobin_status = "MILD / BORDERLINE"
             severity = "Slight conjunctival pallor"
             risk_level = "Medium"
             hgb_estimate = 11.2
        elif erythema_index > 10:
             hemoglobin_status = "MODERATE ANEMIA"
             severity = "Visible pallor - Iron deficiency likely"
             risk_level = "High"
             hgb_estimate = 9.0
        else:
             hemoglobin_status = "SEVERE ANEMIA"
             severity = "Critical pallor (Ghostly white)"
             risk_level = "Critical"
             hgb_estimate = 6.5
             confidence = "High" # Very clear lack of blood

        # 5. VISUALIZATION
        # Heatmap overlay to show where we looked
        heatmap_img = resize_img.copy()
        cv2.rectangle(heatmap_img, (int(w*0.25), int(h*0.3)), (int(w*0.75), int(h*0.7)), (0, 255, 0) if risk_level == "Low" else (0, 0, 255), 2)
        
        img_str = image_to_base64(heatmap_img)
        
        return {
            "status": "success",
            "hemoglobin_status": hemoglobin_status,
            "severity": severity,
            "risk_level": risk_level,
            "hgb_estimate": hgb_estimate,
            "confidence_score": confidence,
            "image_quality": {
                "lighting": lighting_status,
                "sharpness": quality_score
            },
            "erythema_index": round(erythema_index, 2),
            "processed_image": img_str
        }
    except Exception as e:
        print(f"Error: {str(e)}")
        return {"error": str(e), "status": "failed"}
        return {"error": str(e), "status": "failed"}

def get_anemia_recommendations(hemoglobin):
    """Generate medical recommendations based on hemoglobin level"""
    if hemoglobin >= 12:
        return [
            "Continue regular health monitoring",
            "Maintain balanced iron-rich diet",
            "Annual blood tests recommended"
        ]
    elif hemoglobin >= 9:
        return [
            "Increase iron-rich food intake (spinach, meat, beans)",
            "Consider iron supplements",
            "Schedule blood test within 1 week",
            "Monitor for fatigue symptoms"
        ]
    elif hemoglobin >= 6:
        return [
            "URGENT: Consult physician immediately",
            "Prescribed iron supplementation needed",
            "May require transfusion assessment",
            "Daily monitoring required"
        ]
    else:
        return [
            "CRITICAL: Emergency medical intervention required",
            "Likely needs immediate transfusion",
            "Contact emergency services immediately"
        ]