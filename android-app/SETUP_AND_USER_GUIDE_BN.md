# Tushar Agro Farm — ইনস্টলেশন, API, APK বিল্ড, ফিচার ও ব্যবহার নির্দেশিকা (বাংলা)

## ১. অ্যাপের বর্তমান অবস্থান (সততা ও স্বচ্ছতা রিপোর্ট)
1. **সম্পূর্ণ কার্যকর Full-Stack Web App (Node.js + Express + React + TypeScript)**:
   - ব্র্যান্ডিং: **Tushar Agro Farm** — *"Smart Farming, Better Future"*।
   - প্রাকৃতিক কৃষি থিম (`#166534` Forest Green, `#22C55E` Sprout Accent, `#F6F8F5` Soft Ivory, `#101713`/`#1C2820` Dark Mode), Splash Screen ও স্কিপযোগ্য **First-Time Setup Wizard**।
   - অফলাইন-ফার্স্ট `localStorage` + মাল্টি-ফার্ম + প্রজাতি ব্যবস্থাপনা (ছাগল, গরু, মহিষ, ভেড়া, হাঁস, মুরগি, কবুতর, কোয়েল ও কাস্টম প্রজাতি)।
   - **Quick Add (`+`) Bottom Sheet** + অফলাইন **জমি (শতক/বিঘা/একর/হেক্টর) ও ওজন (গ্রাম/কেজি/টন) কনভার্টার**।
   - **ড্যাশবোর্ড তারিখ ফিল্টার** (আজ, ৭ দিন, এই মাস, গত মাস, এই বছর, কাস্টম), ক্লিকেবল প্রজাতি কার্ড ও লাইভ **Open-Meteo খামারের আবহাওয়া ও তাপ-বৃষ্টি সতর্কতা**।
   - পশু/পোলট্রি/স্বাস্থ্য/প্রজনন/ওজন/খাদ্য/ঘাস/হিসাব/দুধ/ডিম/স্টক/কর্মচারী/রিপোর্ট/PDF/XLSX/CSV/JSON/QR ও 1D Barcode স্ক্যান/বিক্রয় বিজ্ঞাপন (PNG কার্ড ও PDF কার্ড)/পশুর একক শেয়ার প্রিভিউ/AI (Gemini + Grok + Voice STT & TTS রিডআউট) ও সার্ভার-ভিত্তিক শেয়ারিং।
2. **Native Android Kotlin / Jetpack Compose সোর্স কোড (`/android-app/`)**:
   - **গুরুত্বপূর্ণ সীমাবদ্ধতা (Environment Limitation)**: Google AI Studio-এর বর্তমান ওয়েব/Node.js কন্টেইনারে **JDK, Gradle, Android SDK এবং GitHub push token নেই**। তাই এখানে সরাসরি `.apk` ফাইল কম্পাইল করা যায়নি এবং Android instrumented/unit test চালানো যায়নি।
   - `/android-app/` ডিরেক্টরিতে সম্পূর্ণ Android Gradle প্রকল্প, Material 3 কাস্টম কালার (`#166534`, `#22C55E`), Room অফলাইন ডাটাবেজ, DataStore, Keystore AES-GCM এনক্রিপ্টেড API Key ভল্ট, Open-Meteo ওয়েদার ক্লায়েন্ট, Setup Wizard, Quick Add শীট, Unit Converter, WorkManager ব্যাকগ্রাউন্ড রিমাইন্ডার, Firestore সিকিউরিটি রুলস এবং **GitHub Actions CI/CD (`.github/workflows/android.yml`)** প্রস্তুত রাখা হয়েছে।

---

## ২. GitHub Repository-তে কোড দিয়ে Debug ও Release APK ডাউনলোড করার ধাপ
1. আপনার GitHub Repository (`https://github.com/mdtushar6/smart-farm-manager`)-তে সম্পূর্ণ প্রজেক্ট (বিশেষ করে `/android-app/` ও `.github/workflows/android.yml`) `git push` করুন।
2. GitHub-এ **Actions** ট্যাবে গিয়ে **"Android APK Build & Test"** ওয়ার্কফ্লো রান করুন (`push` করলে স্বয়ংক্রিয়ভাবে চলবে অথবা `Run workflow` বাটন চাপুন)।
3. বিল্ড সফল হলে নিচের **Artifacts** অংশ থেকে:
   - `tushar-agro-farm-debug-apk` (`app-debug.apk`)
   - `tushar-agro-farm-release-unsigned-apk` (`app-release-unsigned.apk`)
   ডাউনলোড করে Android ফোনে ইনস্টল করুন।
4. Play Store বা ফোনে স্বাক্ষরিত (Signed) Release APK পেতে চাইলে Android Studio-তে **Build > Generate Signed Bundle / APK** থেকে আপনার Keystore দিয়ে `.apk` বা `.aab` তৈরি করুন।

---

