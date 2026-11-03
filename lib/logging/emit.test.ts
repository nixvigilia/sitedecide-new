import { describe, expect, it } from "vitest";

import { deliverApp, deliverAudit, type LogSinks, type RequestMeta } from "@/lib/logging/emit";

const meta: RequestMeta = {
  requestId: "req-1",
  ipAddress: "203.0.113.4",
  userAgent: "Test",
  actorId: "user-1",
};

function sinks(overrides: Partial<LogSinks> = {}): LogSinks & { lines: string[] } {
  const lines: string[] = [];
  return {
    lines,
    persistAudit: async () => {},
    persistSecurity: async () => {},
    persistApp: async () => {},
    writeStdout: (line) => lines.push(line),
    schedule: (write) => {
      void write();
    },
    ...overrides,
  };
}

describe("log delivery", () => {
  it("does not reject when persistence throws", async () => {
    const log = sinks({
      persistAudit: async () => {
        throw new Error("database unavailable");
      },
      schedule: () => {
        throw new Error("after is unavailable");
      },
    });

    await expect(
      deliverAudit(
        {
          action: "auth.sign_in",
          resourceType: "profile",
          metadata: { password: "secret", email: "person@example.com" },
        },
        meta,
        log,
      ),
    ).resolves.toBeUndefined();

    const output = log.lines.join("\n");
    expect(output).toContain("log_persist_failed");
    expect(output).not.toContain("secret");
    expect(output).toContain("person@example.com");
  });

  it("does not reject when a scheduled application log write throws", async () => {
    let scheduled: Promise<void> | undefined;
    const log = sinks({
      persistApp: async () => {
        throw new Error("database unavailable");
      },
      schedule: (write) => {
        scheduled = write();
      },
    });

    await deliverApp(
      {
        level: "error",
        service: "llm",
        environment: "test",
        error: new Error("provider failed sk_live_abcdefghijklmnop"),
      },
      meta,
      log,
    );
    await expect(scheduled).resolves.toBeUndefined();
    expect(log.lines.join("\n")).not.toContain("sk_live_abcdefghijklmnop");
    expect(log.lines.join("\n")).toContain("log_persist_failed");
  });

  it("keeps info application logs off the database sink", async () => {
    let persisted = false;
    const log = sinks({
      persistApp: async () => {
        persisted = true;
      },
    });
    await deliverApp(
      { level: "info", service: "chat", environment: "test", message: "ready" },
      meta,
      log,
    );
    expect(persisted).toBe(false);
    expect(log.lines.some((line) => line.includes("\"level\":\"info\""))).toBe(true);
  });
});
