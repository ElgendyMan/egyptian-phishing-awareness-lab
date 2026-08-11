CREATE TABLE `trainingTeamJoinCodes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`code` varchar(32) NOT NULL,
	`maxUses` int,
	`usedCount` int NOT NULL DEFAULT 0,
	`expiresAt` timestamp,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trainingTeamJoinCodes_id` PRIMARY KEY(`id`),
	CONSTRAINT `trainingTeamJoinCodes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE INDEX `training_join_code_group_idx` ON `trainingTeamJoinCodes` (`groupId`);--> statement-breakpoint
CREATE INDEX `training_join_code_active_idx` ON `trainingTeamJoinCodes` (`isActive`);