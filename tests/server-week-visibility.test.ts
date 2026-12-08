import assert from "node:assert/strict";
import test from "node:test";
import {
  usesServerWeekVisibility,
  weekVisibilityRequest,
  weekVisibilityStatusForAction,
  weekVisibilitySuccessMessage,
} from "../src/content/server-week-visibility.ts";

test("usesServerWeekVisibility requires live platform, RPC, and published loader", () => {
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
  assert.equal(usesServerWeekVisibility({
    platformAvailable: false,
    hasWeekVisibilityRpc: true,
    hasPublishedPackageLoader: true,
  }), false);
});

test("weekVisibilityRequest never includes package JSON", () => {
  assert.deepEqual(weekVisibilityRequest({
    hubCode: "l2e-exploring-emerging-digital-technologies",
    courseKey: "gateway-level-2-digital-it-skills",
    weekId: "week-12",
    action: "remove",
  }), {
    hubCode: "l2e-exploring-emerging-digital-technologies",
    courseKey: "gateway-level-2-digital-it-skills",
    weekId: "week-12",
    status: "planned",
  });
  assert.equal(weekVisibilityStatusForAction("post"), "available");
});

test("weekVisibilitySuccessMessage covers idempotent and applied cases", () => {
  assert.match(weekVisibilitySuccessMessage("post", {
    idempotent: true,
    status: "available",
    packageVersion: "0.3.42",
    weekId: "week-12",
  }), /already available/);
  assert.match(weekVisibilitySuccessMessage("remove", {
    idempotent: false,
    status: "planned",
    packageVersion: "0.3.43",
    weekId: "week-12",
  }), /week-12/);
});
