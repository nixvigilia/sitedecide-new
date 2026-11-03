function headerValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function onRequestError(
  error: unknown,
  request: Readonly<{
    path: string;
    method: string;
    headers: NodeJS.Dict<string | string[]>;
  }>,
  context: Readonly<{
    routePath: string;
    routeType: string;
  }>,
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    console.error(error);
    return;
  }

  const { recordApp } = await import("@/lib/logging/record");
  const forwarded = headerValue(request.headers["x-forwarded-for"]);
  await recordApp({
    level: "error",
    service: "request",
    error,
    request: {
      requestId: headerValue(request.headers["x-request-id"]),
      ipAddress: forwarded?.split(",")[0]?.trim() ?? null,
      userAgent: headerValue(request.headers["user-agent"]),
    },
    metadata: {
      path: request.path,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    },
  });
}
