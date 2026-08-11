CREATE TABLE `trainingAchievements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`achievementKey` varchar(80) NOT NULL,
	`earnedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trainingAchievements_id` PRIMARY KEY(`id`),
	CONSTRAINT `training_achievement_user_key_unique` UNIQUE(`userId`,`achievementKey`)
);
--> statement-breakpoint
CREATE TABLE `trainingProgress` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`scenarioDecisions` text NOT NULL,
	`quizAnswers` text NOT NULL,
	`completedSessions` text NOT NULL,
	`urlChecks` int NOT NULL DEFAULT 0,
	`scenarioCorrect` int NOT NULL DEFAULT 0,
	`quizScore` int NOT NULL DEFAULT 0,
	`readiness` int NOT NULL DEFAULT 0,
	`streakDays` int NOT NULL DEFAULT 0,
	`lastCompletedDate` varchar(10),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `trainingProgress_id` PRIMARY KEY(`id`),
	CONSTRAINT `trainingProgress_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `trainingTeamMemberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`userId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `trainingTeamMemberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `trainingTeamMemberships_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE INDEX `training_achievement_user_idx` ON `trainingAchievements` (`userId`);--> statement-breakpoint
CREATE INDEX `training_progress_readiness_idx` ON `trainingProgress` (`readiness`);--> statement-breakpoint
CREATE INDEX `training_team_group_idx` ON `trainingTeamMemberships` (`groupId`);