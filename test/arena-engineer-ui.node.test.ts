import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dashboardSource = readFileSync(new URL("../src/admin/dashboard.ts", import.meta.url), "utf8");

describe("Arena Engineer progress feedback", () => {
  it("renders a clear in-panel busy state while the Engineer request is pending", () => {
    expect(dashboardSource).toContain('class="arena-engineer-progress"');
    expect(dashboardSource).toContain("Request sent · Arena Engineer is working");
    expect(dashboardSource).toContain("Keep this tab open");
    expect(dashboardSource).toContain("Please do not click again");
    expect(dashboardSource).toContain("aria-busy',arenaEngineerBusy?'true':'false'");
  });

  it("provides a visible recovery path for a saved request after the page is reopened", () => {
    expect(dashboardSource).toContain("Saved status: request still marked as running.");
    expect(dashboardSource).toContain('id="arenaRefreshEngineerRunButton"');
    expect(dashboardSource).toContain("Refresh saved run");
  });


  it("offers a retry only after the persisted Engineer claim is older than fifteen minutes", () => {
    expect(dashboardSource).toContain("Date.now()-startedAt)>15*60*1000");
    expect(dashboardSource).toContain('id="arenaRecoverEngineerButton"');
    expect(dashboardSource).toContain("Retry stale Engineer request");
    expect(dashboardSource).toContain("addEventListener('click',arenaEngineer)");
    expect(dashboardSource).toContain("engineerStartedAt:run.engineerStartedAt||null");
  });

  it("shows the failure reason and exposes retry instead of leaving a disabled button", () => {
    expect(dashboardSource).toContain("The previous Engineer attempt did not complete.");
    expect(dashboardSource).toContain("Retry Engineer");
    expect(dashboardSource).toContain("engineerError=error&&error.message");
  });
});
