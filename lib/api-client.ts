import type { Person } from "./types";

async function parseResponse(response: Response) {
  if (response.status === 401) {
    window.location.href = "/login";
    throw new Error("Please log in again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

/** Calls one of the tree API routes and returns the updated list of people. */
export async function sendTreeRequest(url: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<Person[]> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await parseResponse(response);
  return data.people as Person[];
}

/** Creates a person and returns both the updated list and the newly assigned id. */
export async function createPersonRequest(body: unknown): Promise<{ people: Person[]; id: string }> {
  const response = await fetch("/api/people", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await parseResponse(response);
  return { people: data.people as Person[], id: data.id as string };
}
