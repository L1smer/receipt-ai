-- Fill sync_outbox whenever a receipt, its items or an account's settings change, so every write
-- is sent to the server without the repositories having to remember it. The sync removes the
-- rows once the server has them. Times are in the same format as JavaScript's toISOString().
CREATE TRIGGER `receipts_outbox_insert` AFTER INSERT ON `receipts` BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	VALUES ('receipt', NEW.`id`, NEW.`user_id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `user_id` = excluded.`user_id`, `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `receipts_outbox_update` AFTER UPDATE ON `receipts` BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	VALUES ('receipt', NEW.`id`, NEW.`user_id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `user_id` = excluded.`user_id`, `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `receipts_outbox_delete` AFTER DELETE ON `receipts` BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	VALUES ('receipt', OLD.`id`, OLD.`user_id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `user_id` = excluded.`user_id`, `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `line_items_outbox_insert` AFTER INSERT ON `line_items` BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	SELECT 'receipt', `id`, `user_id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
	FROM `receipts` WHERE `id` = NEW.`receipt_id`
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `user_id` = excluded.`user_id`, `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `line_items_outbox_update` AFTER UPDATE ON `line_items` BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	SELECT 'receipt', `id`, `user_id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
	FROM `receipts` WHERE `id` = NEW.`receipt_id`
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `user_id` = excluded.`user_id`, `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
-- When the whole receipt is deleted, its row is already gone and the receipts trigger has it.
CREATE TRIGGER `line_items_outbox_delete` AFTER DELETE ON `line_items` BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	SELECT 'receipt', `id`, `user_id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
	FROM `receipts` WHERE `id` = OLD.`receipt_id`
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `user_id` = excluded.`user_id`, `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
-- Only accounts sync their settings; the guest has no email.
CREATE TRIGGER `users_outbox_settings`
AFTER UPDATE OF `display_name`, `default_currency`, `locale`, `monthly_budget_minor` ON `users`
WHEN NEW.`email` IS NOT NULL BEGIN
	INSERT INTO `sync_outbox` (`entity`, `entity_id`, `user_id`, `changed_at`)
	VALUES ('settings', NEW.`id`, NEW.`id`, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
	ON CONFLICT (`entity`, `entity_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
