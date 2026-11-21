import { describe, it } from 'node:test';
import assert from 'node:assert';
import { giKnowledgeBase } from '../src/data/giCatalog/index.js';
import { giEvidenceEngine } from '../src/services/giEvidenceEngine.js';
import { isProductQREligible } from '../../src/utils/qrHelper.js';

describe('Phase 2.1 — Official GI Knowledge Base & Deterministic Evidence Engine', () => {
  // -------------------------------------------------------------------------
  // 1. Catalog Verification & Ground Truth Fidelity
  // -------------------------------------------------------------------------
  it('1. Returns semantic catalog version and supports Channapatna as pilot craft', () => {
    assert.strictEqual(giKnowledgeBase.getCatalogVersion(), '1.0.0');

    const allGIs = giKnowledgeBase.getAllSupportedGIs();
    assert.strictEqual(allGIs.length, 1);
    assert.strictEqual(allGIs[0].officialName, 'Channapatna Toys & Dolls');
  });

  it('2. Channapatna craft definition records verified official statutory records and exact citations', () => {
    const craft = giKnowledgeBase.getPilotCraft();

    // Verified statutory facts
    assert.strictEqual(craft.giApplicationNumber, 23);
    assert.deepStrictEqual(craft.giClass, [28]);
    assert.strictEqual(craft.registrationStatus, 'registered');
    assert.strictEqual(craft.registrationDate, '2006-03-23');
    assert.strictEqual(
      craft.registeredProprietor,
      'Karnataka State Handicrafts Development Corporation Limited (KSHDCL)'
    );

    // Verified statutory demarcation
    assert.strictEqual(craft.statutoryDemarcation.state, 'Karnataka');
    assert.ok(craft.statutoryDemarcation.taluks.includes('Channapatna'));
    assert.ok(craft.statutoryDemarcation.districts.includes('Ramanagara'));
    assert.strictEqual(craft.statutoryDemarcation.isDemarcationVerified, true);
    assert.ok(craft.statutoryDemarcation.demarcationSourceCitation.includes('Geographical Indications Journal No. 7'));

    // Verified statutory materials
    assert.ok(craft.materialsAndProcess.mandatoryMaterials.some((m) => m.includes('Wrightia tinctoria')));
    assert.ok(craft.materialsAndProcess.mandatoryMaterials.some((m) => m.includes('natural lac')));
    assert.ok(craft.materialsAndProcess.prohibitedMaterials.some((p) => p.includes('Synthetic chemical enamel')));
    assert.ok(craft.materialsAndProcess.prohibitedMaterials.some((p) => p.includes('plastics')));
    assert.strictEqual(craft.materialsAndProcess.isMaterialStandardVerified, true);

    // Explicit unverified aspects
    assert.ok(craft.unverifiedAspects.length >= 2);
    assert.ok(craft.unverifiedAspects.some((u) => u.includes('Individual artisan Authorized User (Part B) renewal validity cannot be polled in real time')));
    assert.ok(craft.unverifiedAspects.some((u) => u.includes("UI label 'GI-91' is mapped as an alias")));
  });

  it('3. Robust alias resolution: official name, UI label GI-91, and colloquial forms resolve cleanly', () => {
    // Official name
    const byOfficial = giKnowledgeBase.lookupCraft('Channapatna Toys & Dolls');
    assert.ok(byOfficial);
    assert.strictEqual(byOfficial?.giApplicationNumber, 23);

    // UI Legacy Alias (GI-91)
    const byUI = giKnowledgeBase.lookupCraft('Wooden Toys & Craft (GI-91)');
    assert.ok(byUI);
    assert.strictEqual(byUI?.officialName, 'Channapatna Toys & Dolls');

    // UI Short Alias
    const byShort = giKnowledgeBase.lookupCraft('Wooden Toys & Craft');
    assert.ok(byShort);

    // Application number lookup
    const byNum = giKnowledgeBase.lookupCraft('23');
    assert.ok(byNum);

    // Case-insensitive & trimmed
    const byCase = giKnowledgeBase.lookupCraft('  channapatna toys  ');
    assert.ok(byCase);

    // Unrelated / unknown category returns null
    assert.strictEqual(giKnowledgeBase.lookupCraft('Plastic Injection Toys'), null);
    assert.strictEqual(giKnowledgeBase.lookupCraft(''), null);
    assert.strictEqual(giKnowledgeBase.lookupCraft(undefined), null);
  });

  // -------------------------------------------------------------------------
  // 2. Deterministic Evidence Rule Engine — Safety & Conservative Governance
  // -------------------------------------------------------------------------
  it('4. Legitimate Channapatna product evaluates statutory factors and routes to manual review without auto-approval', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Rocking Horse',
        giCategory: 'Wooden Toys & Craft (GI-91)',
        placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
        photoReuseDetected: false
      },
      { fullName: 'Shivaraj Kumar' }
    );

    assert.strictEqual(report.catalogVersion, '1.0.0');
    assert.strictEqual(report.matchedCraftOfficialName, 'Channapatna Toys & Dolls');
    assert.strictEqual(report.giApplicationNumber, 23);

    // 1. Statutory GI status: verified_valid (authoritative_direct)
    const statItem = report.evidenceItems.find((e) => e.evidenceType === 'gi_statutory_status');
    assert.ok(statItem);
    assert.strictEqual(statItem.outcome, 'verified_valid');
    assert.strictEqual(statItem.confidenceLevel, 'authoritative_direct');

    // 2. Geographic eligibility: verified_valid (documented_secondary - declared origin matches taluk)
    const geogItem = report.evidenceItems.find((e) => e.evidenceType === 'geographic_eligibility');
    assert.ok(geogItem);
    assert.strictEqual(geogItem.outcome, 'verified_valid');
    assert.strictEqual(geogItem.confidenceLevel, 'documented_secondary');

    // 3. Authorized user status: inconclusive (artisan not in snapshot, live API unavailable)
    const auItem = report.evidenceItems.find((e) => e.evidenceType === 'authorized_user_status');
    assert.ok(auItem);
    assert.strictEqual(auItem.outcome, 'inconclusive');
    assert.strictEqual(auItem.confidenceLevel, 'unverified');
    assert.ok(auItem.limitations.includes('Official Part B Authorized User list is published periodically'));

    // 4. Photographic integrity: verified_valid (zero photo reuse)
    const photoItem = report.evidenceItems.find((e) => e.evidenceType === 'photographic_integrity');
    assert.ok(photoItem);
    assert.strictEqual(photoItem.outcome, 'verified_valid');

    // CONSERVATIVE GOVERNANCE: MUST NOT AUTO-APPROVE!
    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
    assert.ok(report.decision.decisionReason.includes('Product requires GI Admin inspection'));
    assert.ok(report.decision.unmetRequirements.some((u) => u.includes('curated official Part B Authorized User snapshot')));
  });

  it('5. Out-of-boundary origin is marked verified_invalid and kept for admin review without auto-rejecting', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Toy',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Surat, Gujarat', // Clearly outside Karnataka
        photoReuseDetected: false
      },
      { fullName: 'Artisan Workshop' }
    );

    const geogItem = report.evidenceItems.find((e) => e.evidenceType === 'geographic_eligibility');
    assert.ok(geogItem);
    assert.strictEqual(geogItem.outcome, 'verified_invalid');
    assert.strictEqual(geogItem.confidenceLevel, 'documented_secondary');

    // SAFETY RULE: Does NOT auto-reject in Phase 2.1
    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
    assert.ok(report.decision.unmetRequirements.some((u) => u.includes('outside the statutory geographical area')));
  });

  it('6. Missing GI Category or Place of Origin routes to correction_requested with actionable prompts', () => {
    // Missing GI Category
    const missingCatReport = giEvidenceEngine.evaluateProductEvidence({
      productName: 'Unnamed Craft',
      giCategory: '',
      placeOfOrigin: 'Channapatna, Karnataka'
    });

    assert.strictEqual(missingCatReport.decision.recommendedAction, 'correction_requested');
    assert.ok(missingCatReport.decision.missingEvidencePrompts.some((p) => p.includes('specify the registered Geographical Indication category')));

    const statItem = missingCatReport.evidenceItems.find((e) => e.evidenceType === 'gi_statutory_status');
    assert.strictEqual(statItem?.outcome, 'source_unavailable');

    // Missing Place of Origin
    const missingOriginReport = giEvidenceEngine.evaluateProductEvidence({
      productName: 'Channapatna Horse',
      giCategory: 'Wooden Toys & Craft',
      placeOfOrigin: ''
    });

    assert.strictEqual(missingOriginReport.decision.recommendedAction, 'correction_requested');
    assert.ok(missingOriginReport.decision.missingEvidencePrompts.some((p) => p.includes('Provide specific workshop address')));
  });

  it('7. Exact and perceptual photograph reuse are cleanly caught as verified_invalid in photographic evidence', () => {
    // Exact photo match
    const exactReport = giEvidenceEngine.evaluateProductEvidence({
      productName: 'Channapatna Horse',
      giCategory: 'Wooden Toys & Craft',
      placeOfOrigin: 'Channapatna, Karnataka',
      exactPhotoMatchDetected: true
    });

    const exactPhotoItem = exactReport.evidenceItems.find((e) => e.evidenceType === 'photographic_integrity');
    assert.strictEqual(exactPhotoItem?.outcome, 'verified_invalid');
    assert.strictEqual(exactPhotoItem?.confidenceLevel, 'authoritative_direct');
    assert.ok(exactReport.decision.unmetRequirements.some((u) => u.includes('duplicate photograph reuse')));

    // Perceptual photo match
    const perceptualReport = giEvidenceEngine.evaluateProductEvidence({
      productName: 'Channapatna Horse',
      giCategory: 'Wooden Toys & Craft',
      placeOfOrigin: 'Channapatna, Karnataka',
      perceptualPhotoMatchDetected: true
    });

    const percPhotoItem = perceptualReport.evidenceItems.find((e) => e.evidenceType === 'photographic_integrity');
    assert.strictEqual(percPhotoItem?.outcome, 'verified_invalid');
    assert.strictEqual(percPhotoItem?.confidenceLevel, 'documented_secondary');
  });

  it('8. Matched Authorized User in curated snapshot assigns authoritative_direct confidence to AU factor', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Guild Toy',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka'
      },
      { fullName: 'Master Craftsman Channapatna Artisans Guild', isApproved: true } // Present in verified snapshot with approved account
    );

    const auItem = report.evidenceItems.find((e) => e.evidenceType === 'authorized_user_status');
    assert.ok(auItem);
    assert.strictEqual(auItem.outcome, 'verified_valid');
    assert.strictEqual(auItem.confidenceLevel, 'authoritative_direct');
    assert.strictEqual(auItem.details.auNumber, 'AU/23/1');

    // Still manual_review_required in Phase 2.1 because full automated approval is not yet enabled
    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
  });

  // -------------------------------------------------------------------------
  // Phase 2.2: Multi-Factor Evidence-First Evaluation Tests
  // -------------------------------------------------------------------------
  it('9. Supported craft with complete declared evidence evaluates all 5 factors and routes to manual_review_required', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Wooden Stacking Rings',
        giCategory: 'Wooden Toys & Craft (GI-91)',
        placeOfOrigin: 'Channapatna Taluk, Ramanagara District, Karnataka',
        description:
          'Handcrafted on traditional lathe using Wrightia tinctoria (Aale mara) ivory wood, coated with natural lac resin and non-toxic vegetable dyes.'
      },
      { fullName: 'Shivaraj Artisans' },
      {
        photoReuseDetected: false,
        exactPhotoMatchDetected: false,
        perceptualPhotoMatchDetected: false,
        blockchainConflictDetected: false,
        maxSimilarityScore: 28.5,
        duplicateStatus: 'clear'
      }
    );

    // 1. Statutory GI status
    const statItem = report.evidenceItems.find((e) => e.evidenceType === 'gi_statutory_status');
    assert.ok(statItem);
    assert.strictEqual(statItem.outcome, 'verified_valid');
    assert.strictEqual(statItem.confidenceLevel, 'authoritative_direct');
    assert.ok(statItem.explanation.includes('Channapatna Toys & Dolls'));
    assert.ok(statItem.sourceCitation.includes('Gazette Journal No. 7 & 12'));

    // 2. Authorized user status (unlisted artisan)
    const auItem = report.evidenceItems.find((e) => e.evidenceType === 'authorized_user_status');
    assert.ok(auItem);
    assert.strictEqual(auItem.outcome, 'inconclusive');
    assert.strictEqual(auItem.confidenceLevel, 'unverified');
    assert.ok(auItem.explanation.includes('does not prove artisan is unauthorized'));

    // 3. Geographic eligibility
    const geogItem = report.evidenceItems.find((e) => e.evidenceType === 'geographic_eligibility');
    assert.ok(geogItem);
    assert.strictEqual(geogItem.outcome, 'verified_valid');
    assert.strictEqual(geogItem.confidenceLevel, 'documented_secondary');
    assert.ok(geogItem.limitations.includes('Self-declared location does not constitute authoritative proof'));

    // 4. Craft specification (materials & technique)
    const craftItem = report.evidenceItems.find((e) => e.evidenceType === 'craft_specification');
    assert.ok(craftItem);
    assert.strictEqual(craftItem.outcome, 'verified_valid');
    assert.strictEqual(craftItem.confidenceLevel, 'self_declared');
    assert.ok(craftItem.explanation.includes('Wrightia tinctoria'));
    assert.ok(craftItem.limitations.includes('cannot be treated as authoritative chemical proof'));

    // 5A. Photographic integrity
    const photoItem = report.evidenceItems.find((e) => e.evidenceType === 'photographic_integrity');
    assert.ok(photoItem);
    assert.strictEqual(photoItem.outcome, 'verified_valid');
    assert.strictEqual(photoItem.confidenceLevel, 'authoritative_direct');

    // 5B. Visual motif analysis
    const motifItem = report.evidenceItems.find((e) => e.evidenceType === 'visual_motif_analysis');
    assert.ok(motifItem);
    assert.strictEqual(motifItem.outcome, 'verified_valid');
    assert.strictEqual(motifItem.confidenceLevel, 'documented_secondary');

    // 5C. Blockchain provenance
    const bcItem = report.evidenceItems.find((e) => e.evidenceType === 'blockchain_provenance');
    assert.ok(bcItem);
    assert.strictEqual(bcItem.outcome, 'verified_valid');
    assert.strictEqual(bcItem.confidenceLevel, 'authoritative_direct');

    // Conservative decision: NEVER auto-approves
    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
  });

  it('10. Unknown / unsupported GI category marks statutory status as source_unavailable and suppresses visual motif analysis', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Kashmiri Pashmina Shawl',
        giCategory: 'Kashmiri Shawls & Textiles',
        placeOfOrigin: 'Srinagar, Jammu & Kashmir',
        description: 'Fine hand-spun pashmina wool shawl with needle embroidery.'
      },
      { fullName: 'Himalayan Artisans' }
    );

    assert.strictEqual(report.matchedCraftOfficialName, null);
    assert.strictEqual(report.giApplicationNumber, null);

    const statItem = report.evidenceItems.find((e) => e.evidenceType === 'gi_statutory_status');
    assert.ok(statItem);
    assert.strictEqual(statItem.outcome, 'inconclusive');
    assert.strictEqual(statItem.confidenceLevel, 'unverified');

    const craftItem = report.evidenceItems.find((e) => e.evidenceType === 'craft_specification');
    assert.ok(craftItem);
    assert.strictEqual(craftItem.outcome, 'source_unavailable');

    const motifItem = report.evidenceItems.find((e) => e.evidenceType === 'visual_motif_analysis');
    assert.ok(motifItem);
    assert.strictEqual(motifItem.outcome, 'source_unavailable');
    assert.ok(motifItem.explanation.includes('Visual-motif similarity screening is unavailable without an established GI craft category'));

    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
    assert.ok(report.decision.unmetRequirements.some((u) => u.includes('is not recognized')));
  });

  it('11. Missing artisan authorization evidence is inconclusive and never treated as proof of unauthorized artisan', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Spinning Top',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
        description: 'Traditional lathe turned toy made from Aale mara wood and vegetable dyes.'
      },
      null // No artisan record supplied
    );

    const auItem = report.evidenceItems.find((e) => e.evidenceType === 'authorized_user_status');
    assert.ok(auItem);
    assert.strictEqual(auItem.outcome, 'inconclusive');
    assert.strictEqual(auItem.confidenceLevel, 'unverified');
    assert.ok(auItem.explanation.includes('does not prove artisan is unauthorized'));
    assert.ok(auItem.explanation.includes('cooperative societies'));
  });

  it('12. Origin outside verified statutory boundary is marked verified_invalid and kept for admin review without auto-rejecting', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Lacquer Toy',
        giCategory: 'Wooden Toys & Craft (GI-91)',
        placeOfOrigin: 'Surat, Gujarat', // Clearly outside Karnataka
        description: 'Turned wooden toy coated in vegetable lac dye.'
      },
      { fullName: 'Western Craft Workshop' }
    );

    const geogItem = report.evidenceItems.find((e) => e.evidenceType === 'geographic_eligibility');
    assert.ok(geogItem);
    assert.strictEqual(geogItem.outcome, 'verified_invalid');
    assert.strictEqual(geogItem.confidenceLevel, 'documented_secondary');
    assert.ok(geogItem.explanation.includes('outside the statutory geographical area'));

    // CONSERVATIVE SAFETY RULE: Must NOT auto-reject!
    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
    assert.ok(report.decision.unmetRequirements.some((u) => u.includes('outside the statutory geographical area')));
  });

  it('13. Missing materials or process information yields inconclusive craft specification and prompts for required disclosures', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Toy Car',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'A beautiful traditional toy for toddlers to play with.' // Generic, missing wood & lac mentions
      },
      { fullName: 'Artisan Workshop' }
    );

    const craftItem = report.evidenceItems.find((e) => e.evidenceType === 'craft_specification');
    assert.ok(craftItem);
    assert.strictEqual(craftItem.outcome, 'inconclusive');
    assert.strictEqual(craftItem.confidenceLevel, 'unverified');
    assert.ok(craftItem.missingInfoOrNextAction.includes('confirm whether Wrightia tinctoria and natural vegetable lac dyes were used'));
    assert.ok(report.decision.missingEvidencePrompts.some((p) => p.includes('Declare specific traditional wood species')));
  });

  it('14. Prohibited materials in craft description produce verified_invalid craft specification without auto-rejection', () => {
    const report = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Style Figure',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Made from molded plastic parts with synthetic enamel paint.'
      },
      { fullName: 'Modern Toy Maker' }
    );

    const craftItem = report.evidenceItems.find((e) => e.evidenceType === 'craft_specification');
    assert.ok(craftItem);
    assert.strictEqual(craftItem.outcome, 'verified_invalid');
    assert.strictEqual(craftItem.confidenceLevel, 'self_declared');
    assert.ok(craftItem.explanation.includes('synthetic or non-traditional materials incompatible with statutory standard'));

    // CONSERVATIVE SAFETY RULE: Routed to admin inspection, NOT auto-rejected
    assert.strictEqual(report.decision.recommendedAction, 'manual_review_required');
    assert.ok(report.decision.unmetRequirements.some((u) => u.includes('do not comply with traditional GI standard')));
  });

  it('15. Photo reuse produces verified_invalid photographic evidence while high CLIP similarity produces inconclusive motif conformity', () => {
    // 15A. Exact photo reuse
    const photoReuseReport = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Rocking Horse',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Lathe turned Wrightia tinctoria wood with natural lac.'
      },
      { fullName: 'Artisan A' },
      {
        exactPhotoMatchDetected: true,
        photoReuseDetected: true,
        maxSimilarityScore: 45.0
      }
    );

    const photoItem = photoReuseReport.evidenceItems.find((e) => e.evidenceType === 'photographic_integrity');
    assert.ok(photoItem);
    assert.strictEqual(photoItem.outcome, 'verified_invalid');
    assert.strictEqual(photoItem.confidenceLevel, 'authoritative_direct');
    assert.ok(photoItem.explanation.includes('photograph reuse detected'));

    // 15B. High CLIP visual score (>= 92%) without photo reuse
    const motifReport = giEvidenceEngine.evaluateProductEvidence(
      {
        productName: 'Channapatna Traditional Horse',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Lathe turned Wrightia tinctoria wood with natural lac.'
      },
      { fullName: 'Artisan B' },
      {
        exactPhotoMatchDetected: false,
        perceptualPhotoMatchDetected: false,
        photoReuseDetected: false,
        maxSimilarityScore: 94.5,
        duplicateStatus: 'flagged'
      }
    );

    const motifItem = motifReport.evidenceItems.find((e) => e.evidenceType === 'visual_motif_analysis');
    assert.ok(motifItem);
    assert.strictEqual(motifItem.outcome, 'inconclusive');
    assert.strictEqual(motifItem.confidenceLevel, 'documented_secondary');
    assert.ok(motifItem.explanation.includes('Traditional GI designs legitimately share cultural motifs'));
    assert.ok(motifItem.limitations.includes('never treated as proof of fraud'));
    assert.strictEqual(motifReport.decision.recommendedAction, 'manual_review_required');
  });

  it('16. Evidence evaluation handles unexpected exceptions safely and returns structured fallback report', () => {
    // Pass malformed product that causes access errors
    const malformedInput: any = {
      get giCategory(): string {
        throw new Error('Simulated memory/parsing error');
      }
    };

    const fallbackReport = giEvidenceEngine.evaluateProductEvidence(malformedInput);
    assert.ok(fallbackReport);
    assert.strictEqual(fallbackReport.decision.recommendedAction, 'manual_review_required');
    assert.ok(fallbackReport.decision.decisionReason.includes('Evidence evaluation failed safely'));
    assert.ok(fallbackReport.evaluationLimitations.includes('Fallback report generated'));

    const errItem = fallbackReport.evidenceItems[0];
    assert.strictEqual(errItem.outcome, 'inconclusive');
    assert.strictEqual(errItem.confidenceLevel, 'unverified');
    assert.ok(errItem.explanation.includes('Simulated memory/parsing error'));
  });

  it('17. Existing approval and QR safeguards remain completely intact and functional', () => {
    // QR code is strictly disabled when status is not approved
    assert.strictEqual(isProductQREligible('pending', 'registered'), false);
    assert.strictEqual(isProductQREligible('flagged', 'registered'), false);
    assert.strictEqual(isProductQREligible('rejected', 'registered'), false);
    assert.strictEqual(isProductQREligible('correction_requested', 'registered'), false);

    // QR code is strictly disabled when blockchain is not registered
    assert.strictEqual(isProductQREligible('approved', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('approved', 'pending'), false);
    assert.strictEqual(isProductQREligible('approved', 'failed'), false);
    assert.strictEqual(isProductQREligible('approved', undefined), false);

    // QR code is ONLY enabled when BOTH approved AND registered
    assert.strictEqual(isProductQREligible('approved', 'registered'), true);
    assert.strictEqual(isProductQREligible('Approved', 'Registered'), true);
  });
});
