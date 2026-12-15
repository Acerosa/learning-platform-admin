import assert from "node:assert/strict";
import test from "node:test";
import { setWeekVisibility, AdminPublicationError } from "../src/services/supabase-admin-service.ts";

function fakeClient(result: unknown, error: { message: string } | null = null) {
  return {
    schema() {
      return {
        rpc(name: string, args: Record<string, unknown>) {
          assert.equal(name, "set_week_visibility");
          assert.deepEqual(Object.keys(args).sort(), [
            "p_course_key",
            "p_hub_code",
            "p_status",
            "p_week_id",
          ]);
          assert.equal("p_package" in args, false);
          return Promise.resolve({ data: result, error });
        },
      };
    },
  } as never;
}

const HUBS = [
  { hubCode: "tlevel-software-development", courseKey: "t-level-digital-software-development", weekId: "week-1" },
  { hubCode: "unit-3-cyber-security", courseKey: "ocr-level-3-it", weekId: "week-1" },
  { hubCode: "l2e-exploring-emerging-digital-technologies", courseKey: "gateway-level-2-digital-it-skills", weekId: "week-12" },
] as const;

for (const hub of HUBS) {
  test(`setWeekVisibility for ${hub.hubCode} calls RPC without package JSON`, async () => {
    const result = await setWeekVisibility(fakeClient([{
      publication_id: "pub-1",
      previous_package_version: "0.3.52",
      package_version: "0.3.53",
      week_id: hub.weekId,
      previous_status: "planned",
      status: "available",
      idempotent: false,
    }]), {
      hubCode: hub.hubCode,
      courseKey: hub.courseKey,
      weekId: hub.weekId,
      status: "available",
    });
    assert.equal(result.packageVersion, "0.3.53");
    assert.equal(result.idempotent, false);
    assert.equal(result.weekId, hub.weekId);
  });
}

test("setWeekVisibility maps backend error codes", async () => {
  await assert.rejects(
    () => setWeekVisibility(fakeClient(null, { message: "WEEK_NOT_FOUND" }), {
      hubCode: "l2e-exploring-emerging-digital-technologies",
      courseKey: "gateway-level-2-digital-it-skills",
      weekId: "week-99",
      status: "available",
    }),
    (error: unknown) => error instanceof AdminPublicationError && error.code === "WEEK_NOT_FOUND",
  );
});

test("idempotent week visibility RPC response is returned as-is", async () => {
  const result = await setWeekVisibility(fakeClient([{
    publication_id: "pub-1",
    previous_package_version: "0.3.52",
    package_version: "0.3.52",
    week_id: "week-1",
    previous_status: "available",
    status: "available",
    idempotent: true,
  }]), {
    hubCode: "l2e-exploring-emerging-digital-technologies",
    courseKey: "gateway-level-2-digital-it-skills",
    weekId: "week-1",
    status: "available",
  });
  assert.equal(result.idempotent, true);
  assert.equal(result.packageVersion, "0.3.52");
});
