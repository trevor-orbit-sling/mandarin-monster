import { NextResponse } from "next/server";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { error: "bad_request", message, details },
    { status: 400 },
  );
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: "unauthorized", message }, { status: 401 });
}

export function serverError(message: string, details?: unknown) {
  return NextResponse.json(
    { error: "server_error", message, details },
    { status: 500 },
  );
}
