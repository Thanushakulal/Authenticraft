/**
 * AuthentiCraft Official GI Knowledge Base — Types Specification
 * Phase 2.1: Evidence-First Verification Foundation
 *
 * Grounded strictly in verified statutory records from the Geographical Indications Registry
 * (CGPDTM, Ministry of Commerce and Industry, Government of India).
 */

export type GIRegistrationStatus = 'registered' | 'pending' | 'expired' | 'unverified';

export type EvidenceOutcome =
  | 'verified_valid'      // Positively verified against official statutory record
  | 'verified_invalid'    // Conclusively contradicted by official statutory record
  | 'inconclusive'        // Evidence is partial, self-declared, or unconfirmed
  | 'source_unavailable'; // Source does not exist, is unreachable, or has no public API

export type ConfidenceLevel =
  | 'authoritative_direct' // Primary official registry record / cryptographic proof
  | 'documented_secondary' // Gazette / administrative hierarchy / certified cluster records
  | 'self_declared'        // Artisan input or claim without independent backing
  | 'unverified';          // Not yet evaluated or source unavailable

export interface IStatutoryDemarcation {
  country: string;
  state: string;
  districts: string[];
  taluks: string[];
  approximateCoordinates: {
    latMin: number;
    latMax: number;
    lngMin: number;
    lngMax: number;
  };
  isDemarcationVerified: boolean;
  demarcationSourceCitation: string;
}

export interface IMaterialsAndProcess {
  mandatoryMaterials: string[];
  prohibitedMaterials: string[];
  traditionalMethodDescription: string;
  isMaterialStandardVerified: boolean;
  materialsSourceCitation: string;
}

export interface IVerifiedAuthorizedUser {
  auNumber: string;
  artisanName: string;
  location: string;
  verifiedDate: string;
  citation: string;
}

export interface IAuthorizedUsersRoll {
  isLiveApiAvailable: boolean;
  verifiedAUList: IVerifiedAuthorizedUser[];
  rollLimitations: string;
  publicSearchPortalUrl: string;
}

export interface IGICraftDefinition {
  giApplicationNumber: number;
  certificateNumber?: number;
  officialName: string;
  aliases: string[];
  giClass: number[];
  registrationStatus: GIRegistrationStatus;
  filingDate: string;
  registrationDate: string;
  registeredProprietor: string;
  statutoryDemarcation: IStatutoryDemarcation;
  materialsAndProcess: IMaterialsAndProcess;
  authorizedUsersRoll: IAuthorizedUsersRoll;
  sourceCitation: string;
  verifiedAt: string;
  unverifiedAspects: string[];
}

export type EvidenceType =
  | 'gi_statutory_status'
  | 'authorized_user_status'
  | 'geographic_eligibility'
  | 'craft_specification'
  | 'photographic_integrity'
  | 'visual_motif_analysis'
  | 'blockchain_provenance';

export interface IEvidenceItem {
  evidenceId: string;
  evidenceType: EvidenceType;
  sourceName: string;
  sourceCitation: string;
  retrievalTimestamp: Date;
  outcome: EvidenceOutcome;
  confidenceLevel: ConfidenceLevel;
  explanation: string;
  limitations: string;
  missingInfoOrNextAction: string;
  details?: Record<string, any>;
}

export interface IEvidenceEvaluationReport {
  catalogVersion: string;
  giCategoryQueried: string;
  matchedCraftOfficialName: string | null;
  giApplicationNumber: number | null;
  evidenceItems: IEvidenceItem[];
  decision: {
    recommendedAction: 'manual_review_required' | 'correction_requested' | 'auto_approved';
    decisionReason: string;
    unmetRequirements: string[];
    missingEvidencePrompts: string[];
    canAutoApprove?: boolean;
  };
  evaluationLimitations: string;
}