## ৩. Free ও Paid API সেটআপ গাইড
### ক) সম্পূর্ণ ফ্রি (Keyless / ব্রাউজার-নেটিভ):
- **অফলাইন ফার্ম ডেটাবেজ, জমি ও ওজন কনভার্টার, QR/Barcode, PDF/Excel/PNG কার্ড**: কোনো API Key বা ইন্টারনেট ছাড়াই ১০০% কার্যকর।
- **Open-Meteo Farm Weather (`GET /api/weather`)**: কোনো API Key ছাড়াই বাংলাদেশের সকল জেলার তাপমাত্রা, আর্দ্রতা, বৃষ্টির সম্ভাবনা ও পশু-ঘাসের সতর্কতা দেয়।
- **Voice STT & TTS**: Web Speech API (`SpeechRecognition` ও `SpeechSynthesis`) দিয়ে বাংলা ও ইংরেজি ভয়েস ইনপুট এবং AI পরামর্শ পড়ে শোনানো চলে (গতি ও সুর Settings থেকে নিয়ন্ত্রণযোগ্য)।

### খ) Web App-এ সার্ভার-সুরক্ষিত কী (AI Studio Secrets):
- **Google Gemini AI**: AI Studio **Settings > Secrets** প্যানেলে `GEMINI_API_KEY` (`aistudio.google.com/apikey`) সেট করলে `/api/ai/chat` চালু হয়। ব্রাউজারে কোনো API Key ইনপুট ফিল্ড রাখা হয়নি।
- **Grok AI (xAI)**: `console.x.ai` থেকে `XAI_API_KEY` সার্ভার Secrets-এ যোগ করুন।
- **OpenWeatherMap (ঐচ্ছিক)**: `openweathermap.org` থেকে `OPENWEATHERMAP_API_KEY` যোগ করলে Open-Meteo-এর পাশাপাশি ব্যাকআপ পাওয়া যাবে।

### গ) Native Android App (`/android-app/`)-এ Keystore এনক্রিপ্টেড সেটআপ:
- Android অ্যাপের **Settings > Integrations** থেকে সরাসরি Gemini, Grok, OpenWeatherMap বা Custom OpenAI-compatible Endpoint-এর API Key যোগ, পরীক্ষা ও মুছে ফেলা যায়। এগুলো ফোনের **Android Keystore AES-GCM** ভল্টে এনক্রিপ্ট হয়ে সংরক্ষিত থাকে।

### ঘ) Firebase Free Tier (ঐচ্ছিক ক্লাউড সিঙ্ক):
- বাধ্যতামূলক কোনো লগইন নেই। অনলাইন সিঙ্ক চাইলে `console.firebase.google.com`-এ বিনামূল্যের Spark Plan প্রজেক্ট খুলে Authentication (Email/Password) ও Firestore চালু করুন এবং `/android-app/cloud/firestore.rules` পাবলিশ করুন।

---

## ৪. ফিচার ও পরীক্ষার রিপোর্ট (Feature & Testing Summary)
| বিভাগ | Web App (AI Studio) | Native Android Source (`/android-app/`) |
| --- | --- | --- |
| Splash + First-Time Setup Wizard (Skippable) | সম্পূর্ণ কার্যকর | Kotlin/Compose ডায়ালগ প্রস্তুত |
| লগইন ছাড়া Offline-First ব্যবহার | `localStorage` + সার্ভার ব্যাকআপ | Room + DataStore প্রস্তুত |
| বাংলা / ইংরেজি · ৳ BDT · Asia/Dhaka | সম্পূর্ণ কার্যকর | সম্পূর্ণ প্রস্তুত |
| ড্যাশবোর্ড তারিখ ফিল্টার ও ক্লিকেবল প্রজাতি | সম্পূর্ণ কার্যকর | প্রস্তুত |
| লাইভ Open-Meteo আবহাওয়া ও সতর্কতা | সার্ভার প্রক্সি + অফলাইন ক্যাশ | `AiAssistant.fetchLiveWeather` প্রস্তুত |
| Quick Add (`+`) শিট ও জমি/ওজন কনভার্টার | সম্পূর্ণ কার্যকর | প্রস্তুত |
| পশুর ১৬-ট্যাব প্রোফাইল, স্থায়ী TAF ID, QR/Barcode | সম্পূর্ণ কার্যকর | Kotlin ১৬-ট্যাব প্রোফাইল ও ZXing QR প্রস্তুত |
| বাধ্যতামূলক Master PIN নিরাপত্তা, Lockout ও Audit Log | PBKDF2-SHA256 আইসোলেটেড ভল্ট + ১৬ ধাপ | Android Keystore + PBKDF2-SHA256 ভল্ট প্রস্তুত |
| বিক্রি, বাজারদর, PDF ইনভয়েস ও PNG বিজ্ঞাপন কার্ড | সম্পূর্ণ কার্যকর | Kotlin সোর্স প্রস্তুত |
| AI পরামর্শক (Gemini + Grok + Voice STT/TTS) | `/api/ai/chat` + Web Speech API | Keystore + HTTPS ক্লায়েন্ট প্রস্তুত |
| Build ও Server API যাচাই | Vite build + ESLint + live curl tested | **কন্টেইনারে JDK/SDK না থাকায় অকম্পাইলড** |
