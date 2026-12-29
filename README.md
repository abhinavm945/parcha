# Parcha — Indian OPD Clinical Scribe

Parcha is a Hinglish-native Indian OPD clinical documentation assistant designed for General Physicians and Internal Medicine doctors. A doctor speaks naturally in Hindi, Hinglish, or English (or uses Paste / Doctor Shorthand); Parcha produces a structured Indian prescription, flags missing or unsafe information with a deterministic safety engine, grounds every clinical fact in verbatim transcript quotes, and generates an understandable Hindi/English patient slip.

## Core Architecture

- **Frontend:** Next.js App Router, React, Tailwind CSS, TypeScript
- **Validation:** Zod (`lib/ai/extraction-schema.ts`)
- **Speech Recognition:** Groq Whisper (`POST /api/transcribe` -> `whisper-large-v3-turbo` / `whisper-large-v3`)
- **Clinical Extraction:** Gemini (`POST /api/extract` -> `gemini-3.8-flash` with `thinkingLevel: LOW` and strict JSON output)
- **Deterministic Safety Engine (`lib/safety/`):**
  - Curated Indian brand-to-salt catalog (`Dolo 650`, `Combiflam`, `Augmentin 625`, `Azithral`, `Pan-D`, `Montair-LC`, `Telma`, `Glycomet`, `Crocin`, `Shelcal`)
  - Allergy hard-stop (e.g. Penicillin allergy vs Augmentin 625 / Amoxicillin)
  - Duplicate active ingredient & prior-medication overlap warnings (e.g. Dolo 650 + Combiflam -> Paracetamol)
  - Missing-field detection (never invents strength, dosage, frequency, or duration)
  - Prior/self-medication firewall
- **Evidence Grounding (`lib/evidence/evidence-validator.ts`):** Rejects extracted facts without verbatim transcript support and highlights matching segments in the UI.
- **Day-2 Retention:** Local browser `Clinic Protocols` (`localStorage`, generic templates only—never patient data).

## Local Development

1. Copy `.env.example` to `.env.local` and add your server-side keys:
   ```bash
   GROQ_API_KEY=your_groq_api_key
   GOOGLE_API_KEY=your_google_api_key
   WHISPER_MODEL=whisper-large-v3-turbo
   GEMINI_MODEL=gemini-3.8-flash
   ```
   *(Note: All 3 built-in Demo Scenarios work even without API keys using deterministic synthetic fixtures.)*

2. Install dependencies & run tests:
   ```bash
   npm install
   npm test
   ```

3. Start the dev server:
   ```bash
   npm run dev
   ```

## Disclaimer

Parcha is an AI-assisted clinical documentation prototype using synthetic data only. It does not diagnose, prescribe, or replace clinical judgment. All generated content requires verification by a qualified doctor.
