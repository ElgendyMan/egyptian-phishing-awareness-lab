ALTER TABLE `auditLogs` MODIFY COLUMN `auditActionType` enum('campaign_created','campaign_activated','campaign_archived','notification_read','join_code_created','join_code_revoked','join_code_used') NOT NULL;--> statement-breakpoint
ALTER TABLE `auditLogs` MODIFY `auditActionType` enum('campaign_created','campaign_activated','campaign_archived','notification_read','join_code_created','join_code_revoked','join_code_used') NOT NULL;--> statement-breakpoint
ALTER TABLE `auditLogs` ADD `groupId` int;--> statement-breakpoint
ALTER TABLE `auditLogs` ADD `joinCodeId` int;--> statement-breakpoint
CREATE INDEX `audit_group_idx` ON `auditLogs` (`groupId`);--> statement-breakpoint
CREATE INDEX `audit_join_code_idx` ON `auditLogs` (`joinCodeId`);
