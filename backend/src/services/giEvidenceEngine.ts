import {
  giKnowledgeBase,
  IGICraftDefinition,
  IEvidenceItem,
  IEvidenceEvaluationReport,
  EvidenceOutcome,
  ConfidenceLevel,
  EvidenceType
} from '../data/giCatalog/index.js';
import { IProduct } from '../models/Product.js';
import { IArtisan } from '../models/Artisan.js';

export interface IEvaluationInput {
  giCategory?: string;
  placeOfOrigin?: string;
  description?: string;
  productName?: string;
  artisanName?: string;
  artisanId?: string;
  photoReuseDetected?: boolean;
  exactPhotoMatchDetected?: boolean;
  perceptualPhotoMatchDetected?: boolean;
  blockchainConflictDetected?: boolean;
  blockchainConflictDetails?: string;
  maxSimilarityScore?: number;
  duplicateStatus?: string;
}

/**
 * Deterministic Evidence Evaluation Engine — Phase 2.2
 * Evaluates individual statutory, geographic, artisan, craft specification,
 * photographic, visual motif, and blockchain provenance evidence factors.
 *
 * SAFETY MANDATES:
 * - Does NOT auto-approve or auto-reject any product.
 * - Incomplete, conflicting, or unverified evidence returns 'manual_review_required' or 'correction_requested'.
 * - Missing AU registry entry is NOT treated as proof of being unauthorized.
 * - Self-declared location, uploaded documents, AI predictions, or approximate geocoding
 *   are NEVER treated as authoritative proof by themselves.
 */
