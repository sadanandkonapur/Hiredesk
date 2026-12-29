import { z } from "zod";
import { OPPORTUNITY_WORK_MODES } from "./opportunities";

export const DISCOVERY_WORK_MODES = OPPORTUNITY_WORK_MODES;
export const DISCOVERY_VERIFICATION_STATUSES = [
  "unverified",
  "link_checked",
  "verified",
] as const;

export const candidateDiscoveryQuerySchema = z
  .object({
    skill: z.string().trim().max(80).optional(),
    location: z.string().trim().max(80).optional(),
    workMode: z.enum(DISCOVERY_WORK_MODES).optional(),
    verificationStatus: z.enum(DISCOVERY_VERIFICATION_STATUSES).optional(),
    hasPortfolio: z.boolean().optional(),
    page: z.number().int().min(1).max(100).default(1),
    pageSize: z.number().int().min(1).max(25).default(12),
  })
  .strict();

export type CandidateDiscoveryQuery = z.infer<typeof candidateDiscoveryQuerySchema>;
