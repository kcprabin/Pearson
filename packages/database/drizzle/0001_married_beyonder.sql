CREATE TABLE "knowledge_documents" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "knowledge_documents_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"restaurant_id" integer NOT NULL,
	"bot_id" varchar(128) NOT NULL,
	"title" varchar(255) NOT NULL,
	"doc_type" varchar(64) DEFAULT 'menu_pdf' NOT NULL,
	"content" text,
	"file_size" varchar(64),
	"status" varchar(32) DEFAULT 'pending' NOT NULL,
	"chunks_indexed" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "menu_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"restaurant_id" integer NOT NULL,
	"bot_id" varchar(128) NOT NULL,
	"name" varchar(255) NOT NULL,
	"category" varchar(128) DEFAULT 'Mains' NOT NULL,
	"price" double precision NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"available" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "price" SET DATA TYPE double precision;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "order_code" varchar(64);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "bot_id" varchar(128);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "customer_jid" varchar(128);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "order_type" varchar(32) DEFAULT 'takeaway' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "special_requests" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "bot_id" varchar(128);--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "bot_jid" varchar(128);--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "policies" text;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_order_code_unique" UNIQUE("order_code");--> statement-breakpoint
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_bot_id_unique" UNIQUE("bot_id");--> statement-breakpoint
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_username_unique" UNIQUE("username");