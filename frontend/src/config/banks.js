export const BANKS = [
  {
    id:       "turon",
    name:     "Turon Bank",
    short:    "TB",
    tagline:  "Ishonchli hamkor",
    primary:  "#059669",
    bg:       "from-slate-950 via-emerald-950 to-slate-900",
    border:   "border-emerald-700",
    badge:    "bg-emerald-700",
    ring:     "ring-emerald-500",
    products: ["Biznes hisob", "Mastercard Gold", "Ipoteka kredit", "Lizing", "Muddatli depozit"],
    context:  `Turon Bank — kichik va o'rta biznesga yo'naltirilgan bank.
Asosiy xizmatlar: Biznes joriy hisob, Mastercard Gold karta, Ipoteka (yiliga 18%), Lizing (texnika, transport), Muddatli depozit (yiliga 19% gacha).
Raqobatchilar: Agrobank, Asaka bank, Hamkorbank.`,
  },
  {
    id:       "sqb",
    name:     "SQB",
    short:    "SQB",
    tagline:  "Qurilish va taraqqiyot",
    primary:  "#b91c1c",
    bg:       "from-slate-950 via-red-950 to-slate-900",
    border:   "border-red-700",
    badge:    "bg-red-700",
    ring:     "ring-red-500",
    products: ["Qurilish krediti", "Ipoteka (subsidiyalangan)", "Ko'chmas mulk moliyasi", "Loyiha moliyalashtirish"],
    context:  `SQB (O'zbekiston Qurilish va Rekonstruksiya Davlat Banki) — davlat banki, qurilish sohasida ixtisoslashgan.
Asosiy xizmatlar: Qurilish krediti (yiliga 12%), Subsidiyalangan ipoteka (yiliga 7–8%), Tijorat ko'chmas mulki moliyalashtirish, Davlat loyihalarini moliyalashtirish.
Raqobatchilar: Ipoteka bank, Qishloq qurilish bank, xususiy banklar.`,
  },
  {
    id:       "hayot",
    name:     "Hayot Bank",
    short:    "HB",
    tagline:  "Hayotingiz uchun",
    primary:  "#7c3aed",
    bg:       "from-slate-950 via-violet-950 to-slate-900",
    border:   "border-violet-700",
    badge:    "bg-violet-700",
    ring:     "ring-violet-500",
    products: ["Jamg'arma hisob", "Avto kredit", "Iste'mol krediti", "Pensiya depoziti", "Hayot sug'urta"],
    context:  `Hayot Bank — jismoniy shaxslarga yo'naltirilgan chakana bank.
Asosiy xizmatlar: Jamg'arma hisob (yiliga 20%), Avto kredit (12–36 oy), Iste'mol krediti (hujjatsiz 5 mln gacha), Pensiya depoziti (+2% bonus), Hayot sug'urtasi.
Raqobatchilar: Trastbank, Ipak Yo'li, Ziraat Bank.`,
  },
];

export const bankById = (id) => BANKS.find((b) => b.id === id) ?? BANKS[0];