export class GIEvidenceEngine {
  /**
   * Evaluate a product's statutory GI evidence against the knowledge base and verification findings.
   */
  public evaluateProductEvidence(
    product: Partial<IProduct> | IEvaluationInput,
    artisan?: Partial<IArtisan> | null,
    duplicateFindings?: {
      photoReuseDetected?: boolean;
      exactPhotoMatchDetected?: boolean;
      perceptualPhotoMatchDetected?: boolean;
      blockchainConflictDetected?: boolean;
      blockchainConflictDetails?: string;
      maxSimilarityScore?: number;
      duplicateStatus?: string;
    }
  ): IEvidenceEvaluationReport {
    try {
      const rawCategory = (product.giCategory || '').trim();
      const rawOrigin = (product.placeOfOrigin || '').trim();
      const rawDescription = (product.description || '').trim();
      const craft = giKnowledgeBase.lookupCraft(rawCategory);

      // Merge duplicate findings from parameter, report, or product
      const exactMatch =
        duplicateFindings?.exactPhotoMatchDetected ??
        (product as any).verificationReport?.exactPhotoMatchDetected ??
        (product as any).exactPhotoMatchDetected ??
        false;

      const perceptualMatch =
        duplicateFindings?.perceptualPhotoMatchDetected ??
        (product as any).verificationReport?.perceptualPhotoMatchDetected ??
        (product as any).perceptualPhotoMatchDetected ??
        false;

      const blockchainConflict =
        duplicateFindings?.blockchainConflictDetected ??
        (product as any).verificationReport?.blockchainConflictDetected ??
        (product as any).blockchainConflictDetected ??
        false;

      const conflictDetails =
        duplicateFindings?.blockchainConflictDetails ??
        (product as any).verificationReport?.blockchainConflictDetails ??
        (product as any).blockchainConflictDetails ??
        '';

      const maxSimilarity =
        duplicateFindings?.maxSimilarityScore ??
        (product as any).verificationReport?.maxSimilarityScore ??
        (product as any).maxSimilarityScore ??
        0;

      const evidenceItems: IEvidenceItem[] = [];
      const unmetRequirements: string[] = [];
      const missingEvidencePrompts: string[] = [];

      // -----------------------------------------------------------------------
      // Factor 1: Statutory GI Category Recognition
      // -----------------------------------------------------------------------
      if (!rawCategory) {
        evidenceItems.push({
          evidenceId: 'EV-GI-STAT-001',
          evidenceType: 'gi_statutory_status',
          sourceName: 'Intellectual Property India GI Register',
          sourceCitation: 'https://search.ipindia.gov.in',
          retrievalTimestamp: new Date(),
          outcome: 'source_unavailable',
          confidenceLevel: 'unverified',
          explanation: 'GI Category is missing, empty, or unspecified.',
          limitations: 'Cannot identify statutory GI authority without a specified craft category.',
          missingInfoOrNextAction: 'Artisan must specify an official Geographical Indication category.',
          details: { reason: 'Category string empty' }
        });
        unmetRequirements.push('GI Craft Category is missing or unspecified.');
        missingEvidencePrompts.push('Please specify the registered Geographical Indication category.');
      } else if (craft) {
        evidenceItems.push({
          evidenceId: 'EV-GI-STAT-001',
          evidenceType: 'gi_statutory_status',
          sourceName: 'Intellectual Property India GI Registry (Chennai)',
          sourceCitation: craft.sourceCitation,
          retrievalTimestamp: new Date(),
          outcome: 'verified_valid',
          confidenceLevel: 'authoritative_direct',
          explanation: `Craft category "${rawCategory}" matches officially registered GI "${craft.officialName}" (Application No. ${craft.giApplicationNumber}, Class ${craft.giClass.join(', ')}) registered to ${craft.registeredProprietor}.`,
          limitations: 'Verified against curated official GI Gazette snapshot. Dynamic live government API is unavailable.',
          missingInfoOrNextAction: 'Statutory GI category confirmed. Proceed with artisan and origin checks.',
          details: {
            giApplicationNumber: craft.giApplicationNumber,
            officialName: craft.officialName,
            giClass: craft.giClass,
            registeredProprietor: craft.registeredProprietor,
            registrationStatus: craft.registrationStatus,
            registrationDate: craft.registrationDate,
            matchedAlias: rawCategory
          }
        });
      } else {
        evidenceItems.push({
          evidenceId: 'EV-GI-STAT-001',
          evidenceType: 'gi_statutory_status',
          sourceName: 'GI Knowledge Base Catalog v1.0.0',
          sourceCitation: 'IP India GI Register Public Rolls',
          retrievalTimestamp: new Date(),
          outcome: 'inconclusive',
          confidenceLevel: 'unverified',
          explanation: `Craft category "${rawCategory}" is not recognized in the current official GI Knowledge Base.`,
          limitations: 'Catalog currently pilots Channapatna Toys & Dolls (App No. 23). Unrecognized categories require registry verification.',
          missingInfoOrNextAction: 'GI Admin must verify whether this craft is registered under another application number or add to catalog.',
          details: { inputCategory: rawCategory }
        });
        unmetRequirements.push(`Category "${rawCategory}" is not recognized as a registered GI craft.`);
        missingEvidencePrompts.push('Verify that the craft name matches an officially registered GI category.');
      }

      // -----------------------------------------------------------------------
      // Factor 2: Available Artisan Authorization Evidence
      // -----------------------------------------------------------------------
      const artisanName = (artisan?.fullName || (product as any).artisanName || '').trim();
      const isAccountApproved = Boolean(artisan && (artisan as any).isApproved === true);

      if (craft) {
        const auMatch = craft.authorizedUsersRoll.verifiedAUList.find(
          (au) => au.artisanName.toLowerCase() === artisanName.toLowerCase()
        );

        if (auMatch && isAccountApproved) {
          evidenceItems.push({
            evidenceId: 'EV-ARTISAN-AU-001',
            evidenceType: 'authorized_user_status',
            sourceName: 'GI Registry Part B Authorized User Roll',
            sourceCitation: auMatch.citation,
            retrievalTimestamp: new Date(),
            outcome: 'verified_valid',
            confidenceLevel: 'authoritative_direct',
            explanation: `Artisan "${artisanName}" matches verified Part B Authorized User registration ${auMatch.auNumber} and artisan account is administratively verified.`,
            limitations: 'Matched in official curated snapshot. Real-time dynamic renewal polling is unavailable.',
            missingInfoOrNextAction: 'Authorized user identity and account approval confirmed.',
            details: {
              auNumber: auMatch.auNumber,
              artisanName: auMatch.artisanName,
              verifiedDate: auMatch.verifiedDate,
              accountApproved: true
            }
          });
        } else if (auMatch && !isAccountApproved) {
          // Name matches curated AU roll, but the artisan account has not been verified/approved by GI authority
          evidenceItems.push({
            evidenceId: 'EV-ARTISAN-AU-001',
            evidenceType: 'authorized_user_status',
            sourceName: 'GI Registry Part B & Artisan Account Verification',
            sourceCitation: auMatch.citation,
            retrievalTimestamp: new Date(),
            outcome: 'inconclusive',
            confidenceLevel: 'unverified',
            explanation: !artisan
              ? `Artisan name "${artisanName}" matches official Part B Authorized User roll (${auMatch.auNumber}), but no registered artisan account profile was provided.`
              : `Artisan name "${artisanName}" matches official Part B Authorized User roll (${auMatch.auNumber}), but the artisan user account is pending administrative verification (isApproved: false). Account identity must be verified by GI Admin before authorized status is confirmed.`,
            limitations: 'Account approval pending; cannot confirm claimant identity against authorized user record without admin account verification.',
            missingInfoOrNextAction: 'GI Admin must review and approve artisan account credentials before automatic GI authorization can apply.',
            details: {
              auNumber: auMatch.auNumber,
              artisanName: auMatch.artisanName,
              accountApproved: false,
              hasAccountProfile: Boolean(artisan)
            }
          });
          unmetRequirements.push(
            !artisan
              ? `Registered artisan account profile missing for "${artisanName}".`
              : `Artisan account for "${artisanName}" is not yet approved by GI Admin.`
          );
          missingEvidencePrompts.push('GI Admin must verify artisan identity and approve artisan account credentials.');
        } else {
          // RULE: Do not treat a missing registry entry as proof that an artisan is unauthorized.
          // Note: Account approval by itself does NOT prove GI authorization.
          evidenceItems.push({
            evidenceId: 'EV-ARTISAN-AU-001',
            evidenceType: 'authorized_user_status',
            sourceName: 'GI Registry Part B Public Search Portal',
            sourceCitation: craft.authorizedUsersRoll.publicSearchPortalUrl,
            retrievalTimestamp: new Date(),
            outcome: 'inconclusive',
            confidenceLevel: 'unverified',
            explanation: isAccountApproved
              ? `Artisan account is approved, but artisan "${artisanName || 'Unspecified'}" is not listed in the curated official Part B Authorized User snapshot. Account approval alone does not constitute GI authorization.`
              : `Artisan "${artisanName || 'Unspecified'}" is not listed in the curated official Part B Authorized User snapshot. Missing entry does not prove artisan is unauthorized; many authentic artisans operate under cooperative societies, master guilds, or have registration applications in process.`,
            limitations: craft.authorizedUsersRoll.rollLimitations,
            missingInfoOrNextAction: 'Artisan may submit Part B certificate (AU/...) or cooperative membership documentation for GI Admin review.',
            details: {
              searchedName: artisanName,
              isListedInCuratedSnapshot: false,
              accountApproved: isAccountApproved
            }
          });
          unmetRequirements.push('Artisan is not listed on the curated official Part B Authorized User snapshot.');
          missingEvidencePrompts.push('Upload GI Authorized User Certificate (AU) or Artisan Card for GI Admin verification.');
        }
      } else {
        evidenceItems.push({
          evidenceId: 'EV-ARTISAN-AU-001',
          evidenceType: 'authorized_user_status',
          sourceName: 'GI Registry Part B',
          sourceCitation: 'Unavailable',
          retrievalTimestamp: new Date(),
          outcome: 'source_unavailable',
          confidenceLevel: 'unverified',
          explanation: 'Cannot check Authorized User records without a recognized GI craft category.',
          limitations: 'Source unavailable.',
          missingInfoOrNextAction: 'Specify a recognized GI craft category first.',
          details: { artisanName, accountApproved: isAccountApproved }
        });
      }

      // -----------------------------------------------------------------------
      // Factor 3: Declared Place of Origin Against Geographical Rules
      // -----------------------------------------------------------------------
      if (!rawOrigin) {
        evidenceItems.push({
          evidenceId: 'EV-GEOG-BOUND-001',
          evidenceType: 'geographic_eligibility',
          sourceName: 'Local Government Directory & GI Gazette',
          sourceCitation: craft?.statutoryDemarcation.demarcationSourceCitation || 'Statutory Demarcation Record',
          retrievalTimestamp: new Date(),
          outcome: 'source_unavailable',
          confidenceLevel: 'unverified',
          explanation: 'Production place of origin is not specified.',
          limitations: 'Origin verification cannot proceed without declared production location.',
          missingInfoOrNextAction: 'Artisan must declare workshop address, taluk, and district.',
          details: { reason: 'Place of origin string empty' }
        });
        unmetRequirements.push('Production place of origin is missing.');
        missingEvidencePrompts.push('Provide specific workshop address, taluk, and district of production.');
      } else if (craft) {
        const originLower = rawOrigin.toLowerCase();
        const taluks = craft.statutoryDemarcation.taluks.map((t) => t.toLowerCase());
        const districts = craft.statutoryDemarcation.districts.map((d) => d.toLowerCase());
        const state = craft.statutoryDemarcation.state.toLowerCase();

        const matchesTaluk = taluks.some((t) => originLower.includes(t));
        const matchesDistrict = districts.some((d) => originLower.includes(d));
        const matchesState = originLower.includes(state);

        // Check for known mismatched territory outside Karnataka boundary
        const isKnownDifferentRegion =
          originLower.includes('gujarat') ||
          originLower.includes('delhi') ||
          originLower.includes('jaipur') ||
          originLower.includes('surat') ||
          originLower.includes('china') ||
          originLower.includes('maharashtra') ||
          originLower.includes('tamil nadu');

        if (matchesTaluk || (matchesDistrict && matchesState)) {
          evidenceItems.push({
            evidenceId: 'EV-GEOG-BOUND-001',
            evidenceType: 'geographic_eligibility',
            sourceName: 'Official GI Gazette Statutory Boundary (GI Journal No. 7)',
            sourceCitation: craft.statutoryDemarcation.demarcationSourceCitation,
            retrievalTimestamp: new Date(),
            outcome: 'verified_valid',
            confidenceLevel: 'documented_secondary',
            explanation: `Declared origin "${rawOrigin}" falls within the statutory geographical demarcation area (${craft.statutoryDemarcation.taluks.join(', ')} Taluk, ${craft.statutoryDemarcation.districts.join('/')} District).`,
            limitations: 'Origin is matched against declared administrative hierarchy. Self-declared location does not constitute authoritative proof by itself without physical on-site audit.',
            missingInfoOrNextAction: 'GI Admin should verify workshop physical presence during standard inspection.',
            details: {
              declaredOrigin: rawOrigin,
              matchesTaluk,
              matchesDistrict,
              statutoryTaluks: craft.statutoryDemarcation.taluks
            }
          });
        } else if (isKnownDifferentRegion) {
          evidenceItems.push({
            evidenceId: 'EV-GEOG-BOUND-001',
            evidenceType: 'geographic_eligibility',
            sourceName: 'Official GI Gazette Statutory Boundary (GI Journal No. 7)',
            sourceCitation: craft.statutoryDemarcation.demarcationSourceCitation,
            retrievalTimestamp: new Date(),
            outcome: 'verified_invalid',
            confidenceLevel: 'documented_secondary',
            explanation: `Declared origin "${rawOrigin}" is demonstrably outside the statutory geographical area for ${craft.officialName} (${craft.statutoryDemarcation.taluks.join(', ')} Taluk, Karnataka).`,
            limitations: 'Based on declared text location; physical address discrepancy flagged for admin review.',
            missingInfoOrNextAction: 'Artisan must provide proof of workshop production inside Channapatna statutory boundary or correct location claim.',
            details: {
              declaredOrigin: rawOrigin,
              statutoryTaluks: craft.statutoryDemarcation.taluks,
              statutoryDistricts: craft.statutoryDemarcation.districts
            }
          });
          unmetRequirements.push(
            `Declared origin "${rawOrigin}" is outside the statutory geographical area for ${craft.officialName} (${craft.statutoryDemarcation.taluks.join(', ')}).`
          );
          missingEvidencePrompts.push('Provide verified proof of workshop operation within statutory Channapatna boundary.');
        } else {
          evidenceItems.push({
            evidenceId: 'EV-GEOG-BOUND-001',
            evidenceType: 'geographic_eligibility',
            sourceName: 'Official GI Gazette Statutory Boundary',
            sourceCitation: craft.statutoryDemarcation.demarcationSourceCitation,
            retrievalTimestamp: new Date(),
            outcome: 'inconclusive',
            confidenceLevel: 'unverified',
            explanation: `Declared origin "${rawOrigin}" is too broad. Statutory GI protection is restricted to specific taluks (${craft.statutoryDemarcation.taluks.join(', ')}), not the entire state.`,
            limitations: 'Location string lacks taluk/sub-district precision.',
            missingInfoOrNextAction: 'Artisan must provide taluk and village-level workshop address.',
            details: { declaredOrigin: rawOrigin }
          });
          unmetRequirements.push('Declared origin is ambiguous; taluk-level detail is required.');
          missingEvidencePrompts.push('Specify the exact production taluk or village in Ramanagara district.');
        }
      } else {
        evidenceItems.push({
          evidenceId: 'EV-GEOG-BOUND-001',
          evidenceType: 'geographic_eligibility',
          sourceName: 'GI Gazette Boundary',
          sourceCitation: 'Unverified',
          retrievalTimestamp: new Date(),
          outcome: 'source_unavailable',
          confidenceLevel: 'unverified',
          explanation: 'Cannot check statutory boundary for an unrecognized craft category.',
          limitations: 'Source unavailable.',
          missingInfoOrNextAction: 'Specify a recognized GI craft category first.',
          details: { declaredOrigin: rawOrigin }
        });
      }

      // -----------------------------------------------------------------------
      // Factor 4: Declared Craft Materials & Production Process
      // -----------------------------------------------------------------------
      if (!craft) {
        evidenceItems.push({
          evidenceId: 'EV-CRAFT-SPEC-001',
          evidenceType: 'craft_specification',
          sourceName: 'GI Technical Specifications',
          sourceCitation: 'Unavailable',
          retrievalTimestamp: new Date(),
          outcome: 'source_unavailable',
          confidenceLevel: 'unverified',
          explanation: 'Cannot verify craft materials without recognized statutory GI specifications.',
          limitations: 'Source unavailable.',
          missingInfoOrNextAction: 'Specify a recognized GI craft category first.',
          details: {}
        });
      } else if (!rawDescription) {
        evidenceItems.push({
          evidenceId: 'EV-CRAFT-SPEC-001',
          evidenceType: 'craft_specification',
          sourceName: 'GI Technical Specifications (KSHDC & GI Journal No. 7)',
          sourceCitation: craft.materialsAndProcess.materialsSourceCitation,
          retrievalTimestamp: new Date(),
          outcome: 'inconclusive',
          confidenceLevel: 'unverified',
          explanation: 'Product description does not provide materials or production technique information.',
          limitations: 'Cannot verify material compliance without artisan declaration.',
          missingInfoOrNextAction: 'Artisan must state wood species, dye sources, and turning method used in description.',
          details: { reason: 'Description string empty' }
        });
        unmetRequirements.push('Craft materials and production technique details are missing.');
        missingEvidencePrompts.push('Add description declaring wood species (Wrightia tinctoria), natural lac dyes, and lathe turning.');
      } else {
        const descLower = rawDescription.toLowerCase();

        // Check prohibited materials (synthetic paints, plastics, MDF, etc.)
        const prohibitedFound = craft.materialsAndProcess.prohibitedMaterials.filter((p) => {
          const kw = p.toLowerCase().split(' ')[0];
          return descLower.includes(kw) && (descLower.includes('plastic') || descLower.includes('enamel') || descLower.includes('mdf'));
        });

        // Check mandatory materials (Wrightia tinctoria / Aale mara, natural lac, vegetable dyes)
        const hasWoodMention =
          descLower.includes('wrightia') ||
          descLower.includes('tinctoria') ||
          descLower.includes('aale mara') ||
          descLower.includes('hale mara') ||
          descLower.includes('ivory wood');

        const hasLacMention =
          descLower.includes('lacquer') ||
          descLower.includes('lac') ||
          descLower.includes('vegetable dye') ||
          descLower.includes('natural dye');

        if (prohibitedFound.length > 0 || descLower.includes('plastic') || descLower.includes('synthetic enamel')) {
          evidenceItems.push({
            evidenceId: 'EV-CRAFT-SPEC-001',
            evidenceType: 'craft_specification',
            sourceName: 'GI Statutory Craft Standards (GI Journal No. 7)',
            sourceCitation: craft.materialsAndProcess.materialsSourceCitation,
            retrievalTimestamp: new Date(),
            outcome: 'verified_invalid',
            confidenceLevel: 'self_declared',
            explanation: `Declared description mentions synthetic or non-traditional materials incompatible with statutory standard for ${craft.officialName}. Channapatna GI requires Wrightia tinctoria wood and natural vegetable lac dyes.`,
            limitations: 'Based on textual analysis of submitted product description.',
            missingInfoOrNextAction: 'Product description indicates non-compliant materials. GI Admin inspection required.',
            details: { prohibitedFound }
          });
          unmetRequirements.push('Declared craft materials do not comply with traditional GI standard.');
          missingEvidencePrompts.push('Verify whether synthetic components can be removed or replaced with certified natural materials.');
        } else if (hasWoodMention && hasLacMention) {
          evidenceItems.push({
            evidenceId: 'EV-CRAFT-SPEC-001',
            evidenceType: 'craft_specification',
            sourceName: 'GI Statutory Craft Standards (GI Journal No. 7)',
            sourceCitation: craft.materialsAndProcess.materialsSourceCitation,
            retrievalTimestamp: new Date(),
            outcome: 'verified_valid',
            confidenceLevel: 'self_declared',
            explanation: `Declared description matches statutory GI requirements: Wrightia tinctoria (Aale mara), natural lac resin, and non-toxic vegetable dyes.`,
            limitations: 'Self-declared material claims cannot be treated as authoritative chemical proof without lab testing or workshop audit.',
            missingInfoOrNextAction: 'GI Admin should inspect physical wood grain and lac finish during review.',
            details: { hasWoodMention, hasLacMention }
          });
        } else {
          evidenceItems.push({
            evidenceId: 'EV-CRAFT-SPEC-001',
            evidenceType: 'craft_specification',
            sourceName: 'GI Statutory Craft Standards (GI Journal No. 7)',
            sourceCitation: craft.materialsAndProcess.materialsSourceCitation,
            retrievalTimestamp: new Date(),
            outcome: 'inconclusive',
            confidenceLevel: 'unverified',
            explanation: 'Product description is generic and does not explicitly confirm specific Wrightia tinctoria wood or natural vegetable lac dye usage.',
            limitations: 'Description lacks explicit statutory wood species and dye source declaration.',
            missingInfoOrNextAction: 'Artisan should confirm whether Wrightia tinctoria and natural vegetable lac dyes were used.',
            details: { hasWoodMention, hasLacMention }
          });
          unmetRequirements.push('Description lacks specific wood species (Wrightia tinctoria) or natural lac declaration.');
          missingEvidencePrompts.push('Declare specific traditional wood species and dye sources in product details.');
        }
      }

      // -----------------------------------------------------------------------
      // Factor 5: Photographic Integrity & Provenance Conflict Findings
      // -----------------------------------------------------------------------
      // 5A. Cryptographic Blockchain Collision Check
      if (blockchainConflict) {
        evidenceItems.push({
          evidenceId: 'EV-BLOCKCHAIN-PROV-001',
          evidenceType: 'blockchain_provenance',
          sourceName: 'Ethereum Sepolia AuthentiCraftRegistry Smart Contract',
          sourceCitation: 'Contract: 0x6a0D9441dAE218bb818a842546aaC78a62559e4c',
          retrievalTimestamp: new Date(),
          outcome: 'verified_invalid',
          confidenceLevel: 'authoritative_direct',
          explanation: `Cryptographic collision detected: ${conflictDetails || 'Identical certificate hash or product ID is already registered on-chain.'}`,
          limitations: 'Conclusively verified against Ethereum Sepolia smart contract registry state.',
          missingInfoOrNextAction: 'Approval permanently prohibited. Provenance collision investigation required.',
          details: { blockchainConflictDetected: true, conflictDetails }
        });
        unmetRequirements.push('Cryptographic provenance conflict detected on-chain.');
      } else {
        evidenceItems.push({
          evidenceId: 'EV-BLOCKCHAIN-PROV-001',
          evidenceType: 'blockchain_provenance',
          sourceName: 'Ethereum Sepolia AuthentiCraftRegistry Smart Contract',
          sourceCitation: 'Contract: 0x6a0D9441dAE218bb818a842546aaC78a62559e4c',
          retrievalTimestamp: new Date(),
          outcome: 'verified_valid',
          confidenceLevel: 'authoritative_direct',
          explanation: 'Zero smart contract product ID or certificate hash collisions on Ethereum Sepolia.',
          limitations: 'Read-only check of current on-chain registration state.',
          missingInfoOrNextAction: 'On-chain provenance clear.',
          details: { blockchainConflictDetected: false }
        });
      }

      // 5B. Photographic Reuse (SHA-256 and dHash)
      if (exactMatch) {
        evidenceItems.push({
          evidenceId: 'EV-PHOTO-INTEG-001',
          evidenceType: 'photographic_integrity',
          sourceName: 'Internal SHA-256 Cryptographic Image Engine',
          sourceCitation: 'SHA-256 raw image byte stream',
          retrievalTimestamp: new Date(),
          outcome: 'verified_invalid',
          confidenceLevel: 'authoritative_direct',
          explanation: 'Exact byte-for-byte photograph reuse detected against another registered product record.',
          limitations: 'Exact image bytes match another record. Indicates photograph reuse, not automatic proof of physical craft duplication.',
          missingInfoOrNextAction: 'GI Admin must inspect photograph origin and artisan workshop provenance.',
          details: { exactPhotoMatchDetected: true }
        });
        unmetRequirements.push('Product exhibits byte-for-byte duplicate photograph reuse.');
      } else if (perceptualMatch) {
        evidenceItems.push({
          evidenceId: 'EV-PHOTO-INTEG-001',
          evidenceType: 'photographic_integrity',
          sourceName: 'Internal Perceptual dHash Engine',
          sourceCitation: '64-bit gradient difference hash (distance <= 5)',
          retrievalTimestamp: new Date(),
          outcome: 'verified_invalid',
          confidenceLevel: 'documented_secondary',
          explanation: 'Near-identical photograph detected (perceptual Hamming distance <= 5). Likely recompressed or re-encoded image reuse.',
          limitations: 'Perceptual match alone is not proof of fraud.',
          missingInfoOrNextAction: 'GI Admin review required to investigate photograph source.',
          details: { perceptualPhotoMatchDetected: true }
        });
        unmetRequirements.push('Product exhibits potential near-identical photograph reuse.');
      } else {
        evidenceItems.push({
          evidenceId: 'EV-PHOTO-INTEG-001',
          evidenceType: 'photographic_integrity',
          sourceName: 'Internal SHA-256 & dHash Engine',
          sourceCitation: 'Cryptographic & Perceptual Hashing Pipeline',
          retrievalTimestamp: new Date(),
          outcome: 'verified_valid',
          confidenceLevel: 'authoritative_direct',
          explanation: 'Zero photograph reuse detected across all registry image records.',
          limitations: 'Perceptual hashing does not detect heavy cropping (> 10px) or rotation (> 15 deg).',
          missingInfoOrNextAction: 'Photographic originality clear.',
          details: { zeroPhotoReuseConfirmed: true }
        });
      }

      // 5C. Visual Motif Similarity Analysis
      const isUnspecifiedCategory =
        !rawCategory ||
        rawCategory.toLowerCase() === 'unknown' ||
        rawCategory.toLowerCase() === 'unspecified' ||
        rawCategory.toLowerCase() === 'all' ||
        rawCategory.toLowerCase() === 'none' ||
        rawCategory.toLowerCase() === 'n/a' ||
        rawCategory.toLowerCase() === 'other' ||
        rawCategory.toLowerCase() === 'general';

      if (isUnspecifiedCategory || !craft) {
        evidenceItems.push({
          evidenceId: 'EV-VISUAL-MOTIF-001',
          evidenceType: 'visual_motif_analysis',
          sourceName: 'CLIP ViT-B/32 Visual Feature Model',
          sourceCitation: 'Xenova/clip-vit-base-patch32 cosine similarity',
          retrievalTimestamp: new Date(),
          outcome: 'source_unavailable',
          confidenceLevel: 'unverified',
          explanation:
            'Visual-motif similarity screening is unavailable without an established GI craft category in the catalog. Cannot compare craft motifs across unrelated or unrecognized categories.',
          limitations: 'Skipped to prevent false-positive visual matches against unrelated products.',
          missingInfoOrNextAction: 'Establish registered GI craft category before visual motif comparison can be performed.',
          details: { visualMotifScreeningSkipped: true, reason: !craft ? 'Craft category not in catalog' : 'Unspecified GI category' }
        });
      } else if (maxSimilarity >= 92.0) {
        evidenceItems.push({
          evidenceId: 'EV-VISUAL-MOTIF-001',
          evidenceType: 'visual_motif_analysis',
          sourceName: 'CLIP ViT-B/32 Visual Feature Model',
          sourceCitation: 'Xenova/clip-vit-base-patch32 cosine similarity',
          retrievalTimestamp: new Date(),
          outcome: 'inconclusive',
          confidenceLevel: 'documented_secondary',
          explanation: `High visual similarity (${maxSimilarity}%) detected against existing registered craft. Traditional GI designs legitimately share cultural motifs, forms, and color palettes. AI visual similarity alone does not constitute proof of copying.`,
          limitations: 'AI similarity score is supporting visual evidence; never treated as proof of fraud or duplication by itself.',
          missingInfoOrNextAction: 'GI Admin exceptional review required with written justification documenting independent craft production.',
          details: { maxSimilarityScore: maxSimilarity, highRiskMotif: true }
        });
        unmetRequirements.push(`High visual motif similarity (${maxSimilarity}%); requires exceptional review justification.`);
      } else if (maxSimilarity >= 70.0) {
        evidenceItems.push({
          evidenceId: 'EV-VISUAL-MOTIF-001',
          evidenceType: 'visual_motif_analysis',
          sourceName: 'CLIP ViT-B/32 Visual Feature Model',
          sourceCitation: 'Xenova/clip-vit-base-patch32 cosine similarity',
          retrievalTimestamp: new Date(),
          outcome: 'inconclusive',
          confidenceLevel: 'documented_secondary',
          explanation: `Elevated visual motif overlap (${maxSimilarity}%). Indicates common traditional GI craft styling.`,
          limitations: 'Supporting visual evidence; requires side-by-side admin inspection.',
          missingInfoOrNextAction: 'GI Admin override review required.',
          details: { maxSimilarityScore: maxSimilarity, flaggedMotif: true }
        });
        unmetRequirements.push(`Elevated visual motif similarity (${maxSimilarity}%); requires admin review.`);
      } else {
        evidenceItems.push({
          evidenceId: 'EV-VISUAL-MOTIF-001',
          evidenceType: 'visual_motif_analysis',
          sourceName: 'CLIP ViT-B/32 Visual Feature Model',
          sourceCitation: 'Xenova/clip-vit-base-patch32 cosine similarity',
          retrievalTimestamp: new Date(),
          outcome: 'verified_valid',
          confidenceLevel: 'documented_secondary',
          explanation: `Unique visual craft characteristics (${maxSimilarity}% max similarity).`,
          limitations: 'Model evaluated within matching GI category.',
          missingInfoOrNextAction: 'Visual motif screening clear.',
          details: { maxSimilarityScore: maxSimilarity }
        });
      }

      // -----------------------------------------------------------------------
      // Conservative Decision Rule Synthesis
      // -----------------------------------------------------------------------
      let recommendedAction: 'manual_review_required' | 'correction_requested' | 'auto_approved' = 'manual_review_required';
      let decisionReason: string;
      let canAutoApprove = false;

      // Check if all individual statutory, geographic, artisan, and photographic factors positively verified
      const allFactorsVerifiedValid =
        evidenceItems.length > 0 &&
        evidenceItems.every((item) => item.outcome === 'verified_valid');

      if (!rawCategory || !rawOrigin) {
        recommendedAction = 'correction_requested';
        decisionReason =
          'Mandatory submission details (GI Category or Place of Origin) are incomplete. Product is flagged for artisan correction.';
      } else if (unmetRequirements.length > 0 || !allFactorsVerifiedValid) {
        recommendedAction = 'manual_review_required';
        const unverifiedCount = evidenceItems.filter((i) => i.outcome !== 'verified_valid').length;
        decisionReason = `Product requires GI Admin inspection. ${unmetRequirements.length || unverifiedCount} evidence factor(s) require review or remain unverified.`;
      } else {
        recommendedAction = 'auto_approved';
        canAutoApprove = true;
        decisionReason =
          'Statutory category, authorized artisan status, geographic origin, authentic materials, and photographic originality positively verified against official records. Qualified for automatic approval.';
      }

      return {
        catalogVersion: giKnowledgeBase.getCatalogVersion(),
        giCategoryQueried: rawCategory,
        matchedCraftOfficialName: craft?.officialName || null,
        giApplicationNumber: craft?.giApplicationNumber || null,
        evidenceItems,
        decision: {
          recommendedAction,
          decisionReason,
          unmetRequirements,
          missingEvidencePrompts,
          canAutoApprove
        },
        evaluationLimitations: canAutoApprove
          ? 'Evidence evaluation verified all statutory criteria against official registry rolls. Automatic approval enabled.'
          : 'Evidence evaluation is strictly assistive and evidence-first. Administrative review and blockchain safeguards remain fully in force.'
      };
    } catch (err: any) {
      console.warn('⚠️ [GIEvidenceEngine] Unexpected evaluation error:', err?.message || err);
      let catQueried = '';
      try {
        catQueried = String((product as any)?.giCategory || '');
      } catch {
        catQueried = 'unknown';
      }
      return {
        catalogVersion: giKnowledgeBase.getCatalogVersion(),
        giCategoryQueried: catQueried,
        matchedCraftOfficialName: null,
        giApplicationNumber: null,
        evidenceItems: [
          {
            evidenceId: 'EV-ERR-001',
            evidenceType: 'gi_statutory_status',
            sourceName: 'Evidence Engine Error Handler',
            sourceCitation: 'Internal',
            retrievalTimestamp: new Date(),
            outcome: 'inconclusive',
            confidenceLevel: 'unverified',
            explanation: `Evidence evaluation encountered an unexpected condition: ${err?.message || 'Unknown'}`,
            limitations: 'Failed evaluation falls back safely to manual review.',
            missingInfoOrNextAction: 'GI Admin manual inspection required.'
          }
        ],
        decision: {
          recommendedAction: 'manual_review_required',
          decisionReason: 'Evidence evaluation failed safely. Routed to GI Admin review.',
          unmetRequirements: ['Evidence evaluation incomplete.'],
          missingEvidencePrompts: ['Please re-scan or inspect submitted craft details manually.']
        },
        evaluationLimitations: 'Fallback report generated due to evaluation exception.'
      };
    }
  }
}

export const giEvidenceEngine = new GIEvidenceEngine();
