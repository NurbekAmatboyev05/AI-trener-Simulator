import os
import json
import asyncio
from openai import AsyncOpenAI

# Initialize OpenAI client (requires OPENAI_API_KEY environment variable)
client = AsyncOpenAI(api_key=os.environ.get("OPENAI_API_KEY", "mock-api-key"))

# Enforce strict JSON output schema for LMS integration
EXPECTED_OUTPUT_SCHEMA = {
    "type": "json_schema",
    "json_schema": {
        "name": "SpeechAnalyticsEvaluation",
        "schema": {
            "type": "object",
            "properties": {
                "overallScore": {"type": "integer", "description": "0-100 overall assessment score"},
                "politenessScore": {"type": "integer"},
                "politenessTips": {"type": "string"},
                "accuracyScore": {"type": "integer"},
                "accuracyTips": {"type": "string"},
                "objectionHandlingScore": {"type": "integer"},
                "objectionHandlingTips": {"type": "string"},
                "clarityScore": {"type": "integer"},
                "clarityTips": {"type": "string"}
            },
            "required": [
                "overallScore", "politenessScore", "politenessTips", 
                "accuracyScore", "accuracyTips", "objectionHandlingScore", 
                "objectionHandlingTips", "clarityScore", "clarityTips"
            ],
            "additionalProperties": False
        },
        "strict": True
    }
}

SYSTEM_PROMPT = """Siz bankning nutq analitikasi va sifat nazorati bo'yicha ekspertisiz. 
Vazifangiz bank stajyori (intern) va virtual mijoz o'rtasidagi audio transkriptni tahlil qilish.
Quyidagi 4 mezon bo'yicha stajyorni (0-100 ball oralig'ida) baholang:

1. Politeness & Corporate Etiquette: Salomlashish ("Assalomu alaykum") va xayrlashish ("Xizmat ko'rsatishdan xursandmiz") kabi korporativ qoidalarga amal qildimi?
2. Information Accuracy: Ma'lumotlarni to'g'ri, ishonch bilan va korporativ bazaga mos ravishda aytdimi?
3. Handling Objections: Mijozning e'tirozlari yoki shikoyatlariga (masalan: "Foiz nega baland?") qanday professionallik bilan javob qaytardi?
4. Speech Clarity: Nutq ravonligi qanday? "eee", "xo'sh", "xmm" kabi parazit/to'ldiruvchi so'zlardan qochildimi?

Javobingiz faqat aniq JSON obyekti bo'lishi shart va barcha tavsiyalar (tips) O'zbek tilida, aniq va lo'nda yozilishi kerak."""

async def analyze_transcript(transcript_text: str) -> dict:
    """
    Analyzes the full conversation transcript and returns a structured JSON 
    evaluation ready to be forwarded to iSpring LMS.
    """
    try:
        response = await client.chat.completions.create(
            model="gpt-4o",  # or gpt-4o-mini for speed/cost efficiency
            temperature=0.1,
            response_format=EXPECTED_OUTPUT_SCHEMA,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Transkript:\n{transcript_text}"}
            ]
        )
        return json.loads(response.choices[0].message.content)
    except Exception as e:
        print(f"[ERROR] Failed to analyze transcript: {e}")
        return {}

# ==========================================
# Testing the Analytics Pipeline
# ==========================================
async def main():
    mock_transcript = """
    Intern: Assalomu alaykum, bankimizga xush kelibsiz. 
    Client: Premium karta ochmoqchi edim, shunga nima hujjatlar kerak? Tezroq hal qilsak, vaqtim kamroq.
    Intern: Eeee, xo'sh... karta ochish uchun pasport va JSHSHIR kerak bo'ladi.
    Client: Tushunarli, o'zi narxi qancha? Nega boshqa joylarga qaraganda ancha qimmat bu xizmat?
    Intern: Bilmadim, bizda shunaqa tarif. Xohlasangiz ochamiz, bo'lmasa yo'q. Boshqa savolingiz bormi?
    Client: Yo'q, shart emas.
    Intern: Xayr.
    """
    
    print("Analiz qilinmoqda...")
    result = await analyze_transcript(mock_transcript)
    
    # Output cleanly for API consumption
    print(json.dumps(result, indent=4, ensure_ascii=False))

if __name__ == "__main__":
    asyncio.run(main())
