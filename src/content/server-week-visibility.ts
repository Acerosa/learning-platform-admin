import { createPublishedWeeksWorkspace, type PublishedWeeksWorkspace } from "./visibility-workspace.ts";
import { createWorkingCopyFromPackage } from "./versioning.ts";
import { compareSemver, isSemver } from "./semver.ts";
import type { AuthoringDraft, ContentPackage } from "./types.ts";

export type WeekVisibilityStatus = "available" | "planned";

export type WeekVisibilityRequest = {
  hubCode: string;
  courseKey: string;
  weekId: string;
  status: WeekVisibilityStatus;
};

export type WeekVisibilityResult = {
  publicationId: string;
  previousPackageVersion: string;
  packageVersion: string;
  weekId: string;
  previousStatus: string;
  status: string;
  idempotent: boolean;
};

export type ServerWeekVisibilitySuccess = {
  authoringDraft: AuthoringDraft;
  authoringRecords: readonly AuthoringDraft[];
  weeksWorkspace: PublishedWeeksWorkspace;
  activeDraft: AuthoringDraft;
  previewId: string;
  weekId: string;
  message: string;
  catalogueVersion: string;
};

/** Live Admin with the generic RPC and published-package loader. */
export function usesServerWeekVisibility(input: {
  platformAvailable: boolean;
  hasWeekVisibilityRpc: boolean;
  hasPublishedPackageLoader: boolean;
}): boolean {
  return input.platformAvailable
    && input.hasWeekVisibilityRpc
    && input.hasPublishedPackageLoader;
}

export function weekVisibilityStatusForAction(action: "post" | "remove"): WeekVisibilityStatus {
  return action === "post" ? "available" : "planned";
}

/** Browser payload for week release. Never includes package JSON. */
export function weekVisibilityRequest(input: {
  hubCode: string;
  courseKey: string;
  weekId: string;
  action: "post" | "remove";
}): WeekVisibilityRequest {
  return {
    hubCode: input.hubCode,
    courseKey: input.courseKey,
    weekId: input.weekId,
    status: weekVisibilityStatusForAction(input.action),
  };
}

export function weekVisibilitySuccessMessage(
  action: "post" | "remove",
  result: Pick<WeekVisibilityResult, "idempotent" | "status" | "packageVersion" | "weekId">,
): string {
  if (result.idempotent) {
    return `Week already ${result.status}. Catalogue remains ${result.packageVersion}. Reload the learner hub.`;
  }
  const verb = action === "post" ? "available" : "planned";
  return `Week visibility: ${action} ${result.weekId} → ${verb} on catalogue ${result.packageVersion}. Reload the learner hub.`;
}

export function operationalCatalogueVersion(
  hostedPublicationVersion: string | null | undefined,
  weeksWorkspaceVersion: string | null | undefined,
): string | null {
  const hosted = hostedPublicationVersion && isSemver(hostedPublicationVersion)
    ? hostedPublicationVersion
    : null;
  const workspace = weeksWorkspaceVersion && isSemver(weeksWorkspaceVersion)
    ? weeksWorkspaceVersion
    : null;
  if (hosted && workspace) {
    return compareSemver(workspace, hosted) >= 0 ? workspace : hosted;
  }
  return workspace || hosted;
}

/**
 * Refresh Weeks from the current published catalogue without mutating the
 * separate Curriculum/Activities authoring draft.
 */
export function applyServerWeekVisibilitySuccess(input: {
  authoringDraft: AuthoringDraft;
  authoringRecords: readonly AuthoringDraft[];
  publishedPackage: ContentPackage;
  result: WeekVisibilityResult;
  actor: string;
  action: "post" | "remove";
  tab: string;
  previewId: string;
}): ServerWeekVisibilitySuccess {
  const working = createWorkingCopyFromPackage(
    input.publishedPackage,
    input.actor,
    input.result.packageVersion,
  );
  const weeksWorkspace = createPublishedWeeksWorkspace(working, input.result.packageVersion);
  const onWeeks = input.tab === "weeks";
  const previewStillAuthoring = input.authoringRecords.some((record) => record.id === input.previewId)
    || input.authoringDraft.id === input.previewId;
  return {
    authoringDraft: input.authoringDraft,
    authoringRecords: input.authoringRecords,
    weeksWorkspace,
    activeDraft: onWeeks ? weeksWorkspace.draft : input.authoringDraft,
    previewId: previewStillAuthoring ? input.previewId : input.authoringDraft.id,
    weekId: input.result.weekId,
    message: weekVisibilitySuccessMessage(input.action, input.result),
    catalogueVersion: input.result.packageVersion,
  };
}
