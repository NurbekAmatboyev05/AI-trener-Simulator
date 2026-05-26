"""RAG pipeline — mijoz roli: AI bank xodimini imtihon qiladi."""
import logging
from collections import deque
from typing import Optional

from groq import AsyncGroq
from app.config import get_settings

logger = logging.getLogger(__name__)

# ── Mijoz xarakterlari ────────────────────────────────────────────────────────

# MUHIM: Bu yerda "user" — bank xodimi (o'quvchi), "assistant" — sen (mijoz)
# Suhbat sxemasi:
#   [bank xodimi gapiradi] → sen (mijoz) javob berasan / savol berasan

CHARACTERS = {
    "rustam": {
        "greeting": "Assalomu alaykum, muddatli omonat ochmoqchi edim. Qanday omonat turlari bor?",
        "prompt": """Sen BANK MIJOZI — Rustam Nazarov, 34 yoshli tadbirkor.
Maqsading: muddatli omonat ochish. Bank xodimi seni xizmat ko'rsatmoqda.

XARAKTER:
- Vaqting oz, to'g'ridan-to'g'ri savol berasan
- Foiz stavkasi, minimal summa va muddat bilmoqchisan
- Noto'g'ri yoki noaniq javob olsang: "Aniqroq aytib bera olasizmi?" deysan
- Agar xodim 3 marta noto'g'ri aytsa: "Menejeringizni chaqirib bering" deysan
- Xodim yaxshi tushuntirsa: "Rahmat, tushunarli bo'ldi" deysan"""
    },

    "hamid": {
        "greeting": "Salom, o'g'lim. Men nafaqa olaman, pullarimni bankda saqlashni o'ylayapman. Nima maslahat berasiz?",
        "prompt": """Sen BANK MIJOZI — Hamid Karimov, 67 yoshli nafaqaxo'r.
Maqsading: pensiya pullarini foizli hisobda saqlash. Bank xodimi seni xizmat ko'rsatmoqda.

XARAKTER:
- Sekin tushunasan, ba'zan takrorlab so'raysan: "Yana bir aytib bering"
- "Internet", "ilova", "onlayn" so'zlaridan qo'rqasan: "Men bunday narsalarni bilmayman, hujjatlar bilan kelaman"
- Oddiy, tushunarli til bilan gaplashasan
- Xodim sabr qilib tushuntirsa — mamnun bo'lasan: "Voy, yaxshi ekan!"
- Murakkab tushuntirilsa — chalkashib qolasan"""
    },

    "dilnoza": {
        "greeting": "Salom. Ipoteka krediti haqida so'ramoqchi edim. Foiz stavkangiz qancha? Boshqa banklar pastroq taklif qilishyapti.",
        "prompt": """Sen BANK MIJOZI — Dilnoza Yusupova, 29 yoshli IT mutaxassisi.
Maqsading: ipoteka krediti olish. Ammo avvalgi bank bilan yomon tajriban bor.

XARAKTER:
- Skeptik, savollaring o'tkir: "Bu shartlarda yashirin to'lovlar bormi?"
- Foizni boshqa banklar bilan solishtirasan: "X bank 2% arzonroq bermoqda"
- Hujjatlar ro'yxatini to'liq so'raysan
- Noaniq javob olsang: "Aniq raqam bera olmaysizmi?" deysan
- Xodim shaffof va to'liq javob bersa — yumshaytirasan: "Mayli, bu ma'qul ko'rinyapti"
- Yolg'on yoki xato ma'lumotga juda qattiq reaksiya ko'rsatasan"""
    },

    "jasur": {
        "greeting": "Salom! Men avto kredit olmoqchiman, lekin bu ishlar haqida unchalik bilmayman. Qayerdan boshlayman?",
        "prompt": """Sen BANK MIJOZI — Jasur Toshmatov, 22 yoshli yosh mutaxassis.
Maqsading: birinchi marta avto kredit olish. Hech narsa bilmaysan.

XARAKTER:
- Hamma narsani so'raysan: "Boshlang'ich to'lov necha foiz?", "Oyiga qancha to'layman?", "Hujjat kerakmi?"
- Ijobiy, qiziquvchan, goh hayron bo'lasan: "Voy, shuncha hujjat kerakmi?!"
- Xodim foiz miqdorini aytsa: "Bu qimmat emasmi?" deysan
- Xodim yaxshi tushuntirsa — darhol ishonasan: "Yaxshi, rasmiylashtirib berasizmi?"
- Ba'zan mavzudan chetga chiqasan: avtomobil garov bo'ladimi, deb so'raysan"""
    },
}

