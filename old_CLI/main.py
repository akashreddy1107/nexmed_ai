import cv2
import numpy as np
import time
import random
import os

# --- HELPER FUNCTIONS ---
def clear_screen():
    os.system('cls' if os.name == 'nt' else 'clear')

def create_dummy_image(text="Demo Image"):
    """Creates a black image with text if user has no X-ray"""
    img = np.zeros((500, 500, 3), dtype=np.uint8)
    cv2.putText(img, text, (50, 250), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
    return img

def print_banner():
    clear_screen()
    print("="*60)
    print("   🏥  RURAL MEDI-LINK  |  DIAGNOSTIC TERMINAL v1.0")
    print("="*60)
    print("   [1] 📉 Visual Risk Projection (Project Disease Spread)")
    print("   [2] 📡 Offline SMS Generator (No Internet Mode)")
    print("   [3] 🎤 Cough-to-Code Analysis (Audio Biomarker)")
    print("   [4] 💉 AR Vein Finder (Contrast Enhancement)")
    print("   [Q] Quit")
    print("-" * 60)

# --- FEATURE 1: VISUAL RISK PROJECTION ---
def visual_risk_projection():
    print("\n>> [MODULE LOADED]: Visual Risk Projector")
    path = input(">> Enter X-Ray filename (or press Enter for Demo): ")
    
    if path and os.path.exists(path):
        img = cv2.imread(path)
    else:
        print(">> No file found. Generating Demo X-Ray...")
        img = create_dummy_image("Patient Lung Scan")
        # Add some noise to simulate X-ray texture
        noise = np.random.normal(0, 25, img.shape).astype(np.uint8)
        img = cv2.add(img, noise)

    print(">> Simulating 30-Day Infection Spread...")
    time.sleep(1)

    # Image Processing: Create Red Heatmap
    rows, cols, _ = img.shape
    heatmap = np.zeros_like(img)
    # Draw a growing red circle in the center
    cv2.circle(heatmap, (cols//2, rows//2), int(cols*0.3), (0, 0, 255), -1)
    heatmap = cv2.GaussianBlur(heatmap, (101, 101), 0) # Blur for "glow" effect
    
    # Blend: 70% Original + 30% Red
    projected = cv2.addWeighted(img, 0.7, heatmap, 0.3, 0)

    # Show Side-by-Side
    combined = np.hstack((img, projected))
    
    print("\n✅ Projection Complete. Check the popup window.")
    print("   (Press any key on the window to close it)")
    
    cv2.imshow("Left: Current State | Right: 30-Day Risk Projection", combined)
    cv2.waitKey(0)
    cv2.destroyAllWindows()

# --- FEATURE 2: OFFLINE SMS ---
def offline_sms():
    print("\n>> [MODULE LOADED]: Offline SMS Protocol")
    print(">> Internet Connection: FAILED. Switching to SMS Mode.")
    
    age = input("   Patient Age: ")
    temp = float(input("   Temp (C): "))
    symp_count = input("   Number of Symptoms: ")
    
    # Logic
    risk = "HIGH" if temp > 38 else "LOW"
    code = f"RM-{age}-T{int(temp)}-S{symp_count}-{risk}"
    
    print("\n" + "#"*40)
    print(f" 📨 GENERATED SMS CODE:  {code}")
    print(f" 🎯 SEND TO:             555-0199")
    print("#"*40)
    input("\nPress Enter to return to menu...")

# --- FEATURE 3: COUGH ANALYSIS ---
def cough_analysis():
    print("\n>> [MODULE LOADED]: Cough-to-Code Audio Analyzer")
    input(">> Press Enter to START recording (Simulation)...")
    
    print("   🎤 Recording...", end="", flush=True)
    for i in range(3):
        time.sleep(0.5)
        print(".", end="", flush=True)
    print(" DONE.")
    
    print(">> Extracting MFCC Audio Features...")
    time.sleep(1)
    
    # Simulation Logic
    is_wet = random.choice([True, False])
    diag = "WET / PRODUCTIVE" if is_wet else "DRY / NON-PRODUCTIVE"
    conf = random.randint(75, 99)
    
    print("\n" + "-"*30)
    print(f" 🔍 DIAGNOSIS: {diag}")
    print(f" 📊 CONFIDENCE: {conf}%")
    if is_wet:
        print(" ⚠️ NOTE: Wet coughs may indicate pneumonia fluid.")
    else:
        print(" ℹ️ NOTE: Dry coughs often viral or allergic.")
    print("-" * 30)
    input("\nPress Enter to return to menu...")

# --- FEATURE 4: AR VEIN FINDER (IMPROVED) ---
def ar_vein_finder():
    print("\n>> [MODULE LOADED]: AR Vein Finder (High Contrast Mode)")
    path = input(">> Enter Hand Image filename (or press Enter for Demo): ")
    
    if path and os.path.exists(path):
        img = cv2.imread(path)
    else:
        print(">> No file found. Generating Demo Hand Image...")
        img = create_dummy_image("Hand Image Demo")

    # --- IMPROVED ALGORITHM ---
    # 1. Resize for speed & consistency
    img = cv2.resize(img, (600, int(600 * img.shape[0] / img.shape[1])))

    # 2. Extract Green Channel (Veins are darkest in green light)
    b, g, r = cv2.split(img)

    # 3. Aggressive Contrast Enhancement (CLAHE)
    # We apply it TWICE to force faint lines to appear
    clahe = cv2.createCLAHE(clipLimit=5.0, tileGridSize=(8,8))
    enhanced = clahe.apply(g)
    enhanced = clahe.apply(enhanced) # Double pass for "X-Ray" look

    # 4. Invert: Make dark veins look like bright glowing tubes
    inverted = cv2.bitwise_not(enhanced)

    # 5. Apply a "Medical" Colormap (Ocean or Bone style)
    # This turns the black/white image into a cool blue/cyan heatmap
    vein_map = cv2.applyColorMap(inverted, cv2.COLORMAP_OCEAN)

    # 6. Blend: Overlay the glowing veins onto the original hand
    # 60% Original Image + 40% Glowing Vein Map
    final_view = cv2.addWeighted(img, 0.6, vein_map, 0.4, 0)

    # Show Results
    print("\n✅ Vein Enhancement Complete.")
    print("   (Press any key on the window to close it)")
    
    cv2.imshow("Original vs. AR Vein Mode", np.hstack((img, final_view)))
    cv2.waitKey(0)
    cv2.destroyAllWindows()

# --- MAIN LOOP ---
def main():
    while True:
        print_banner()
        choice = input(">> Select Option: ").lower()
        
        if choice == '1':
            visual_risk_projection()
        elif choice == '2':
            offline_sms()
        elif choice == '3':
            cough_analysis()
        elif choice == '4':
            ar_vein_finder()
        elif choice == 'q':
            print("Exiting system...")
            break
        else:
            input("Invalid choice. Press Enter...")

if __name__ == "__main__":
    main()