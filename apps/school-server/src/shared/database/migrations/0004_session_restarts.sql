DROP INDEX IF EXISTS `idx_sessions_sitting_student`;
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_sessions_sitting_student` ON `sessions` (`sitting_id`, `student_id`) WHERE `status` = 'in_progress';
