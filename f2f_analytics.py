import json
from typing import List, Dict, Any

def calculate_f2f_index(transcript: List[Dict[str, str]], emotion_logs: List[Dict[str, Any]]) -> str:
    """
    Combines voice conversation transcripts and 5-second interval facial emotion logs 
    to calculate a comprehensive Face-to-Face Customer Service Index (0-100).
    """
    base_score = 100
    penalties = []
    recommendations = []

    # Safe checks for empty logs
    if not emotion_logs:
        return json.dumps({"error": "No emotion logs provided."}, indent=4)

    # ==========================================
    # 1. Evaluate Greeting Phase
    # ==========================================
    # Extract emotions from the first 2 intervals (~10 seconds)
    greeting_emotions = [log.get('dominant_emotion') for log in emotion_logs[:2]]
    
    if 'happy' not in greeting_emotions:
        base_score -= 15
        penalties.append("Salomlashish bosqichida jilmayish kuzatilmadi (Yuz ifodasi neytral yoki sovuq).")
        recommendations.append("Mijoz bilan birinchi muloqotda doimo tabassum qiling. Bu ijobiy va iliq taassurot qoldirishning eng muhim qadamidir.")

    # ==========================================
    # 2. Evaluate Closing Phase
    # ==========================================
    # Extract emotions from the last 2 intervals
    closing_emotions = [log.get('dominant_emotion') for log in emotion_logs[-2:]] if len(emotion_logs) >= 2 else []
    
    if closing_emotions and 'happy' not in closing_emotions:
        base_score -= 10
        penalties.append("Xayrlashish bosqichida tabassum qilinmadi.")
        recommendations.append("Suhbat yakunida ham mijozga tabassum bilan yuzlaning. Bu mijozning keyingi safar ham aynan sizning bankka kelishiga sabab bo'ladi.")

    # ==========================================
    # 3. Evaluate Objection Handling (Client Angry)
    # ==========================================
    # Detect if the client expressed anger, frustration, or objections based on text keywords
    objection_keywords = ["qimmat", "nega", "yomon", "bo'lmaydi", "noroziman", "kutib qoldim"]
    client_was_angry = any(
        any(word in msg.get('text', '').lower() for word in objection_keywords)
        for msg in transcript if msg.get('speaker') == 'client'
    )
    
    employee_stressed = False

    if client_was_angry:
        # Check if the intern mirrored the negative emotion instead of staying professional
        employee_stressed = any(log.get('dominant_emotion') in ['angry', 'sad/stressed'] for log in emotion_logs)
        
        if employee_stressed:
            base_score -= 25
            penalties.append("Mijoz e'tiroz bildirgan vaqtda yuz ifodangizda stress yoki e'tiroz (negativ holat) kuzatildi.")
            recommendations.append("Mijoz asabiylashgan yoki shikoyat qilgan paytda xotirjamlikni saqlang. Emotsiyalarga berilmang va empatiya (tushunish) bilan yondashing.")
        else:
            # Bonus points for maintaining a professional posture during stress
            base_score += 5
            recommendations.append("Ajoyib natija! Mijozning asabiylashishiga va e'tirozlariga qaramay, siz butun suhbat davomida professionallik va xotirjamlikni saqlab qoldingiz.")

    # ==========================================
    # Final Calculation & JSON Structuring
    # ==========================================
    final_score = max(0, min(100, base_score))

    report = {
        "report_type": "Face-to-Face Customer Service Index",
        "final_score": final_score,
        "metrics": {
            "greeting_smile_detected": 'happy' in greeting_emotions,
            "closing_smile_detected": 'happy' in closing_emotions if closing_emotions else False,
            "maintained_composure_under_stress": not employee_stressed if client_was_angry else "N/A (No major objections)"
        },
        "feedback_uz": {
            "penalties": penalties,
            "actionable_tips": recommendations
        }
    }

    return json.dumps(report, indent=4, ensure_ascii=False)

if __name__ == "__main__":
    # Mock data representing a failed simulation session
    mock_transcript = [
        {"speaker": "intern", "text": "Assalomu alaykum, bankimizga xush kelibsiz."},
        {"speaker": "client", "text": "Premium karta ochmoqchi edim, nega boshqa joylarga qaraganda ancha qimmat bu xizmat?!"},
        {"speaker": "intern", "text": "Bilmadim, bizda shunaqa tarif."},
        {"speaker": "intern", "text": "Xohlamasangiz mayli, xayr."}
    ]

    mock_emotions = [
        {"timestamp": 5.0, "dominant_emotion": "neutral"},     # Failed to smile at greeting
        {"timestamp": 10.0, "dominant_emotion": "angry"},      # Frustrated when client complained
        {"timestamp": 15.0, "dominant_emotion": "sad/stressed"} # Failed to smile at closing
    ]

    print("--- F2F Customer Service Index Report ---")
    print(calculate_f2f_index(mock_transcript, mock_emotions))
