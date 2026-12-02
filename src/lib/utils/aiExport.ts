// ./src/lib/utils/aiExport.ts
import type { GenomeSample } from "../types/genomics";
import { parseThinking } from "./chatParser";
import type { PersonalSafetyContext } from "./personalSafetyContext";
import { populatedCycleDiaryFields } from "./cycleDiary";
import { populatedReproductiveIntake } from "./reproductiveIntake";
import { formatProfileSexLabel } from "./uiLabels";
import {
  clinicalStateLabel,
  inheritanceModelLabel,
  interpretationClassLabel,
  normalizeFindingSemantics,
} from "./findingSemantics";
import aiPromptPolicy from "../marker-packs/ai_prompt_policy.json";

/**
 * Builds a standard markdown transcript of the chat conversation.
 */
export function buildStandardMarkdown(
  messages: any[],
  selectedSample: GenomeSample | null,
  selectedModel: string,
  includeTrace: boolean = false,
  userProfile?: { biologicalSexContext?: string; injectProfile?: boolean },
): string {
  let md = `# Genomics Caddy AI - Consultation Export\n`;
  md += `*Sample Name:* ${selectedSample ? selectedSample.name : "N/A"}\n`;
  md += `*Sex (DNA):* ${formatProfileSexLabel(selectedSample?.genetic_sex)}\n`;
  if (userProfile?.injectProfile && userProfile.biologicalSexContext) {
    md += `*Profile sex context:* ${userProfile.biologicalSexContext}\n`;
  }
  md += `*Date:* ${new Date().toLocaleString()}\n`;
  md += `*Model:* ${selectedModel}\n\n`;
  md += `---\n\n`;
  
  for (const msg of messages) {
    if (msg.role === "system") {
      md += `> **System Settings Notification:** ${msg.content}\n\n`;
    } else if (msg.role === "user") {
      md += `### You:\n${msg.content}\n\n`;
    } else if (msg.role === "assistant") {
      const parsed = parseThinking(msg.content);
      if (parsed.thought && includeTrace) {
        md += `> **[Reasoning Stream]**\n> ${parsed.thought.replace(/\n/g, "\n> ")}\n\n`;
      }
      md += `### Genomics Caddy AI:\n${parsed.response.trim()}\n\n`;
      if (msg.safetyReview) {
        md += `> **[Safety Review Notes]**\n> ${msg.safetyReview.trim().replace(/\n/g, "\n> ")}\n\n`;
      }
    }
    md += `---\n\n`;
  }
  return md;
}

interface HandoffFinding {
  sectionName: string;
  marker: any;
}

/** Only the calls behind the findings listed in the handoff; unrelated or unevaluated calls stay local. */
function renderRawGenotypeCalls(findings: HandoffFinding[]): string {
  const rows = findings.map(({ sectionName, marker }) => {
    const rawCall = String(marker.user_genotype ?? '').trim() || '--';
    const normalizedCall = String(marker.normalized_genotype ?? '').trim() || '--';
    return `- ${sectionName} | ${marker.rsid || 'marker without rsID'} | ${marker.gene || 'gene not recorded'} | raw call: ${rawCall} | normalized call: ${normalizedCall}`;
  });
  return [
    `## ${aiPromptPolicy.export_disclosures.raw_genotype_section_title}`,
    '',
    aiPromptPolicy.export_disclosures.raw_genotype_notice,
    '',
    rows.length > 0 ? rows.join('\n') : 'No findings are listed in this handoff, so no genotype calls are included.',
    '',
  ].join('\n');
}

/**
 * Builds a comprehensive clinical handoff summary containing the user health profile,
 * active variant summaries, frontier model RAG prompt payload, and conversation history.
 */
