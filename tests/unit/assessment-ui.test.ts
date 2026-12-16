import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AssessmentsClient } from "@/components/assessments/AssessmentsClient";
import { HeatmapClient } from "@/components/heatmap/HeatmapClient";
import { aggregateTopicStatus } from "@/services/faultline/topic-status";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/components/ui/ToastProvider", () => ({ useToast: () => ({}) }));

it("labels disputed questions Needs review and disables Start Round", () => {
  const html = renderToStaticMarkup(createElement(AssessmentsClient, {
    squadId: "s", topics: [{ id: "t", title: "Biology" }], initialRounds: [],
    initialQuestions: [{
      id: "q", squad_id: "s", topic_id: "t", question_text: "Which process?",
      verification_status: "needs_review", difficulty: "easy", options: [],
      twin_question_id: "twin", is_twin: false, created_at: "", source_document_id: null,
      source_page: null, source_quote: null, source_chunk_id: null,
    }],
  }));
  expect(html).toContain("Needs review");
  expect(html).not.toContain("Twin Ready");
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[^]*?Start Round<\/button>/);
});

it("shows a provisional caveat on a single-question weak heatmap tile", () => {
  const summary = aggregateTopicStatus([{
    roundId: "r", questionStage: "original", questionId: "q", validSubmissionCount: 5,
    classification: "shared_blind_spot", accuracy: 0, createdAt: "2026-12-16T10:00:00Z",
  }]);
  const html = renderToStaticMarkup(createElement(HeatmapClient, {
    squadId: "s", topics: [{ id: "t", title: "Biology", description: "", ...summary }],
  }));
  expect(html).toContain("Limited evidence. Treat this result as provisional");
});
