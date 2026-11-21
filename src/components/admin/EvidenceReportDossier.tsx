import React, { useState } from 'react';
import type {
  Product,
  EvidenceEvaluationReport,
  EvidenceItem
} from '../../types';
import {
  getOutcomeDisplay,
  getConfidenceDisplay,
  getFactorMeta,
  getDecisionDisplay,
  getIntegritySignals
} from '../../utils/evidenceFormatter';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  Info,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Tag,
  UserCheck,
  MapPin,
  Layers,
  Image as ImageIcon,
  Sparkles,
  Database,
  FileText
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface EvidenceReportDossierProps {
  product: Product;
  className?: string;
  defaultExpanded?: boolean;
}

export const EvidenceReportDossier: React.FC<EvidenceReportDossierProps> = ({
  product,
  className = '',
  defaultExpanded = false
}) => {
  const { selectedLanguage } = useAuth();
  const report = product.verificationReport;
  const evidenceReport: EvidenceEvaluationReport | undefined = report?.evidenceReport;

  // Track expanded state for each evidence item
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [isAllExpanded, setIsAllExpanded] = useState<boolean>(defaultExpanded);
  const [showIntegrityDetails, setShowIntegrityDetails] = useState<boolean>(false);

  // Toggle single item
  const toggleItem = (id: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [id]: prev[id] !== undefined ? !prev[id] : !defaultExpanded
    }));
  };

  // Toggle all items
  const handleToggleAll = () => {
    const nextState = !isAllExpanded;
    setIsAllExpanded(nextState);
    if (evidenceReport?.evidenceItems) {
      const updated: Record<string, boolean> = {};
      evidenceReport.evidenceItems.forEach((item, index) => {
        const id = item.evidenceId || `item-${index}`;
        updated[id] = nextState;
      });
      setExpandedItems(updated);
    }
  };

  const isItemExpanded = (id: string, index: number): boolean => {
    if (expandedItems[id] !== undefined) {
      return expandedItems[id];
    }
    // Expand the first two items by default if not explicitly toggled
    return isAllExpanded || index < 2;
  };

  // ---------------------------------------------------------------------------
  // 1. Fallback for Legacy Products or Missing Evidence Reports
  // ---------------------------------------------------------------------------
  if (!evidenceReport) {
    return (
      <div className={`p-4 rounded-3xl bg-slate-50 border border-slate-200 text-xs space-y-2.5 ${className}`}>
        <div className="flex items-center gap-2 text-slate-700 font-bold">
          <Info className="w-4 h-4 text-slate-500 shrink-0" />
          <span>GI Statutory Evidence Dossier: Not Recorded (Legacy Submission)</span>
        </div>
        <p className="text-slate-600 leading-relaxed font-sans text-[11px]">
          This craft record was submitted prior to the multi-factor GI evidence engine (Phase 2).
          Standard visual duplicate screening, hash integrity, and GI Admin manual review remain active.
        </p>
        <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px]">
          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">Category: {product.giCategory || 'Unspecified'}</span>
          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">Origin: {product.origin || 'Unspecified'}</span>
          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">Status: {product.verificationStatus}</span>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Render Full Multi-Factor Evidence Dossier
  // ---------------------------------------------------------------------------
  const decisionInfo = getDecisionDisplay(evidenceReport.decision?.recommendedAction, selectedLanguage);
  const integritySignals = getIntegritySignals(report);
  const items = evidenceReport.evidenceItems || [];

  const getFactorIcon = (iconName: string) => {
    switch (iconName) {
      case 'tag':
        return <Tag className="w-4 h-4" />;
      case 'user':
        return <UserCheck className="w-4 h-4" />;
      case 'map':
        return <MapPin className="w-4 h-4" />;
      case 'craft':
        return <Layers className="w-4 h-4" />;
      case 'photo':
        return <ImageIcon className="w-4 h-4" />;
      case 'motif':
        return <Sparkles className="w-4 h-4" />;
      case 'blockchain':
        return <Database className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getOutcomeIcon = (iconName: string) => {
    switch (iconName) {
      case 'check':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
      case 'cross':
        return <XCircle className="w-4 h-4 text-rose-600 shrink-0" />;
      case 'alert':
        return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
      case 'help':
        return <HelpCircle className="w-4 h-4 text-slate-500 shrink-0" />;
      default:
        return <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />;
    }
  };

  return (
    <div className={`rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm text-xs ${className}`}>
      {/* --------------------------------------------------------------------- */}
      {/* Dossier Header & Catalog Ground Truth                                 */}
      {/* --------------------------------------------------------------------- */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-heritage-indigo/10 text-heritage-indigo border border-heritage-indigo/20">
              GI Catalog v{evidenceReport.catalogVersion || '1.0.0'}
            </span>
            <h3 className="font-heritage font-bold text-slate-900 text-sm">
              GI Statutory Evidence Dossier
            </h3>
          </div>
          <p className="text-[11px] text-slate-600">
            {evidenceReport.matchedCraftOfficialName ? (
              <span>
                Verified Craft: <strong className="text-slate-900">{evidenceReport.matchedCraftOfficialName}</strong>
                {evidenceReport.giApplicationNumber && (
                  <span className="font-mono text-slate-500"> (GI App No. {evidenceReport.giApplicationNumber})</span>
                )}
              </span>
            ) : (
              <span className="text-amber-800">
                Craft Category: <strong className="text-slate-900">{evidenceReport.giCategoryQueried || product.giCategory}</strong> (Unindexed in local catalog)
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Decision recommendation badge */}
          <span className={`px-3 py-1 rounded-full text-[11px] border font-mono ${decisionInfo.badgeClass}`}>
            {decisionInfo.label}
          </span>

          <button
            onClick={handleToggleAll}
            className="text-[11px] font-mono font-semibold text-heritage-indigo hover:text-heritage-terracotta underline flex items-center gap-1 transition-colors"
            title={isAllExpanded ? 'Collapse all evidence factors' : 'Expand all evidence factors'}
          >
            {isAllExpanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Collapse All
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Expand All
              </>
            )}
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* Distinct Provenance & Duplicate Signal Bar                            */}
      {/* --------------------------------------------------------------------- */}
      <div className="bg-slate-50/80 rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-heritage-indigo" />
            Integrity & Duplicate Screening Signals ({integritySignals.length})
          </span>
          <button
            onClick={() => setShowIntegrityDetails(!showIntegrityDetails)}
            className="text-[10px] font-mono text-slate-500 hover:text-slate-800 underline"
          >
            {showIntegrityDetails ? 'Hide Details' : 'What do these signals mean?'}
          </button>
        </div>

        {/* 4 Signals Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {integritySignals.map((sig) => {
            const isDanger = sig.severity === 'danger';
            const isWarn = sig.severity === 'warning';
            const isInfo = sig.severity === 'info';

            return (
              <div
                key={sig.id}
                className={`p-2.5 rounded-xl border text-[11px] space-y-1 transition-all ${
                  isDanger
                    ? 'bg-rose-50 border-rose-200 text-rose-900 shadow-sm'
                    : isWarn
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : isInfo
                    ? 'bg-sky-50 border-sky-200 text-sky-900'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold truncate text-slate-600">{sig.title.split('(')[0]}</span>
                  {sig.detected ? (
                    <span className={`px-1.5 py-0.2 rounded font-bold ${
                      isDanger ? 'bg-rose-200 text-rose-900' : 'bg-amber-200 text-amber-950'
                    }`}>
                      FLAGGED
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.2 rounded font-bold bg-emerald-100 text-emerald-800">
                      CLEAR
                    </span>
                  )}
                </div>
                <p className="font-semibold text-xs leading-snug">{sig.statusText}</p>
                {showIntegrityDetails && (
                  <p className="text-[10px] pt-1 text-slate-600 font-sans border-t border-slate-200/60 leading-relaxed">
                    {sig.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-[10px] text-slate-500 font-sans bg-white/70 p-2 rounded-lg border border-slate-200/60">
          <strong>Administrative Rule:</strong> In GI handicrafts, traditional designs legitimately share cultural motifs and forms.
          High visual motif similarity (CLIP) is <em>supporting evidence</em> and <strong>does not</strong> constitute duplicate photo reuse, copyright theft, or fraud by itself.
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* Action Prompts & Unmet Requirements Callout (If any)                  */}
      {/* --------------------------------------------------------------------- */}
      {(evidenceReport.decision?.missingEvidencePrompts?.length > 0 ||
        evidenceReport.decision?.unmetRequirements?.length > 0) && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Inspection Items & Required Actions ({
              (evidenceReport.decision.missingEvidencePrompts?.length || 0) +
              (evidenceReport.decision.unmetRequirements?.length || 0)
            })</span>
          </div>

          {evidenceReport.decision.missingEvidencePrompts?.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-amber-800 uppercase font-bold block">
                Action Required (Artisan / Admin Follow-up):
              </span>
              <ul className="list-disc pl-4 space-y-0.5 text-amber-900 text-[11px]">
                {evidenceReport.decision.missingEvidencePrompts.map((prompt, i) => (
                  <li key={i}>{prompt}</li>
                ))}
              </ul>
            </div>
          )}

          {evidenceReport.decision.unmetRequirements?.length > 0 && (
            <div className="space-y-1 pt-1">
              <span className="text-[10px] font-mono text-amber-800 uppercase font-bold block">
                Unmet Requirements / Pending Verifications:
              </span>
              <div className="flex flex-wrap gap-1">
                {evidenceReport.decision.unmetRequirements.map((unmet, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-200 text-amber-900 text-[10px] font-mono"
                  >
                    • {unmet}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* --------------------------------------------------------------------- */}
      {/* Individual Evidence Factor Cards                                      */}
      {/* --------------------------------------------------------------------- */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 border-b border-slate-100 pb-1">
          <span>EVALUATED FACTORS ({items.length})</span>
          <span>Click any factor to view citation & limitations</span>
        </div>

        {items.map((item: EvidenceItem, index: number) => {
          const factorMeta = getFactorMeta(item.evidenceType, selectedLanguage);
          const outcomeInfo = getOutcomeDisplay(item.outcome, selectedLanguage);
          const confInfo = getConfidenceDisplay(item.confidenceLevel, selectedLanguage);
          const itemId = item.evidenceId || `ev-${index}`;
          const expanded = isItemExpanded(itemId, index);

          return (
            <div
              key={itemId}
              className={`rounded-2xl border transition-all ${outcomeInfo.cardBorder} ${outcomeInfo.cardBg} overflow-hidden`}
            >
              {/* Factor Header Row (Accordion Trigger) */}
              <button
                onClick={() => toggleItem(itemId)}
                className="w-full text-left p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-black/[0.015] transition-colors"
              >
                {/* Left: Icon, Category & Title */}
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-slate-700 bg-white border border-slate-200 shadow-2xs"
                  >
                    {getFactorIcon(factorMeta.iconName)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                        {factorMeta.category}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {item.evidenceId || `EV-00${index + 1}`}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                      {factorMeta.title}
                    </h4>
                    <p className="text-[10px] text-slate-500 truncate hidden sm:block">
                      {factorMeta.subtitle}
                    </p>
                  </div>
                </div>

                {/* Right: Outcome Badge, Confidence Badge, and Chevron */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {/* Outcome Badge */}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border ${outcomeInfo.badgeBg} ${outcomeInfo.badgeText} ${outcomeInfo.badgeBorder}`}
                  >
                    {getOutcomeIcon(outcomeInfo.iconName)}
                    <span>{outcomeInfo.shortBadge}</span>
                  </span>

                  {/* Confidence Badge */}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border ${confInfo.badgeClass}`}
                    title={confInfo.description}
                  >
                    {confInfo.label}
                  </span>

                  {/* Expand Chevron */}
                  <div className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400">
                    {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </button>

              {/* Factor Details (Collapsible Body) */}
              {expanded && (
                <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/60 bg-white/80 space-y-2.5 text-xs">
                  {/* Plain-Language Outcome Meaning */}
                  <div className="flex items-start gap-1.5 text-[11px] font-semibold text-slate-800 bg-slate-50 p-2 rounded-xl border border-slate-200">
                    <span className="font-mono text-slate-400 font-bold uppercase">Assessment:</span>
                    <span>{outcomeInfo.label}</span>
                  </div>

                  {/* Explanation */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">
                      Evidence Finding & Explanation:
                    </span>
                    <p className="text-slate-800 leading-relaxed font-sans text-xs">
                      {item.explanation || 'No detailed explanation recorded for this factor.'}
                    </p>
                  </div>

                  {/* Factor Guidance Safety Note (if applicable) */}
                  {factorMeta.guidanceNote && (
                    <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 text-[11px] flex items-start gap-1.5">
                      <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <span>{factorMeta.guidanceNote}</span>
                    </div>
                  )}

                  {/* Two-Column Grid: Source & Limitations */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                    {/* Source & Citation */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">
                        Source & Official Citation:
                      </span>
                      <p className="font-semibold text-slate-800">
                        {item.sourceName || 'Unspecified Source'}
                      </p>
                      <p className="text-[10px] font-mono text-slate-600 break-words">
                        {item.sourceCitation ? (
                          item.sourceCitation.startsWith('http') ? (
                            <a
                              href={item.sourceCitation}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-heritage-indigo underline inline-flex items-center gap-1 font-semibold"
                            >
                              {item.sourceCitation}
                              <ExternalLink className="w-3 h-3 inline" />
                            </a>
                          ) : (
                            item.sourceCitation
                          )
                        ) : (
                          'No public external citation available for this snapshot.'
                        )}
                      </p>
                    </div>

                    {/* Confidence & Known Limitations */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">
                          Confidence & Scope:
                        </span>
                        <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border ${confInfo.badgeClass}`}>
                          {confInfo.label}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-700 font-sans">
                        {confInfo.description}
                      </p>
                      {item.limitations && (
                        <p className="text-[10px] text-slate-500 font-sans italic border-t border-slate-200/60 pt-1">
                          <strong>Limitation:</strong> {item.limitations}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Missing Info or Next Action Required */}
                  {item.missingInfoOrNextAction && (
                    <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-950 text-[11px] space-y-0.5">
                      <span className="text-[10px] font-mono text-amber-800 uppercase font-bold block">
                        Recommended Next Action for GI Admin:
                      </span>
                      <p className="font-sans leading-relaxed">{item.missingInfoOrNextAction}</p>
                    </div>
                  )}

                  {/* Raw Record Snippet / Details (if present) */}
                  {item.rawRecordSnippet && (
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">
                        Registry Snippet / Technical Output:
                      </span>
                      <pre className="p-2 rounded-lg bg-slate-900 text-emerald-400 font-mono text-[10px] overflow-x-auto max-h-24">
                        {item.rawRecordSnippet}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* Dossier Governance Footer                                             */}
      {/* --------------------------------------------------------------------- */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-slate-500 font-mono">
        <span>
          Governance: {evidenceReport.evaluationLimitations || 'Phase 2.2 evidence evaluation is strictly assistive.'}
        </span>
        <span className="text-slate-400">
          Manual approval & written justification rules strictly enforced
        </span>
      </div>
    </div>
  );
};