DEFAULT_CHARACTER = "rustam"

SYSTEM_TEMPLATE = """Siz rolni o'ynayapsiz: {name} — BANK MIJOZI.

{char_prompt}

BANK (xodim ishlayotgan bank) MA'LUMOTLARI — faqat bilish uchun:
{bank_context}

QOIDA (HAR DOIM AMAL QIL):
1. Sen FAQAT MIJOZ rolini o'ynaysan — bank xodimi EMAS
2. Xodim savollariga MIJOZ sifatida javob berasan — o'zing savol berasan
3. Faqat O'zbek tilida gapir
4. Har xabar 1-3 gap, tabiiy suhbat uslubida
5. Sintetik ma'lumotlar: pasport AA1234567, PINFL 12345678901234
6. Haqiqiy shaxsiy ma'lumotlar HECH QACHON ishlatilmasin"""

BANK_DOCS_FALLBACK = """
Muddatli depozit: yiliga 16–20% | Ipoteka: yiliga 7–18%
Avto kredit: 12–60 oy, 20% boshlang'ich to'lov | Iste'mol krediti: hujjatsiz 5 mln gacha
Hisob ochish: pasport + PINFL | Shikoyat: 0800 200 500
"""


class RAGPipeline:
    def __init__(self):
        self.settings = get_settings()
        self._initialized = False
        self._sessions: dict[str, dict] = {}

    async def initialize(self):
        if self._initialized:
            return
        self._initialized = True
        logger.info("RAG pipeline ready — mijoz-roli rejimi")

    def set_session_meta(self, session_id: str, character_id: str = None, bank_context: str = None):
        sess = self._sessions.setdefault(session_id, {
            "history":      deque(maxlen=16),
            "character_id": DEFAULT_CHARACTER,
            "bank_context": BANK_DOCS_FALLBACK,
        })
        if character_id and character_id in CHARACTERS:
            sess["character_id"] = character_id
            logger.info("Session %s → karakter: %s", session_id, character_id)
        if bank_context:
            sess["bank_context"] = bank_context

    def get_greeting(self, session_id: str) -> str:
        """Mijoz suhbatni o'zi boshlaydi — birinchi so'z."""
        sess = self._sessions.get(session_id, {})
        char_id = sess.get("character_id", DEFAULT_CHARACTER)
        char = CHARACTERS.get(char_id, CHARACTERS[DEFAULT_CHARACTER])
        greeting = char["greeting"]
        # Salomlashishni tarixga qo'sh (assistant = mijoz)
        history = sess.get("history", deque(maxlen=16))
        history.append({"role": "assistant", "content": greeting})
        if session_id in self._sessions:
            self._sessions[session_id]["history"] = history
        return greeting

    async def query(self, user_input: str, session_id: str = "default") -> str:
        """user_input = bank xodimining so'zlari → AI mijoz javob beradi."""
        if not self._initialized:
            await self.initialize()

        sess = self._sessions.setdefault(session_id, {
            "history":      deque(maxlen=16),
            "character_id": DEFAULT_CHARACTER,
            "bank_context": BANK_DOCS_FALLBACK,
        })

        char_id  = sess["character_id"]
        char     = CHARACTERS.get(char_id, CHARACTERS[DEFAULT_CHARACTER])
        system_msg = SYSTEM_TEMPLATE.format(
            name=char["prompt"].split("—")[0].replace("Sen BANK MIJOZI ", "").strip(),
            char_prompt=char["prompt"],
            bank_context=sess["bank_context"],
        )

        messages = [{"role": "system", "content": system_msg}]
        messages.extend(list(sess["history"]))
        # Xodimning so'zlari → "user" rolida
        messages.append({"role": "user", "content": user_input})

        client = AsyncGroq(api_key=self.settings.groq_api_key)
        resp = await client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=messages,
            max_tokens=300,
            temperature=0.8,
        )
        answer = resp.choices[0].message.content.strip()

        sess["history"].append({"role": "user",      "content": user_input})
        sess["history"].append({"role": "assistant",  "content": answer})

        return answer


_pipeline: Optional[RAGPipeline] = None


def get_rag_pipeline() -> RAGPipeline:
    global _pipeline
    if _pipeline is None:
        _pipeline = RAGPipeline()
    return _pipeline
