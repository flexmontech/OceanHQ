import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sendPitch } from "./outreach.server";

export const sendPitchEmail = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ leadId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => sendPitch(data.leadId));
