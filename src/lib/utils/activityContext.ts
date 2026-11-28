import activityGuardrails from '../marker-packs/activity_guardrails.json';
import { activeReproductiveContextIds, selectedReproductiveContextOption } from './reproductiveContext';
import type { EvaluatedMarker } from '../types/genomics';
import { isCallableGenotype } from './genotype';
import { isVerifiedAssertionStatus } from './reportStatuses';
import type { PersonalSafetyContext } from './personalSafetyContext';

type ActivityRoutingFields = {
  context_ids?: readonly string[];
  personal_context_keywords?: readonly string[];
};

/** Require an actual interpreted signal; a callable reference genotype is not a match. */
export function activityMarkerHasSignal(marker: EvaluatedMarker): boolean {
  const activeSeverity = ['high_risk', 'moderate_risk', 'low_risk', 'confirmation_required', 'context_dependent']
    .includes(marker.severity_class);
  return isVerifiedAssertionStatus(marker.assertion_status)
    && marker.interpretation_allowed !== false
    && isCallableGenotype(marker.user_genotype)
    && ((marker.effect_count ?? 0) > 0 || activeSeverity)
    && marker.severity_class !== 'benign'
    && marker.severity_class !== 'protective'
    && marker.severity_class !== 'no_data';
}

function routingFields(
  domain: typeof activityGuardrails.domains[number],
): ActivityRoutingFields {
  return domain as unknown as ActivityRoutingFields;
}

/** Flatten explicitly supplied phenotype and medication context for routing only. */
export function activityPersonalContextText(context?: PersonalSafetyContext): string {
  if (!context) return '';
  return [
    ...context.medications,
    ...context.supplements,
    ...context.allergies,
    ...context.symptoms,
    ...context.labObservations,
    ...Object.values(context.reproductiveIntake || {}),
    ...(context.cycleDiary || []).flatMap((entry) => Object.values(entry.values)),
  ].join(' ').toLowerCase();
}

/** Match activity guardrails using only resource-authored context signals. */
export function activityDomainMatchesPersonalContext(
  domain: typeof activityGuardrails.domains[number],
  personalContextText: string,
  reproductiveContext?: string,
  activeContextIds: readonly string[] = [],
): boolean {
  const routing = routingFields(domain);
  const contextIds = activeContextIds.length > 0
    ? activeContextIds
    : activeReproductiveContextIds(reproductiveContext);
  if (contextIds.some((contextId) => routing.context_ids?.includes(contextId))) return true;

  return (routing.personal_context_keywords || []).some((keyword) =>
    personalContextText.includes(String(keyword).toLowerCase())
  );
}

/** Match report-derived activity context plus explicit personal context. */
export function activityDomainMatches(
  domain: typeof activityGuardrails.domains[number],
  markers: EvaluatedMarker[],
  sectionNames: string[],
  personalContextText: string,
  reproductiveContext?: string,
  activeContextIds: readonly string[] = [],
): boolean {
  const activeContext = markers.flatMap((marker, index) => activityMarkerHasSignal(marker)
    ? [`${sectionNames[index] || ''} ${marker.gene} ${marker.variant_name || ''} ${marker.sex_scope || ''} ${(marker.context_tags || []).join(' ')}`]
    : []);
  const context = activeContext.join(' ').toLowerCase();
  const keywords = Array.isArray(domain.section_keywords) ? domain.section_keywords : [];
  return (activeContext.length > 0 && keywords.some((keyword) => context.includes(String(keyword).toLowerCase())))
    || activityDomainMatchesPersonalContext(domain, personalContextText, reproductiveContext, activeContextIds);
}
