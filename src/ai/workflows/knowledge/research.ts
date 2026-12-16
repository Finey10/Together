import {
  chunksToSourceReferences,
  formatDelimitedSources,
  retrieveStudyChunks,
  type RetrievedChunk,
} from "@/services/rag/retriever";
import type { SourceReference } from "@/types/domain";

export interface KnowledgeResearchResult {
  chunks: RetrievedChunk[];
  delimitedContext: string;
  sourceReferences: SourceReference[];
  hasEvidence: boolean;
}

/**
 * Bloom Knowledge Research Module.
 * Strictly scopes retrieval to authorized squad materials and preserves page numbers.
 */
export async function runKnowledgeResearch(params: {
  squadId: string;
  topicId?: string | null;
  topicIds?: readonly string[];
  allowSample?: boolean;
  query: string;
  limit?: number;
}): Promise<KnowledgeResearchResult> {
  const chunks = await retrieveStudyChunks({
    squadId: params.squadId,
    topicId: params.topicId,
    topicIds: params.topicIds,
    allowSample: params.allowSample,
    query: params.query,
    limit: params.limit ?? 6,
  });

  return {
    chunks,
    delimitedContext: formatDelimitedSources(chunks),
    sourceReferences: chunksToSourceReferences(chunks),
    hasEvidence: chunks.length > 0,
  };
}