export function buildClinicalHandoffMarkdown(
  messages: any[],
  selectedSample: GenomeSample | null,
  selectedModel: string,
  userProfile: any,
  personalSafetyContext: PersonalSafetyContext | undefined,
  currentSystemPrompt: string,
  generatedReport: any,
  includeTrace: boolean = false
): string {
  let md = `# Genomics Caddy — Consultation Handoff\n`;
  md += `## Profile\n`;
  md += `* **Profile:** ${selectedSample ? selectedSample.name : "N/A"}\n`;
  md += `* **Sex (DNA):** ${formatProfileSexLabel(selectedSample?.genetic_sex)}\n`;
  if (userProfile.injectProfile && userProfile.biologicalSexContext) {
    md += `* **Profile sex context:** ${userProfile.biologicalSexContext}\n`;
  }
  md += `* **Date of report:** ${new Date().toISOString().slice(0, 10)}\n`;
  md += `* **AI model used in the conversation:** ${selectedModel}\n\n`;
  md += `---\n\n`;
  md += `${aiPromptPolicy.export_disclosures.privacy_warning}\n\n`;

  const provenance = generatedReport?.import_provenance;
  if (provenance) {
    const diagnostics = provenance.diagnostics;
    md += `## Import Provenance\n`;
    md += `* **Import ID:** ${provenance.import_id}\n`;
    md += `* **Source file:** ${provenance.source_file_name}\n`;
    md += `* **Source SHA-256:** ${provenance.source_file_sha256}\n`;
    md += `* **Format / vendor:** ${diagnostics.format} / ${diagnostics.vendor} (${diagnostics.delimiter})\n`;
    md += `* **Source build:** ${diagnostics.source_build}\n`;
    md += `* **Coordinate system:** ${diagnostics.coordinate_system}\n`;
    md += `* **Allele orientation:** ${diagnostics.allele_orientation}\n`;
    md += `* **Liftover:** ${provenance.liftover_mapped_rows} mapped; ${provenance.liftover_unmapped_rows} unmapped\n\n`;
    md += `*${aiPromptPolicy.export_disclosures.import_provenance_notice}*\n\n`;
  }

  md += `## Self-reported health profile\n`;
  md += `* **Goals:** ${userProfile.goals || "None declared"}\n`;
  md += `* **Challenges & Symptoms:** ${userProfile.challenges || "None declared"}\n`;
  md += `* **Relevant Body Systems & Life Context:** ${userProfile.relevantBodySystems || "Not specified"}\n`;
  md += `* **Reproductive & Hormone Context:** ${userProfile.reproductiveHormoneContext || "Not specified"}\n`;
  md += `* **Average Diet:** ${userProfile.diet || "Not specified"}\n`;
  md += `* **Supplements List:** ${userProfile.supplements || "None"}\n`;
  md += `* **Medications List:** ${userProfile.medications || "None"}\n`;
  md += `* **Blood Work History:** ${userProfile.bloodwork || "None provided"}\n`;
  md += `* **Diagnosis List:** ${userProfile.diagnoses || "None declared"}\n`;
  md += `* **Supportive Tests:** ${userProfile.supportiveTests || "None"}\n\n`;
  if (personalSafetyContext) {
    md += `### Structured safety context for this DNA profile (self-reported)\n`;
    md += `* **Current medications:** ${personalSafetyContext.medications.join("; ") || "None recorded"}\n`;
    md += `* **Current supplements / OTC products:** ${personalSafetyContext.supplements.join("; ") || "None recorded"}\n`;
    md += `* **Allergies / intolerances:** ${personalSafetyContext.allergies.join("; ") || "None recorded"}\n`;
    md += `* **Symptoms and timing:** ${personalSafetyContext.symptoms.join("; ") || "None recorded"}\n`;
    md += `* **Recent labs / clinician findings:** ${personalSafetyContext.labObservations.join("; ") || "None recorded"}\n`;
    const dietaryProfile = personalSafetyContext.dietaryProfile;
    if (dietaryProfile && Object.values(dietaryProfile).some((items) => items.length > 0)) {
      md += `### Explicit food requirements (self-reported)\n`;
      md += `* **Foods / ingredients to exclude:** ${dietaryProfile.hard_exclusions.join("; ") || "None recorded"}\n`;
      md += `* **Confirmed food allergies:** ${dietaryProfile.allergies_confirmed.join("; ") || "None recorded"}\n`;
      md += `* **Suspected reactions / intolerances:** ${dietaryProfile.allergies_suspected.join("; ") || "None recorded"}\n`;
      md += `* **Religious / cultural profiles:** ${dietaryProfile.religious_cultural_profiles.join("; ") || "None recorded"}\n`;
      md += `* **Ethical profiles:** ${dietaryProfile.ethical_preference_profiles.join("; ") || "None recorded"}\n`;
      md += `* **Medical diet profiles:** ${dietaryProfile.medical_diet_profiles.join("; ") || "None recorded"}\n`;
      md += `* **Food / nutrition goals:** ${dietaryProfile.goals.join("; ") || "None recorded"}\n`;
    }
    const reproductiveIntake = populatedReproductiveIntake(personalSafetyContext.reproductiveIntake);
    if (reproductiveIntake.length > 0) {
      md += `### Structured cycle and hormone context (self-reported)\n`;
      for (const { field, value } of reproductiveIntake) {
        md += `* **${field.label}:** ${value}\n`;
      }
    }
    if (personalSafetyContext.cycleDiary && personalSafetyContext.cycleDiary.length > 0) {
      md += `### Daily cycle and symptom diary (self-reported)\n`;
      for (const entry of personalSafetyContext.cycleDiary) {
        md += `#### ${entry.values.entry_date}\n`;
        for (const { field, value } of populatedCycleDiaryFields(entry.values)) {
          if (field.id !== 'entry_date') md += `* **${field.label}:** ${value}\n`;
        }
      }
      md += `*Missing diary days are unrecorded, not symptom-free.*\n`;
    }
    md += `\n`;
  }
  md += `---\n\n`;

  md += `## Findings to review\n`;
  
  let clinicalCount = 0;
  const listedFindings: HandoffFinding[] = [];
  if (generatedReport) {
    for (const sec of generatedReport.sections) {
      for (const m of sec.markers) {
        if (m.effect_count > 0 && m.interpretation_allowed !== false && (m.clinical_confirmation_required || m.severity_class === "high_risk" || m.severity_class === "moderate_risk")) {
          clinicalCount++;
          listedFindings.push({ sectionName: sec.name, marker: m });
          const semantics = normalizeFindingSemantics(m);
          md += `### ${m.gene} (${m.rsid})\n`;
          md += `* **Genotype:** ${m.user_genotype} (Effect allele: ${m.effect_allele}, count: ${m.effect_count})\n`;
          md += `* **Severity Rating:** ${m.severity_class.toUpperCase().replace("_", " ")}\n`;
          md += `* **Interpretation Class:** ${interpretationClassLabel(semantics.interpretation_class)}\n`;
          md += `* **Inheritance Model:** ${inheritanceModelLabel(semantics.inheritance_model)}\n`;
          md += `* **Clinical State:** ${clinicalStateLabel(semantics.clinical_state)}\n`;
          if (semantics.condition_label) md += `* **Condition / Topic:** ${semantics.condition_label}\n`;
          md += `* **Clinical Confirmation Required:** ${m.clinical_confirmation_required ? "Yes" : "No"}\n`;
          md += `* **Layperson Summary:** ${m.impact || "N/A"}\n`;
          md += `* **Medical Context:** ${m.interpretation || "N/A"}\n\n`;
        }
      }
    }
  }
  if (clinicalCount === 0) {
    md += `*No high-stakes or risk-associated active variants were detected in the evaluated packs.*\n\n`;
  }
  md += `${renderRawGenotypeCalls(listedFindings)}\n`;
  md += `---\n\n`;

  md += `## Context for continuing in another AI assistant\n`;
  md += `> Copy the block below into an AI assistant to continue this consultation. It is the instruction and evidence context that was used here.\n\n`;
  md += `\`\`\`markdown\n`;
  md += `${currentSystemPrompt}\n`;
  md += `\`\`\`\n\n`;
  md += `---\n\n`;

  md += `## Consultation conversation\n`;
  md += `> The replies below are AI-generated text. They are not findings produced by the genomics tool; check them against the findings above and the cited sources.\n\n`;
  for (const msg of messages) {
    if (msg.role === "system") {
      md += `> **System Event:** ${msg.content}\n\n`;
    } else if (msg.role === "user") {
      md += `### User:\n${msg.content}\n\n`;
    } else if (msg.role === "assistant") {
      const parsed = parseThinking(msg.content);
      if (parsed.thought && includeTrace) {
        md += `> **[Reasoning Stream]**\n> ${parsed.thought.replace(/\n/g, "\n> ")}\n\n`;
      }
      md += `### AI Assistant:\n${parsed.response.trim()}\n\n`;
      if (msg.safetyReview) {
        md += `> **[Safety Review Notes]**\n> ${msg.safetyReview.trim().replace(/\n/g, "\n> ")}\n\n`;
      }
    }
  }
  return md;
}
