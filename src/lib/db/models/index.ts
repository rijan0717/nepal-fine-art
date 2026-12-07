/**
 * Model registry.
 *
 * Importing from here guarantees every schema is registered before any
 * `populate()` runs. Mongoose resolves refs by model name at call time, so a
 * model that has not been imported yet throws MissingSchemaError — which is
 * easy to hit when only one model is imported directly into a page.
 */
export * from "./catalogue";
export * from "./commerce";
export * from "./commissions";
export * from "./people";
export * from "./content";
export * from "./reviews";
export * from "./faq";
export * from "./security";
export * from "./email";
