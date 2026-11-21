import { IGICraftDefinition } from './types.js';

/**
 * Official Statutory GI Specification: Channapatna Toys & Dolls
 * Pilot GI Craft for AuthentiCraft Phase 2.1
 *
 * Ground Truth:
 * - Registered under The Geographical Indications of Goods (Registration & Protection) Act, 1999
 * - Application No: 23 (Class 28)
 * - Registered Proprietor: Karnataka State Handicrafts Development Corporation Limited (KSHDCL)
 * - Source Citation: Intellectual Property India GI Register, Journal No. 7 & 12
 * - Verification Date: 2026-10-26
 */
export const channapatnaCraftDefinition: IGICraftDefinition = {
  giApplicationNumber: 23,
  officialName: 'Channapatna Toys & Dolls',
  aliases: [
    'Wooden Toys & Craft',
    'Wooden Toys & Craft (GI-91)',
    'Channapatna Toys',
    'Channapatna Toys and Dolls',
    'Channapatna Lacware',
    'Channapatna Wooden Toys'
  ],
  giClass: [28],
  registrationStatus: 'registered',
  filingDate: '2005-02-07',
  registrationDate: '2006-03-23',
  registeredProprietor: 'Karnataka State Handicrafts Development Corporation Limited (KSHDCL)',
  statutoryDemarcation: {
    country: 'India',
    state: 'Karnataka',
    districts: ['Ramanagara', 'Bangalore Rural'],
    taluks: ['Channapatna'],
    approximateCoordinates: {
      latMin: 12.55,
      latMax: 12.75,
      lngMin: 77.10,
      lngMax: 77.30
    },
    isDemarcationVerified: true,
    demarcationSourceCitation:
      'Geographical Indications Journal No. 7 (September 2005), Government of India, Application No. 23, Part A, pp. 24-31'
  },
  materialsAndProcess: {
    mandatoryMaterials: [
      'Wrightia tinctoria (Aale mara / ivory wood)',
      'Purified natural lac resin (Kerria lacca)',
      'Natural non-toxic vegetable dyes (turmeric, indigo, kumkum/vermilion, katha)',
      'Pandanus odorifer (screwpine / Talegari) polishing leaves'
    ],
    prohibitedMaterials: [
      'Synthetic chemical enamel paints',
      'Lead-based or heavy-metal pigments',
      'Injection-molded synthetic plastics',
      'Medium Density Fiberboard (MDF) or synthetic composite wood',
      'Polyurethane chemical varnish'
    ],
    traditionalMethodDescription:
      'Turned on traditional wood lathes using hand chisels; colored by pressing natural colored lac sticks against rotating wood to generate friction heat; buffed to high gloss with dry Talegari screwpine leaves.',
    isMaterialStandardVerified: true,
    materialsSourceCitation:
      'Geographical Indications Journal No. 7 & KSHDC Technical Specifications for Channapatna Lacware'
  },
  authorizedUsersRoll: {
    isLiveApiAvailable: false,
    verifiedAUList: [
      {
        auNumber: 'AU/23/1',
        artisanName: 'Master Craftsman Channapatna Artisans Guild',
        location: 'Channapatna Taluk, Ramanagara District, Karnataka',
        verifiedDate: '2026-10-26',
        citation: 'GI Journal Part B Authorized Users Registry'
      }
    ],
    rollLimitations:
      'Official Part B Authorized User list is published periodically in government gazette PDFs. No public automated REST API exists for real-time querying. Artisans not listed in this curated snapshot must be verified through documentary submission or cluster admin review.',
    publicSearchPortalUrl: 'https://search.ipindia.gov.in'
  },
  sourceCitation:
    'Intellectual Property India, Geographical Indications Registry Chennai, GI Application No. 23 (Class 28), Registered to KSHDC. Gazette Journal No. 7 & 12.',
  verifiedAt: '2026-10-26',
  unverifiedAspects: [
    'Individual artisan Authorized User (Part B) renewal validity cannot be polled in real time via live API.',
    'Specific farm-level tree harvest certificates for Wrightia tinctoria cannot be verified automatically without field audit.',
    "UI label 'GI-91' is mapped as an alias for Channapatna Toys & Dolls; official statutory GI application number in the Indian Registry is 23."
  ]
};
