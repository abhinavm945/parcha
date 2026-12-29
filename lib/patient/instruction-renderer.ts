import type { ClinicalEncounter, MedicationOrder } from "@/lib/ai/extraction-schema";

export type PatientLanguage = "hi" | "en";

export interface RenderedMedicationInstruction {
  id: string;
  medicineName: string;
  saltSubtitle: string | null;
  scheduleLine: string;
  foodLine: string;
  durationLine: string;
  hasMissingInfo: boolean;
}

export interface RenderedPatientSlip {
  language: PatientLanguage;
  medications: RenderedMedicationInstruction[];
  investigations: string[];
  followUpText: string;
  warningText: string[];
  whatsappText: string;
}

function formatFoodTiming(foodTiming: MedicationOrder["foodTiming"], lang: PatientLanguage): string {
  if (foodTiming === "AC") {
    return lang === "hi" ? "खाना खाने से पहले (AC)" : "Khane se pehle / Before food (AC)";
  }
  if (foodTiming === "PC") {
    return lang === "hi" ? "खाना खाने के बाद (PC)" : "Khane ke baad / After food (PC)";
  }
  if (foodTiming === "ANY") {
    return lang === "hi" ? "खाने के साथ या बिना" : "With or without food";
  }
  return lang === "hi" ? "डॉक्टर से समय पूछें" : "Doctor clarification needed (food timing)";
}

function formatSchedule(med: MedicationOrder, lang: PatientLanguage): string {
  const hasExplicitSlots =
    med.morning !== null || med.afternoon !== null || med.night !== null;

  if (hasExplicitSlots) {
    const m = med.morning ?? 0;
    const a = med.afternoon ?? 0;
    const n = med.night ?? 0;
    if (lang === "hi") {
      const parts: string[] = [];
      if (m > 0) parts.push(`सुबह: ${m}`);
      if (a > 0) parts.push(`दोपहर: ${a}`);
      if (n > 0) parts.push(`रात: ${n}`);
      return parts.length > 0 ? parts.join(" • ") : "डॉक्टर से खुराक पूछें";
    }
    const parts: string[] = [];
    if (m > 0) parts.push(`Subah: ${m}`);
    if (a > 0) parts.push(`Dopahar: ${a}`);
    if (n > 0) parts.push(`Raat: ${n}`);
    return parts.length > 0 ? parts.join(" • ") : "Doctor clarification needed";
  }

  if (med.dosage && med.frequency) {
    return `${med.dosage} — ${med.frequency}`;
  }
  if (med.frequency) {
    return med.frequency;
  }
  return lang === "hi"
    ? "खुराक स्पष्ट नहीं है — डॉक्टर से पूछें"
    : "Schedule not specified — confirm with doctor";
}

/**
 * Renders the patient-facing slip strictly from doctor-approved fields.
 * Never invents instructions for missing fields.
 */
export function renderPatientSlip(
  encounter: ClinicalEncounter,
  language: PatientLanguage = "en"
): RenderedPatientSlip {
  const medications: RenderedMedicationInstruction[] = encounter.newPrescriptions.map((med) => {
    const baseName = med.brand || med.ingredients.join(" + ") || "Medicine";
    const medicineName = med.strength ? `${baseName} (${med.strength})` : baseName;
    const saltSubtitle = med.brand && med.ingredients.length > 0 ? med.ingredients.join(" + ") : null;

    const scheduleLine = formatSchedule(med, language);
    const foodLine = formatFoodTiming(med.foodTiming, language);
    const durationLine = med.duration
      ? language === "hi"
        ? `अवधि: ${med.duration}`
        : `Duration: ${med.duration}`
      : language === "hi"
        ? "अवधि: डॉक्टर से पुष्टि करें"
        : "Duration: Confirm with doctor";

    const hasMissingInfo =
      !med.strength || !med.dosage || !med.frequency || !med.duration;

    return {
      id: med.id,
      medicineName,
      saltSubtitle,
      scheduleLine,
      foodLine,
      durationLine,
      hasMissingInfo,
    };
  });

  const investigations = encounter.investigations.map((inv) =>
    inv.value ? `${inv.label}: ${inv.value}` : inv.label
  );

  const followUpText =
    encounter.followUp.length > 0
      ? encounter.followUp
          .map((f) => (f.value ? `${f.label}: ${f.value}` : f.label))
          .join("; ")
      : language === "hi"
        ? "डॉक्टर द्वारा निर्धारित समय पर दोबारा दिखाएं।"
        : "Follow up as advised by your doctor.";

  const warningText = encounter.warningInstructions ?? [];

  // Build WhatsApp-friendly copy text
  const lines: string[] = [];
  lines.push(
    language === "hi"
      ? "*पर्चा — रोगी निर्देश (डॉक्टर द्वारा सत्यापित)*"
      : "*Parcha — Patient Instructions (Doctor Verified)*"
  );
  lines.push("");

  if (medications.length > 0) {
    lines.push(language === "hi" ? "*दवाइयाँ:*" : "*Medicines:*");
    medications.forEach((m, idx) => {
      lines.push(`${idx + 1}. *${m.medicineName}*`);
      lines.push(`   - ${m.scheduleLine}`);
      lines.push(`   - ${m.foodLine}`);
      lines.push(`   - ${m.durationLine}`);
    });
    lines.push("");
  }

  if (investigations.length > 0) {
    lines.push(language === "hi" ? "*जांच (Tests):*" : "*Investigations:*");
    investigations.forEach((inv) => lines.push(`- ${inv}`));
    lines.push("");
  }

  lines.push(
    language === "hi"
      ? `*फॉलो-अप:* ${followUpText}`
      : `*Follow-up:* ${followUpText}`
  );

  if (warningText.length > 0) {
    lines.push("");
    lines.push(language === "hi" ? "*सावधानियाँ:*" : "*Warning Signs:*");
    warningText.forEach((w) => lines.push(`- ${w}`));
  }

  return {
    language,
    medications,
    investigations,
    followUpText,
    warningText,
    whatsappText: lines.join("\n"),
  };
}
