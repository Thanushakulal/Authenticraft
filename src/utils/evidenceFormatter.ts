import type { ProductVerificationReport } from '../types';
import { translateUI } from '../translations';

export interface OutcomeDisplayInfo {
  technicalStatus: string;
  label: string;
  shortBadge: string;
  variant: 'valid' | 'invalid' | 'inconclusive' | 'unavailable' | 'unknown';
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  cardBorder: string;
  cardBg: string;
  accentColor: string;
  iconName: 'check' | 'cross' | 'alert' | 'help' | 'unknown';
}

export interface ConfidenceDisplayInfo {
  level: string;
  label: string;
  description: string;
  badgeClass: string;
  badgeBorder: string;
  isAuthoritative: boolean;
  isSelfDeclared: boolean;
  isSecondary: boolean;
  isUnverified: boolean;
}

export interface FactorMetaInfo {
  factorKey: string;
  title: string;
  subtitle: string;
  category: string;
  guidanceNote?: string;
  iconName: 'tag' | 'user' | 'map' | 'craft' | 'photo' | 'motif' | 'blockchain' | 'generic';
}

export interface DecisionDisplayInfo {
  action: string;
  label: string;
  badgeClass: string;
  description: string;
  variant: 'manual_review' | 'correction' | 'pending' | 'auto_approved';
}

export interface IntegritySignal {
  id: 'exact_photo' | 'perceptual_photo' | 'visual_motif' | 'blockchain_conflict';
  title: string;
  detected: boolean;
  severity: 'danger' | 'warning' | 'info' | 'clear';
  statusText: string;
  explanation: string;
}

/**
 * Maps technical evidence outcome to plain-language labels and accessible color styling.
 */
export function getOutcomeDisplay(outcome?: string | null, lang: string = 'English'): OutcomeDisplayInfo {
  const norm = (outcome || '').toLowerCase().trim();

  switch (norm) {
    case 'verified_valid':
      return {
        technicalStatus: 'verified_valid',
        label: translateUI('evidence_valid_label', lang),
        shortBadge: translateUI('evidence_valid_badge', lang),
        variant: 'valid',
        badgeBg: 'bg-emerald-50',
        badgeText: 'text-emerald-800',
        badgeBorder: 'border-emerald-300',
        cardBorder: 'border-emerald-200',
        cardBg: 'bg-emerald-50/20',
        accentColor: '#059669',
        iconName: 'check'
      };

    case 'verified_invalid':
      return {
        technicalStatus: 'verified_invalid',
        label: translateUI('evidence_invalid_label', lang),
        shortBadge: translateUI('evidence_invalid_badge', lang),
        variant: 'invalid',
        badgeBg: 'bg-rose-50',
        badgeText: 'text-rose-800',
        badgeBorder: 'border-rose-300',
        cardBorder: 'border-rose-200',
        cardBg: 'bg-rose-50/30',
        accentColor: '#e11d48',
        iconName: 'cross'
      };

    case 'inconclusive':
      return {
        technicalStatus: 'inconclusive',
        label: translateUI('evidence_inconclusive_label', lang),
        shortBadge: translateUI('evidence_inconclusive_badge', lang),
        variant: 'inconclusive',
        badgeBg: 'bg-amber-50',
        badgeText: 'text-amber-900',
        badgeBorder: 'border-amber-300',
        cardBorder: 'border-amber-200',
        cardBg: 'bg-amber-50/30',
        accentColor: '#d97706',
        iconName: 'alert'
      };

    case 'source_unavailable':
      return {
        technicalStatus: 'source_unavailable',
        label: translateUI('evidence_unavailable_label', lang),
        shortBadge: translateUI('evidence_unavailable_badge', lang),
        variant: 'unavailable',
        badgeBg: 'bg-slate-100',
        badgeText: 'text-slate-700',
        badgeBorder: 'border-slate-300',
        cardBorder: 'border-slate-200',
        cardBg: 'bg-slate-50',
        accentColor: '#64748b',
        iconName: 'help'
      };

    default:
      return {
        technicalStatus: norm || 'unknown',
        label: translateUI('evidence_unevaluated_label', lang),
        shortBadge: translateUI('evidence_unevaluated_badge', lang),
        variant: 'unknown',
        badgeBg: 'bg-slate-100',
        badgeText: 'text-slate-600',
        badgeBorder: 'border-slate-200',
        cardBorder: 'border-slate-200',
        cardBg: 'bg-slate-50/50',
        accentColor: '#94a3b8',
        iconName: 'unknown'
      };
  }
}

/**
 * Formats confidence rating distinctly from outcome, highlighting self-declarations vs authoritative proof.
 */
export function getConfidenceDisplay(confidence?: string | null, lang: string = 'English'): ConfidenceDisplayInfo {
  const norm = (confidence || '').toLowerCase().trim();

  switch (norm) {
    case 'authoritative_direct':
    case 'official_primary':
      return {
        level: 'authoritative_direct',
        label: translateUI('confidence_authoritative_label', lang),
        description: translateUI('confidence_authoritative_desc', lang),
        badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        badgeBorder: 'border-indigo-300',
        isAuthoritative: true,
        isSelfDeclared: false,
        isSecondary: false,
        isUnverified: false
      };

    case 'documented_secondary':
      return {
        level: 'documented_secondary',
        label: translateUI('confidence_secondary_label', lang),
        description: translateUI('confidence_secondary_desc', lang),
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
        badgeBorder: 'border-sky-300',
        isAuthoritative: false,
        isSelfDeclared: false,
        isSecondary: true,
        isUnverified: false
      };

    case 'self_declared':
    case 'artisan_attested':
      return {
        level: 'self_declared',
        label: translateUI('confidence_self_declared_label', lang),
        description: translateUI('confidence_self_declared_desc', lang),
        badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
        badgeBorder: 'border-amber-300',
        isAuthoritative: false,
        isSelfDeclared: true,
        isSecondary: false,
        isUnverified: false
      };

    case 'unverified':
      return {
        level: 'unverified',
        label: translateUI('confidence_unverified_label', lang),
        description: translateUI('confidence_unverified_desc', lang),
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
        badgeBorder: 'border-slate-300',
        isAuthoritative: false,
        isSelfDeclared: false,
        isSecondary: false,
        isUnverified: true
      };

    default:
      return {
        level: norm || 'unspecified',
        label: translateUI('confidence_unverified_label', lang),
        description: translateUI('confidence_unverified_desc', lang),
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        badgeBorder: 'border-slate-200',
        isAuthoritative: false,
        isSelfDeclared: false,
        isSecondary: false,
        isUnverified: true
      };
  }
}

/**
 * Returns human-friendly titles, categories, and safety guidance for each evidence factor.
 */
export function getFactorMeta(factorType?: string | null, lang: string = 'English'): FactorMetaInfo {
  const key = (factorType || '').toLowerCase().trim();

  switch (key) {
    case 'gi_statutory_status':
      return {
        factorKey: 'gi_statutory_status',
        title: translateUI('factor_gi_statutory_title', lang),
        subtitle: translateUI('factor_gi_statutory_sub', lang),
        category: translateUI('factor_gi_statutory_cat', lang),
        iconName: 'tag'
      };

    case 'authorized_user_status':
      return {
        factorKey: 'authorized_user_status',
        title: translateUI('factor_authorized_user_title', lang),
        subtitle: translateUI('factor_authorized_user_sub', lang),
        category: translateUI('factor_authorized_user_cat', lang),
        guidanceNote: translateUI('factor_authorized_user_note', lang),
        iconName: 'user'
      };

    case 'geographic_eligibility':
      return {
        factorKey: 'geographic_eligibility',
        title: translateUI('factor_geographic_title', lang),
        subtitle: translateUI('factor_geographic_sub', lang),
        category: translateUI('factor_geographic_cat', lang),
        guidanceNote: translateUI('factor_geographic_note', lang),
        iconName: 'map'
      };

    case 'craft_specification':
      return {
        factorKey: 'craft_specification',
        title: translateUI('factor_craft_spec_title', lang),
        subtitle: translateUI('factor_craft_spec_sub', lang),
        category: translateUI('factor_craft_spec_cat', lang),
        guidanceNote: translateUI('factor_craft_spec_note', lang),
        iconName: 'craft'
      };

    case 'photographic_integrity':
      return {
        factorKey: 'photographic_integrity',
        title: translateUI('factor_photo_integrity_title', lang),
        subtitle: translateUI('factor_photo_integrity_sub', lang),
        category: translateUI('factor_photo_integrity_cat', lang),
        guidanceNote: translateUI('factor_photo_integrity_note', lang),
        iconName: 'photo'
      };

    case 'visual_motif_analysis':
      return {
        factorKey: 'visual_motif_analysis',
        title: translateUI('factor_visual_motif_title', lang),
        subtitle: translateUI('factor_visual_motif_sub', lang),
        category: translateUI('factor_visual_motif_cat', lang),
        guidanceNote: translateUI('factor_visual_motif_note', lang),
        iconName: 'motif'
      };

    case 'blockchain_provenance':
      return {
        factorKey: 'blockchain_provenance',
        title: translateUI('factor_blockchain_title', lang),
        subtitle: translateUI('factor_blockchain_sub', lang),
        category: translateUI('factor_blockchain_cat', lang),
        iconName: 'blockchain'
      };

    default: {
      // Safe fallback formatting for unknown / future evidence types
      const words = (factorType || 'unknown_factor').split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1));
      return {
        factorKey: factorType || 'unknown',
        title: words.join(' '),
        subtitle: 'Extended Evidence Evaluation Factor',
        category: 'Extended Evidence',
        iconName: 'generic'
      };
    }
  }
}

/**
 * Returns user-friendly summary of the decision synthesized by the evidence engine.
 */
export function getDecisionDisplay(action?: string | null, lang: string = 'English'): DecisionDisplayInfo {
  const norm = (action || '').toLowerCase().trim();

  switch (norm) {
    case 'correction_requested':
      return {
        action: 'correction_requested',
        label: translateUI('decision_correction_title', lang),
        badgeClass: 'bg-amber-100 text-amber-950 border-amber-300 font-bold',
        description: translateUI('decision_correction_desc', lang),
        variant: 'correction'
      };

    case 'manual_review_required':
      return {
        action: 'manual_review_required',
        label: translateUI('decision_manual_review_title', lang),
        badgeClass: 'bg-heritage-indigo/10 text-heritage-indigo border-heritage-indigo/30 font-bold',
        description: translateUI('decision_manual_review_desc', lang),
        variant: 'manual_review'
      };

    case 'auto_approved':
      return {
        action: 'auto_approved',
        label: translateUI('decision_auto_approved_title', lang),
        badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-300 font-bold',
        description: translateUI('decision_auto_approved_desc', lang),
        variant: 'auto_approved'
      };

    default:
      return {
        action: norm || 'pending_evaluation',
        label: translateUI('badge_pending', lang),
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-300 font-bold',
        description: translateUI('decision_manual_review_desc', lang),
        variant: 'pending'
      };
  }
}

/**
 * Clearly distinguishes the four key duplicate/provenance findings so administrators
 * never confuse photograph reuse with traditional motif sharing or blockchain collisions.
 */
export function getIntegritySignals(report?: ProductVerificationReport | null): IntegritySignal[] {
  const exactPhoto = Boolean(report?.exactPhotoMatchDetected);
  const perceptualPhoto = Boolean(report?.perceptualPhotoMatchDetected);
  const hasCrypto = Boolean(report?.blockchainConflictDetected);
  const maxSim = report?.maxSimilarityScore || 0;
  const isHighMotif = maxSim >= 92.0 && !exactPhoto && !perceptualPhoto;
  const isFlaggedMotif = maxSim >= 70.0 && maxSim < 92.0 && !exactPhoto && !perceptualPhoto;

  return [
    {
      id: 'exact_photo',
      title: 'Exact Photograph Reuse (SHA-256)',
      detected: exactPhoto,
      severity: exactPhoto ? 'danger' : 'clear',
      statusText: exactPhoto ? 'Exact Photo Match Detected' : 'No Byte-for-Byte Photo Reuse',
      explanation: exactPhoto
        ? 'Uploaded photo has identical cryptographic SHA-256 byte digest to another registered product. Indicates re-uploaded digital image.'
        : 'Image files are distinct from all existing database photos.'
    },
    {
      id: 'perceptual_photo',
      title: 'Perceptual Photo Reuse (dHash)',
      detected: perceptualPhoto,
      severity: perceptualPhoto ? 'warning' : 'clear',
      statusText: perceptualPhoto ? 'Potential Photo Recompression Detected' : 'No Near-Identical Photos',
      explanation: perceptualPhoto
        ? 'Perceptual difference hash (dHash distance <= 5) indicates the photograph is likely a resized, cropped, or re-compressed version of an existing photo.'
        : 'Perceptual image gradients are distinct from existing catalog photos.'
    },
    {
      id: 'visual_motif',
      title: 'Visual Motif Sharing (CLIP AI)',
      detected: isHighMotif || isFlaggedMotif,
      severity: isHighMotif ? 'warning' : isFlaggedMotif ? 'info' : 'clear',
      statusText: isHighMotif
        ? `High Visual Motif Overlap (${maxSim}%)`
        : isFlaggedMotif
        ? `Elevated Visual Motif Overlap (${maxSim}%)`
        : `Unique Craft Characteristics (${maxSim}%)`,
      explanation: isHighMotif
        ? 'High visual similarity detected. In GI craft, traditional artisans legitimately share cultural forms and color schemes. Visual similarity alone is NOT proof of copying.'
        : isFlaggedMotif
        ? 'Noticeable visual overlap with existing crafts. Requires side-by-side review by GI Admin.'
        : 'Unique visual styling within this GI category.'
    },
    {
      id: 'blockchain_conflict',
      title: 'Blockchain Provenance & Uniqueness',
      detected: hasCrypto,
      severity: hasCrypto ? 'danger' : 'clear',
      statusText: hasCrypto ? 'Cryptographic Conflict Detected' : 'On-Chain Provenance Clear',
      explanation: hasCrypto
        ? (report?.blockchainConflictDetails || 'Product ID or certificate hash already exists on Ethereum Sepolia registry. Cannot be approved.')
        : 'Product ID and deterministic hash are unique; eligible for blockchain registration upon approval.'
    }
  ];
}
