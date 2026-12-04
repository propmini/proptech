import crypto from 'crypto';
import type {
  BriefingAnalysisResult,
  RedevelopmentProject,
  UserType,
} from '../src/types/redevelopment.ts';
import type { ParsedUserPdf } from './briefingAnalyzer.ts';
import type { PortalCollectionResult } from './portalCollector.ts';
import type { RetrievedReferenceBundle } from './referenceLoader.ts';
import type { CollectedSeoulOpenApiData } from './seoulOpenApis.ts';

export interface CachedBriefingContext {
  contextId: string;
  project: RedevelopmentProject;
  userType: UserType;
  userPdfs: ParsedUserPdf[];
  seoulOpenData: CollectedSeoulOpenApiData;
  portalData: PortalCollectionResult;
  referenceBundle: RetrievedReferenceBundle;
  analysis: BriefingAnalysisResult;
  createdAt: number;
}

const CONTEXT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const contextCache = new Map<string, CachedBriefingContext>();

function pruneCache(): void {
  const now = Date.now();
  for (const [key, entry] of contextCache.entries()) {
    if (now - entry.createdAt > CONTEXT_TTL_MS) {
      contextCache.delete(key);
    }
  }
  while (contextCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = contextCache.keys().next().value;
    if (!oldestKey) break;
    contextCache.delete(oldestKey);
  }
}

export function saveBriefingContext(
  entry: Omit<CachedBriefingContext, 'contextId' | 'createdAt'>
): string {
  pruneCache();
  const contextId = `ctx_${crypto.randomUUID()}`;
  contextCache.set(contextId, {
    ...entry,
    contextId,
    createdAt: Date.now(),
  });
  return contextId;
}

export function getBriefingContext(
  contextId: string | undefined,
  projectId: string,
  userType: UserType
): CachedBriefingContext | null {
  if (!contextId) return null;
  pruneCache();
  const found = contextCache.get(contextId);
  if (!found) return null;
  if (found.project.id !== projectId || found.userType !== userType) {
    return null;
  }
  return found;
}
