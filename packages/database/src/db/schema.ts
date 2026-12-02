import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const restaurantsTable = pgTable("restaurants", {
  id: integer().generatedAlwaysAsIdentity().primaryKey(),
  botId: varchar("bot_id", { length: 128 }).unique(),
  botJid: varchar("bot_jid", { length: 128 }),
  restaurantName: varchar("restaurant_name", { length: 255 }).notNull(),
  address: varchar({ length: 500 }),
  phoneNumber: varchar("phone_number", { length: 32 }),
  email: varchar({ length: 255 }),
  username: varchar({ length: 255 }).unique(),
  password: varchar({ length: 255 }),
  ownerName: varchar("owner_name", { length: 255 }).notNull(),
  ownerEmail: varchar("owner_email", { length: 255 }),
  ownerPhoneNumber: varchar("owner_phone_number", { length: 32 }),
  policies: text("policies"),
  thread_id: varchar("thread_id", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  token: varchar("token", { length: 500 }),
});

export const menuItemsTable = pgTable("menu_items", {
  id: integer().generatedAlwaysAsIdentity().primaryKey(),
  restaurantId: integer("restaurant_id")
    .notNull()
    .references(() => restaurantsTable.id, { onDelete: "cascade" }),
  botId: varchar("bot_id", { length: 128 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 128 }).default("Mains").notNull(),
  price: doublePrecision("price").notNull(),
  description: text("description").default("").notNull(),
  available: boolean("available").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const knowledgeDocumentsTable = pgTable("knowledge_documents", {
  id: integer().generatedAlwaysAsIdentity().primaryKey(),
  restaurantId: integer("restaurant_id")
    .notNull()
    .references(() => restaurantsTable.id, { onDelete: "cascade" }),
  botId: varchar("bot_id", { length: 128 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  docType: varchar("doc_type", { length: 64 }).default("menu_pdf").notNull(),
  content: text("content"),
  fileSize: varchar("file_size", { length: 64 }),
  status: varchar("status", { length: 32 }).default("pending").notNull(),
  chunksIndexed: integer("chunks_indexed").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const ordersTable = pgTable("orders", {
  id: integer().generatedAlwaysAsIdentity().primaryKey(),
  orderCode: varchar("order_code", { length: 64 }).unique(),
  botId: varchar("bot_id", { length: 128 }),
  customerJid: varchar("customer_jid", { length: 128 }),
  username: varchar("username", { length: 255 }).notNull(),
  restaurantId: integer("restaurant_id")
    .notNull()
    .references(() => restaurantsTable.id, { onDelete: "cascade" }),
  restaurantName: varchar("restaurant_name", { length: 255 }).notNull(),
  items: varchar("items", { length: 255 }).array().notNull(),
  price: doublePrecision("price").notNull(),
  orderType: varchar("order_type", { length: 32 }).default("takeaway").notNull(),
  specialRequests: text("special_requests"),
  orderStatus: varchar("order_status", { length: 32 }).default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const ordersRelations = relations(ordersTable, ({ one }) => ({
  restaurant: one(restaurantsTable, {
    fields: [ordersTable.restaurantId],
    references: [restaurantsTable.id],
  }),
}));

export const menuItemsRelations = relations(menuItemsTable, ({ one }) => ({
  restaurant: one(restaurantsTable, {
    fields: [menuItemsTable.restaurantId],
    references: [restaurantsTable.id],
  }),
}));

export const knowledgeDocumentsRelations = relations(
  knowledgeDocumentsTable,
  ({ one }) => ({
    restaurant: one(restaurantsTable, {
      fields: [knowledgeDocumentsTable.restaurantId],
      references: [restaurantsTable.id],
    }),
  }),
);

export const feedbackTable = pgTable("feedback", {
  id: integer().generatedAlwaysAsIdentity().primaryKey(),
  username: varchar("username", { length: 255 }).notNull(),
  restaurantId: integer("restaurant_id")
    .notNull()
    .references(() => restaurantsTable.id, { onDelete: "cascade" }),
  restaurantName: varchar("restaurant_name", { length: 255 }).notNull(),
  feedbackText: varchar("feedback_text", { length: 1000 }).notNull(),
  rating: integer("rating").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const restaurantsRelations = relations(restaurantsTable, ({ many }) => ({
  orders: many(ordersTable),
  feedback: many(feedbackTable),
  menuItems: many(menuItemsTable),
  knowledgeDocuments: many(knowledgeDocumentsTable),
}));

export const feedbackRelations = relations(feedbackTable, ({ one }) => ({
  restaurant: one(restaurantsTable, {
    fields: [feedbackTable.restaurantId],
    references: [restaurantsTable.id],
  }),
}));
