import type { Request, Response } from "express";
import { archiveExpiredCampaigns } from "./db";
import { sdk } from "./_core/sdk";

/** Runs only from the platform scheduler; it never receives participant or campaign data from request bodies. */
export async function archiveExpiredCampaignsHandler(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });
    const archived = await archiveExpiredCampaigns();
    return res.json({ ok: true, archived, taskUid: user.taskUid });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown scheduled task error";
    console.error("[Scheduled archive]", message);
    return res.status(500).json({ error: message, timestamp: new Date().toISOString(), context: { task: "archive-expired-campaigns" } });
  }
}
