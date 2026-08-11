CREATE TABLE `campaignAssignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`participantId` int NOT NULL,
	`publicCode` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `campaignAssignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `campaignAssignments_publicCode_unique` UNIQUE(`publicCode`)
);
--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(160) NOT NULL,
	`scenarioKey` varchar(80) NOT NULL,
	`customMessage` text,
	`targetGroupId` int NOT NULL,
	`campaignStatus` enum('draft','active','completed') NOT NULL DEFAULT 'draft',
	`authorizationConfirmed` boolean NOT NULL DEFAULT false,
	`createdByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`activatedAt` timestamp,
	CONSTRAINT `campaigns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `groupMemberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`participantId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `groupMemberships_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `participantGroups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `participantGroups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `participants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`referenceCode` varchar(32) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `participants_id` PRIMARY KEY(`id`),
	CONSTRAINT `participants_referenceCode_unique` UNIQUE(`referenceCode`)
);
--> statement-breakpoint
CREATE TABLE `simulationEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaignId` int NOT NULL,
	`assignmentId` int NOT NULL,
	`simulationEventType` enum('opened','clicked','reported') NOT NULL,
	`occurredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `simulationEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `assignment_campaign_idx` ON `campaignAssignments` (`campaignId`);--> statement-breakpoint
CREATE INDEX `assignment_participant_idx` ON `campaignAssignments` (`participantId`);--> statement-breakpoint
CREATE INDEX `campaign_group_idx` ON `campaigns` (`targetGroupId`);--> statement-breakpoint
CREATE INDEX `campaign_status_idx` ON `campaigns` (`campaignStatus`);--> statement-breakpoint
CREATE INDEX `group_participant_idx` ON `groupMemberships` (`groupId`,`participantId`);--> statement-breakpoint
CREATE INDEX `event_campaign_idx` ON `simulationEvents` (`campaignId`);--> statement-breakpoint
CREATE INDEX `event_assignment_idx` ON `simulationEvents` (`assignmentId`);