import assert from "node:assert/strict";
import test from "node:test";
import {
  applyServerWeekVisibilitySuccess,
  usesServerWeekVisibility,
  weekVisibilityRequest,
  weekVisibilityStatusForAction,
  weekVisibilitySuccessMessage,
} from "../src/content/server-week-visibility.ts";
import {
  createActivity,
  createBlock,
  createSession,
  createWeek,
  syncCurriculumLists,
} from "../src/content/factories.ts";
import { createDraft } from "../src/content/versioning.ts";
import type { ContentPackage } from "../src/content/types.ts";

function publishedPackage(weekStatus: "planned" | "available"): ContentPackage {
  const hubCode = "l2e-exploring-emerging-digital-technologies";
  const courseKey = "gateway-level-2-digital-it-skills";
  const base = createDraft(hubCode, hubCode, courseKey, "Ada Author").package;
  const activity = createActivity({ id: "week-15-starter", title: "Starter" });
  activity.blocks = [createBlock(activity.id, "paragraph", [])];
  const session = createSession({
    id: "week-15-session-1",
    title: "Session 1",
    kind: "session",
    weekId: "week-15",
    activities: [activity.id],
    status: "available",
  });
  const week = createWeek({
    id: "week-15",
    teachingWeek: 15,
    title: "Week 15",
    status: weekStatus,
    sessions: [session.id],
  });
  return syncCurriculumLists({
    ...base,
    hub: { ...base.hub, id: hubCode },
    curriculum: {
      ...base.curriculum,
      metadata: { ...base.curriculum.metadata, course: courseKey },
    },
    weeks: [week],
    sessions: [session],
    activities: [activity],
  });
}

test("usesServerWeekVisibility requires live platform, RPC, and package loader", () => {
  assert.equal(usesServerWeekVisibility({
    platformAvailable: true,
    hasWeekVisibilityRpc: true,
    hasPublishedPackageLoader: true,
  }), true);
  assert.equal(usesServerWeekVisibility({
    platformAvailable: true,
    hasWeekVisibilityRpc: false,
    hasPublishedPackageLoader: true,
  }), false);
});

test("weekVisibilityRequest never invents package JSON fields", () => {
  assert.deepEqual(weekVisibilityRequest({
    hubCode: "l2e-exploring-emerging-digital-technologies",
    courseKey: "gateway-level-2-digital-it-skills",
    weekId: "week-15",
    action: "post",
  }), {
    hubCode: "l2e-exploring-emerging-digital-technologies",
    courseKey: "gateway-level-2-digital-it-skills",
    weekId: "week-15",
    status: "available",
  });
  assert.equal(weekVisibilityStatusForAction("remove"), "planned");
});

test("applyServerWeekVisibilitySuccess refreshes weeks workspace from published package", () => {
  const pkg = publishedPackage("available");
  const authoringDraft = createDraft(
    "l2e-exploring-emerging-digital-technologies",
    "L2E",
    "gateway-level-2-digital-it-skills",
    "Ada Author",
  );
  const next = applyServerWeekVisibilitySuccess({
    authoringDraft,
    authoringRecords: [authoringDraft],
    publishedPackage: pkg,
    result: {
      publicationId: "pub-1",
      previousPackageVersion: "0.3.52",
      packageVersion: "0.3.53",
      weekId: "week-15",
      previousStatus: "planned",
      status: "available",
      idempotent: false,
    },
    actor: "Ada Author",
    action: "post",
    tab: "weeks",
    previewId: authoringDraft.id,
  });
  assert.equal(next.weekId, "week-15");
  assert.equal(next.catalogueVersion, "0.3.53");
  assert.equal(next.message.includes("week-15"), true);
  assert.match(weekVisibilitySuccessMessage("post", {
    idempotent: false,
    status: "available",
    packageVersion: "0.3.53",
    weekId: "week-15",
  }), /week-15/);
});
