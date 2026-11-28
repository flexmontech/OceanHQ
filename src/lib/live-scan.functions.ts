import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { liveScan } from "./live-scan.server";

const schema = z.object({
  trade: z.string().min(1).max(60),
  area: z.string().min(1).max(80),
  minRating: z.number().min(0).max(5),
  minReviews: z.number().min(0).max(100000),
  onlyNoWebsite: z.boolean(),
  limit: z.number().int().min(1).max(50).optional(),
});

export const scanLive = createServerFn({ method: "POST" })
  .inputValidator((d) => schema.parse(d))
  .handler(async ({ data }) => liveScan(data));
