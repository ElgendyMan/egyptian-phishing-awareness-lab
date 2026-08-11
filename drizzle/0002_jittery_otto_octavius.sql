CREATE TABLE `adminNotifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dedupeKey` varchar(120) NOT NULL,
	`notificationSeverity` enum('info','warning','critical') NOT NULL DEFAULT 'info',
	`title` varchar(160) NOT NULL,
	`description` varchar(500) NOT NULL,
	`campaignId` int,
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `adminNotifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `adminNotifications_dedupeKey_unique` UNIQUE(`dedupeKey`)
);
--> statement-breakpoint
CREATE TABLE `auditLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorUserId` int,
	`auditActionType` enum('campaign_created','campaign_activated','campaign_archived','notification_read') NOT NULL,
	`campaignId` int,
	`details` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auditLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `campaigns` ADD `scopeConfirmed` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `campaigns` ADD `privacyConfirmed` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `campaigns` ADD `approvalReference` varchar(80);--> statement-breakpoint
ALTER TABLE `campaigns` ADD `expiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `campaigns` ADD `completedAt` timestamp;--> statement-breakpoint
CREATE INDEX `notification_read_idx` ON `adminNotifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `notification_campaign_idx` ON `adminNotifications` (`campaignId`);--> statement-breakpoint
CREATE INDEX `audit_campaign_idx` ON `auditLogs` (`campaignId`);--> statement-breakpoint
CREATE INDEX `audit_created_idx` ON `auditLogs` (`createdAt`);