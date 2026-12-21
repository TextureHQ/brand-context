import { brief, checkDraft, type Brand, type Request } from "./index.js";
// The host constructs this from verified identity and fresh grants, never from model input.
export type Grant = {
  organization: string;
  brandId: string;
  revision: string;
  profiles: string[];
  readableIds: string[];
  validUntil: number;
};
export type Job = { organization: string; revision: string; request: Request };
export function authorize(
  brand: Brand,
  job: Job,
  grant: Grant | null,
  now = Date.now(),
) {
  if (
    !grant ||
    !grant.organization ||
    !Number.isFinite(grant.validUntil) ||
    !Number.isFinite(now) ||
    grant.validUntil <= now ||
    grant.organization !== job.organization ||
    brand.id !== grant.brandId ||
    brand.revision !== job.revision ||
    job.revision !== grant.revision ||
    !grant.profiles.includes(job.request.profile ?? "default")
  )
    throw Error("Brand access or revision needs review");
  const requested = job.request.ids.filter((id) =>
    grant.readableIds.includes(id),
  );
  return brief(brand, { ...job.request, ids: requested }, grant.readableIds);
}
export function review(
  brand: Brand,
  job: Job,
  grant: Grant | null,
  draft: string,
  citations: string[],
  now = Date.now(),
) {
  const context = authorize(brand, job, grant, now);
  return {
    revision: brand.revision,
    issues: checkDraft(context, draft, citations),
    requiresHumanReview: true,
  };
}
