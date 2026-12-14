import "server-only";
import {
  INTEGRATION_GROUPS,
  maskSecret,
  type IntegrationField,
} from "./catalogue";
import {
  integrationSource,
  readIntegrationValues,
  resolveIntegration,
} from "./store";

/**
 * What the admin screen is allowed to see.
 *
 * The decrypted values never leave this file. A secret comes back as a
 * mask and a source; a non-secret comes back in full, because a client ID
 * is sent to the browser during sign-in anyway and hiding it would only
 * stop the gallery checking they pasted the right one.
 */

export type FieldState = {
  key: string;
  /** Full value for a non-secret, a mask for a secret, "" for unset. */
  display: string;
  set: boolean;
  source: "database" | "environment" | null;
};

export type GroupState = {
  id: string;
  /** Every required key is present, from wherever. */
  live: boolean;
  fields: Record<string, FieldState>;
};

function stateFor(
  values: Record<string, string>,
  field: IntegrationField,
): FieldState {
  const resolved = resolveIntegration(values, field.key);
  return {
    key: field.key,
    display: !resolved ? "" : field.secret ? maskSecret(resolved) : resolved,
    set: Boolean(resolved),
    source: integrationSource(values, field.key),
  };
}

export async function getIntegrationState(): Promise<
  Record<string, GroupState>
> {
  const values = await readIntegrationValues();

  const state: Record<string, GroupState> = {};
  for (const group of INTEGRATION_GROUPS) {
    const fields: Record<string, FieldState> = {};
    for (const field of group.fields) {
      fields[field.key] = stateFor(values, field);
    }
    state[group.id] = {
      id: group.id,
      live: group.required.every((key) => fields[key]?.set),
      fields,
    };
  }
  return state;
}
