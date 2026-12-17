-- The old messages belong to no chat. Test data only, so they are deleted instead of moved.
DELETE FROM "chat_messages";--> statement-breakpoint
CREATE TABLE "chats" (
	"id" uuid PRIMARY KEY,
	"account_id" uuid NOT NULL,
	"title" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" DROP CONSTRAINT "chat_messages_account_id_accounts_id_fkey";--> statement-breakpoint
DROP INDEX "chat_messages_account_id_created_at_index";--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "chat_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_messages" DROP COLUMN "account_id";--> statement-breakpoint
ALTER TABLE "chat_messages" ADD PRIMARY KEY ("chat_id","id");--> statement-breakpoint
CREATE INDEX "chat_messages_chat_id_created_at_index" ON "chat_messages" ("chat_id","created_at");--> statement-breakpoint
CREATE INDEX "chats_account_id_updated_at_index" ON "chats" ("account_id","updated_at");--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_chat_id_chats_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "chats"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chats" ADD CONSTRAINT "chats_account_id_accounts_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE;