import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getOutcomeDisplay,
  getConfidenceDisplay,
  getFactorMeta,
  getDecisionDisplay,
  getIntegritySignals
} from '../../src/utils/evidenceFormatter.js';
import { isProductQREligible } from '../../src/utils/qrHelper.js';

describe('Phase 2.3 — Admin Evidence Report UI Presentation & Safeguards', () => {
  // -------------------------------------------------------------------------
  // 1. Evidence Outcomes: Every technical status maps to plain-language labels
  // -------------------------------------------------------------------------
  it('1. Renders verified_valid with plain-language explanation and emerald styling', () => {
    const display = getOutcomeDisplay('verified_valid');
    assert.strictEqual(display.technicalStatus, 'verified_valid');
    assert.strictEqual(display.label, 'Evidence supports this check');
    assert.strictEqual(display.shortBadge, 'Verified Valid');
    assert.strictEqual(display.variant, 'valid');
    assert.strictEqual(display.iconName, 'check');
    assert.ok(display.badgeBg.includes('emerald'));
    assert.ok(display.badgeText.includes('emerald'));
  });

  it('2. Renders verified_invalid with potential-issue label and rose styling without auto-rejecting', () => {
    const display = getOutcomeDisplay('verified_invalid');
    assert.strictEqual(display.technicalStatus, 'verified_invalid');
    assert.strictEqual(display.label, 'Evidence indicates a potential issue');
    assert.strictEqual(display.shortBadge, 'Potential Issue');
    assert.strictEqual(display.variant, 'invalid');
    assert.strictEqual(display.iconName, 'cross');
    assert.ok(display.badgeBg.includes('rose'));
    assert.ok(display.badgeText.includes('rose'));
  });

  it('3. Renders inconclusive with insufficient-evidence label and amber styling', () => {
    const display = getOutcomeDisplay('inconclusive');
    assert.strictEqual(display.technicalStatus, 'inconclusive');
    assert.strictEqual(display.label, 'Not enough evidence to decide');
    assert.strictEqual(display.shortBadge, 'Inconclusive');
    assert.strictEqual(display.variant, 'inconclusive');
    assert.strictEqual(display.iconName, 'alert');
    assert.ok(display.badgeBg.includes('amber'));
    assert.ok(display.badgeText.includes('amber'));
  });

  it('4. Renders source_unavailable with transparent missing-source label and slate styling', () => {
    const display = getOutcomeDisplay('source_unavailable');
    assert.strictEqual(display.technicalStatus, 'source_unavailable');
    assert.strictEqual(display.label, 'The required source or evidence was unavailable');
    assert.strictEqual(display.shortBadge, 'Source Unavailable');
    assert.strictEqual(display.variant, 'unavailable');
    assert.strictEqual(display.iconName, 'help');
    assert.ok(display.badgeBg.includes('slate'));
    assert.ok(display.badgeText.includes('slate'));
  });

  it('5. Gracefully handles unknown, empty, or undefined outcomes without throwing', () => {
    const nullDisplay = getOutcomeDisplay(null);
    assert.strictEqual(nullDisplay.technicalStatus, 'unknown');
    assert.strictEqual(nullDisplay.label, 'Evidence not yet evaluated');
    assert.strictEqual(nullDisplay.shortBadge, 'Unevaluated');
    assert.strictEqual(nullDisplay.variant, 'unknown');

    const undefinedDisplay = getOutcomeDisplay(undefined);
    assert.strictEqual(undefinedDisplay.shortBadge, 'Unevaluated');

    const futureOutcome = getOutcomeDisplay('provisional_pending_audit');
    assert.strictEqual(futureOutcome.technicalStatus, 'provisional_pending_audit');
    assert.strictEqual(futureOutcome.variant, 'unknown');
  });

  // -------------------------------------------------------------------------
  // 2. Confidence Levels: Distinct from outcome, self-declaration cannot masquerade as authoritative
  // -------------------------------------------------------------------------
  it('6. Authoritative Direct proof is clearly distinguished with primary registry styling', () => {
    const authDirect = getConfidenceDisplay('authoritative_direct');
    assert.strictEqual(authDirect.isAuthoritative, true);
    assert.strictEqual(authDirect.isSelfDeclared, false);
    assert.strictEqual(authDirect.label, 'Authoritative Direct Proof');
    assert.ok(authDirect.description.includes('official statutory government register'));
    assert.ok(authDirect.badgeClass.includes('indigo'));

    const officialPrimary = getConfidenceDisplay('official_primary');
    assert.strictEqual(officialPrimary.isAuthoritative, true);
  });

  it('7. Documented Secondary evidence is distinguished for administrative gazettes and demarcation', () => {
    const docSecondary = getConfidenceDisplay('documented_secondary');
    assert.strictEqual(docSecondary.isSecondary, true);
    assert.strictEqual(docSecondary.isAuthoritative, false);
    assert.strictEqual(docSecondary.isSelfDeclared, false);
    assert.strictEqual(docSecondary.label, 'Documented Secondary Evidence');
    assert.ok(docSecondary.description.includes('gazette demarcation'));
    assert.ok(docSecondary.badgeClass.includes('sky'));
  });

  it('8. Artisan Self-Declaration explicitly cautions that it does NOT constitute independent proof', () => {
    const selfDecl = getConfidenceDisplay('self_declared');
    assert.strictEqual(selfDecl.isSelfDeclared, true);
    assert.strictEqual(selfDecl.isAuthoritative, false);
    assert.strictEqual(selfDecl.label, 'Artisan Self-Declaration');
    assert.ok(selfDecl.description.includes('does not constitute independent proof'));
    assert.ok(selfDecl.badgeClass.includes('amber'));

    const attested = getConfidenceDisplay('artisan_attested');
    assert.strictEqual(attested.isSelfDeclared, true);
    assert.strictEqual(attested.isAuthoritative, false);
  });

  it('9. Unverified confidence level is marked distinctly for missing sources or unconfirmed data', () => {
    const unverified = getConfidenceDisplay('unverified');
    assert.strictEqual(unverified.isUnverified, true);
    assert.strictEqual(unverified.label, 'Unverified');
    assert.ok(unverified.description.includes('pending administrative inspection'));
  });

  // -------------------------------------------------------------------------
  // 3. Evidence Factor Metadata & Guidance Rules across all 7 Factors
  // -------------------------------------------------------------------------
  it('10. Covers all 7 statutory evidence factors with appropriate guidance notes', () => {
    // 1. Statutory Category
    const statMeta = getFactorMeta('gi_statutory_status');
    assert.strictEqual(statMeta.title, 'GI Statutory Category Recognition');
    assert.strictEqual(statMeta.category, 'Statutory Authority');
    assert.strictEqual(statMeta.iconName, 'tag');

    // 2. Authorized User (must contain rule that missing AU != unauthorized)
    const auMeta = getFactorMeta('authorized_user_status');
    assert.strictEqual(auMeta.title, 'Artisan Authorization Evidence');
    assert.strictEqual(auMeta.category, 'Artisan Authority');
    assert.ok(auMeta.guidanceNote?.includes('missing registry entry is NOT proof that an artisan is unauthorized'));

    // 3. Geographic Boundary (must contain rule that self-declared location != proof)
    const geogMeta = getFactorMeta('geographic_eligibility');
    assert.strictEqual(geogMeta.title, 'Geographical Demarcation Eligibility');
    assert.strictEqual(geogMeta.category, 'Territorial Origin');
    assert.ok(geogMeta.guidanceNote?.includes('cannot serve as authoritative physical proof'));

    // 4. Craft Specification (materials & process)
    const craftMeta = getFactorMeta('craft_specification');
    assert.strictEqual(craftMeta.title, 'Craft Materials & Production Process');
    assert.strictEqual(craftMeta.category, 'Craft Standard');
    assert.ok(craftMeta.guidanceNote?.includes('cannot be treated as authoritative chemical proof'));

    // 5. Photographic Integrity
    const photoMeta = getFactorMeta('photographic_integrity');
    assert.strictEqual(photoMeta.title, 'Photographic Integrity & Image Reuse');
    assert.strictEqual(photoMeta.category, 'Digital Provenance');

    // 6. Visual Motif Analysis (must note that motif sharing != duplication)
    const motifMeta = getFactorMeta('visual_motif_analysis');
    assert.strictEqual(motifMeta.title, 'Visual Motif & Feature Analysis (CLIP AI)');
    assert.strictEqual(motifMeta.category, 'AI Motif Screening');
    assert.ok(motifMeta.guidanceNote?.includes('traditional designs legitimately share cultural motifs'));

    // 7. Blockchain Provenance
    const bcMeta = getFactorMeta('blockchain_provenance');
    assert.strictEqual(bcMeta.title, 'Blockchain Provenance & Uniqueness');
    assert.strictEqual(bcMeta.category, 'On-Chain Provenance');
  });

  it('11. Handles unknown future evidence factor keys cleanly without crashing', () => {
    const unknownMeta = getFactorMeta('chemical_spectroscopy_v3');
    assert.strictEqual(unknownMeta.title, 'Chemical Spectroscopy V3');
    assert.strictEqual(unknownMeta.category, 'Extended Evidence');
    assert.strictEqual(unknownMeta.iconName, 'generic');
  });

  // -------------------------------------------------------------------------
  // 4. Decision Display Synthesis
  // -------------------------------------------------------------------------
  it('12. Renders manual_review_required and correction_requested decisions with clear UI explanations', () => {
    const manualReview = getDecisionDisplay('manual_review_required');
    assert.strictEqual(manualReview.action, 'manual_review_required');
    assert.strictEqual(manualReview.label, 'GI Admin Manual Review Required');
    assert.strictEqual(manualReview.variant, 'manual_review');
    assert.ok(manualReview.description.includes('strictly requires GI Admin inspection'));

    const correction = getDecisionDisplay('correction_requested');
    assert.strictEqual(correction.action, 'correction_requested');
    assert.strictEqual(correction.label, 'Artisan Correction Requested');
    assert.strictEqual(correction.variant, 'correction');
    assert.ok(correction.description.includes('incomplete. Product is held for artisan resubmission'));
  });

  // -------------------------------------------------------------------------
  // 5. Clear Distinctions: Photo Reuse vs. Motif Sharing vs. Blockchain Conflicts
  // -------------------------------------------------------------------------
  it('13. Explicitly differentiates exact photo reuse from traditional motif sharing', () => {
    // Case A: Exact Photo Match (byte-for-byte SHA-256 reuse)
    const exactSignals = getIntegritySignals({
      status: 'flagged',
      maxSimilarityScore: 40.0,
      analyzedAt: new Date().toISOString(),
      modelVersion: 'CLIP ViT-B/32',
      findings: 'Exact photo match',
      recommendation: 'Check photo source',
      rankedCandidates: [],
      exactPhotoMatchDetected: true,
      photoReuseDetected: true
    });

    const exactSig = exactSignals.find((s) => s.id === 'exact_photo');
    assert.ok(exactSig);
    assert.strictEqual(exactSig.detected, true);
    assert.strictEqual(exactSig.severity, 'danger');
    assert.ok(exactSig.explanation.includes('identical cryptographic SHA-256 byte digest'));

    const motifSigA = exactSignals.find((s) => s.id === 'visual_motif');
    assert.strictEqual(motifSigA?.detected, false);

    // Case B: High Motif Overlap (94%) WITHOUT photo match
    const motifSignals = getIntegritySignals({
      status: 'flagged',
      maxSimilarityScore: 94.0,
      analyzedAt: new Date().toISOString(),
      modelVersion: 'CLIP ViT-B/32',
      findings: 'High visual similarity',
      recommendation: 'Exceptional review required',
      rankedCandidates: [],
      exactPhotoMatchDetected: false,
      perceptualPhotoMatchDetected: false,
      photoReuseDetected: false
    });

    const exactSigB = motifSignals.find((s) => s.id === 'exact_photo');
    assert.strictEqual(exactSigB?.detected, false);
    assert.strictEqual(exactSigB?.statusText, 'No Byte-for-Byte Photo Reuse');

    const motifSigB = motifSignals.find((s) => s.id === 'visual_motif');
    assert.strictEqual(motifSigB?.detected, true);
    assert.strictEqual(motifSigB?.severity, 'warning');
    assert.ok(motifSigB?.statusText.includes('High Visual Motif Overlap (94%)'));
    assert.ok(motifSigB?.explanation.includes('traditional artisans legitimately share cultural forms'));
    assert.ok(motifSigB?.explanation.includes('Visual similarity alone is NOT proof of copying'));
  });

  it('14. Identifies perceptual dHash photo reuse (recompressed images) and blockchain conflicts separately', () => {
    const mixedSignals = getIntegritySignals({
      status: 'flagged',
      maxSimilarityScore: 65.0,
      analyzedAt: new Date().toISOString(),
      modelVersion: 'CLIP ViT-B/32',
      findings: 'dHash detected and Sepolia conflict',
      recommendation: 'Inspect',
      rankedCandidates: [],
      perceptualPhotoMatchDetected: true,
      blockchainConflictDetected: true,
      blockchainConflictDetails: 'Product ID already registered on Sepolia contract'
    });

    const percSig = mixedSignals.find((s) => s.id === 'perceptual_photo');
    assert.strictEqual(percSig?.detected, true);
    assert.strictEqual(percSig?.severity, 'warning');
    assert.ok(percSig?.explanation.includes('dHash distance <= 5'));

    const bcSig = mixedSignals.find((s) => s.id === 'blockchain_conflict');
    assert.strictEqual(bcSig?.detected, true);
    assert.strictEqual(bcSig?.severity, 'danger');
    assert.ok(bcSig?.explanation.includes('Product ID already registered on Sepolia contract'));
  });

  // -------------------------------------------------------------------------
  // 6. Preservation of Approval & QR Eligibility Safeguards
  // -------------------------------------------------------------------------
  it('15. QR code eligibility remains strictly gated by admin approval and confirmed blockchain registration', () => {
    // Unapproved products can NEVER display QR codes regardless of blockchain state
    assert.strictEqual(isProductQREligible('pending', 'registered'), false);
    assert.strictEqual(isProductQREligible('flagged', 'registered'), false);
    assert.strictEqual(isProductQREligible('correction_requested', 'registered'), false);
    assert.strictEqual(isProductQREligible('rejected', 'registered'), false);

    // Approved products with unconfirmed or failed blockchain status can NEVER display QR codes
    assert.strictEqual(isProductQREligible('approved', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('approved', 'pending'), false);
    assert.strictEqual(isProductQREligible('approved', 'failed'), false);
    assert.strictEqual(isProductQREligible('approved', undefined), false);

    // Only approved + registered products are QR eligible
    assert.strictEqual(isProductQREligible('approved', 'registered'), true);
    assert.strictEqual(isProductQREligible('Approved', 'Registered'), true);
  });
});
