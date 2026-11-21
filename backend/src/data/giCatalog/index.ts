import { IGICraftDefinition } from './types.js';
import { channapatnaCraftDefinition } from './channapatnaCatalog.js';

export * from './types.js';
export { channapatnaCraftDefinition };

/**
 * AuthentiCraft Versioned GI Knowledge Base Catalog
 * Phase 2.1: Pilot Implementation starting with Channapatna Toys & Dolls
 */
class GIKnowledgeBase {
  private readonly version: string = '1.0.0';
  private readonly catalog: IGICraftDefinition[] = [channapatnaCraftDefinition];

  /**
   * Return the current catalog semantic version.
   */
  public getCatalogVersion(): string {
    return this.version;
  }

  /**
   * Return all currently cataloged and verified GI craft definitions.
   */
  public getAllSupportedGIs(): IGICraftDefinition[] {
    return [...this.catalog];
  }

  /**
   * Return the pilot craft definition (Channapatna Toys & Dolls).
   */
  public getPilotCraft(): IGICraftDefinition {
    return channapatnaCraftDefinition;
  }

  /**
   * Look up a GI craft definition by category string, application number, or alias.
   * Case-insensitive and whitespace-tolerant.
   */
  public lookupCraft(categoryOrAlias?: string): IGICraftDefinition | null {
    if (!categoryOrAlias || typeof categoryOrAlias !== 'string') {
      return null;
    }

    const cleaned = categoryOrAlias.trim().toLowerCase();
    if (!cleaned) return null;

    // Direct check against application number if numeric or in GI-XX format
    const numMatch = cleaned.match(/\b(?:gi-?)?(\d+)\b/i);
    const parsedNum = numMatch ? parseInt(numMatch[1], 10) : null;

    for (const craft of this.catalog) {
      // 1. Check exact official name
      if (craft.officialName.toLowerCase() === cleaned) {
        return craft;
      }

      // 2. Check aliases
      if (craft.aliases.some((alias) => alias.toLowerCase() === cleaned)) {
        return craft;
      }

      // 3. Check official application number
      if (parsedNum !== null && craft.giApplicationNumber === parsedNum) {
        return craft;
      }

      // 4. Substring inclusion check (e.g., "Channapatna" in "Channapatna Wooden Toys")
      if (cleaned.includes('channapatna')) {
        return craft;
      }
    }

    return null;
  }
}

export const giKnowledgeBase = new GIKnowledgeBase();
