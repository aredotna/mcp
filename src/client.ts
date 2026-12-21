import createClient, { createQuerySerializer } from "openapi-fetch";
import type { operations, paths } from "./generated/schema";
import { userAgent } from "./identity";

export type ArenaClient = ReturnType<typeof createArenaClient>;

// Search type and ext are comma-separated. Rails expects repeated
// metadata[key][] parameters for multiple values of a single filter.
const serializeParams = createQuerySerializer({
  array: { style: "form", explode: false },
});

type SearchQuery = NonNullable<operations["search"]["parameters"]["query"]>;

function serializeQuery({
  metadata,
  ...params
}: Record<string, unknown> & Pick<SearchQuery, "metadata">) {
  const query = serializeParams(params);
  if (!metadata) return query;

  const filters = new URLSearchParams();
  for (const [key, value] of Object.entries(metadata)) {
    if (!/^[a-zA-Z0-9_]{1,40}$/.test(key)) {
      throw new Error(
        "Metadata keys must contain 1–40 letters, numbers or underscores.",
      );
    }
    const multiple = Array.isArray(value);
    const values = multiple ? value : [value];
    if (
      !values.length ||
      values.some((v) => !v.trim() || [...v].length > 2000)
    ) {
      throw new Error(
        `Metadata filter ${key} requires non-empty values of at most 2,000 characters.`,
      );
    }
    const name = `metadata[${key}]${multiple ? "[]" : ""}`;
    for (const item of values) filters.append(name, item);
  }
  return [query, filters.toString()].filter(Boolean).join("&");
}

export function createArenaClient(token: string) {
  return createClient<paths>({
    baseUrl: "https://api.are.na",
    headers: { Authorization: `Bearer ${token}`, "User-Agent": userAgent },
    querySerializer: serializeQuery,
  });
}
