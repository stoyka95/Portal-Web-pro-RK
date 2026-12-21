import { pgTable, uuid, text, foreignKey, unique, check, boolean, timestamp, index, date, bigint, integer, doublePrecision, char, uniqueIndex, jsonb, primaryKey, pgView } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const branches = pgTable("branches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	city: text().notNull(),
	address: text(),
	phone: text(),
	email: text(),
});

export const appUsers = pgTable("app_users", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	authUserId: uuid("auth_user_id"),
	branchId: uuid("branch_id"),
	role: text().notNull(),
	firstName: text("first_name").notNull(),
	lastName: text("last_name").notNull(),
	email: text().notNull(),
	phone: text(),
	position: text(),
	bio: text(),
	avatarPath: text("avatar_path"),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "app_users_branch_id_fkey"
		}),
	unique("app_users_auth_user_id_key").on(table.authUserId),
	unique("app_users_email_key").on(table.email),
	check("app_users_role_check", sql`role = ANY (ARRAY['admin'::text, 'broker'::text, 'assistant'::text])`),
]);

export const calendarFeeds = pgTable("calendar_feeds", {
	userId: uuid("user_id").primaryKey().notNull(),
	token: uuid().defaultRandom().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [appUsers.id],
			name: "calendar_feeds_user_id_fkey"
		}).onDelete("cascade"),
	unique("calendar_feeds_token_key").on(table.token),
]);

export const contacts = pgTable("contacts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	kind: text().default('person').notNull(),
	firstName: text("first_name"),
	lastName: text("last_name"),
	companyName: text("company_name"),
	companyIdNo: text("company_id_no"),
	email: text(),
	phone: text(),
	address: text(),
	birthDate: date("birth_date"),
	city: text(),
	source: text().default('web').notNull(),
	ownerUserId: uuid("owner_user_id"),
	gdprBasis: text("gdpr_basis").default('contract').notNull(),
	marketingConsentAt: timestamp("marketing_consent_at", { withTimezone: true, mode: 'string' }),
	note: text(),
	anonymizedAt: timestamp("anonymized_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("contacts_lower_idx").using("btree", sql`lower(email)`),
	index("contacts_owner_user_id_idx").using("btree", table.ownerUserId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.ownerUserId],
			foreignColumns: [appUsers.id],
			name: "contacts_owner_user_id_fkey"
		}),
	check("contacts_kind_check", sql`kind = ANY (ARRAY['person'::text, 'company'::text])`),
	check("contacts_source_check", sql`source = ANY (ARRAY['web'::text, 'sreality'::text, 'idnes'::text, 'phone'::text, 'referral'::text, 'walk_in'::text, 'import'::text])`),
	check("contacts_gdpr_basis_check", sql`gdpr_basis = ANY (ARRAY['contract'::text, 'legal_obligation'::text, 'consent'::text, 'legitimate_interest'::text])`),
	check("contacts_check", sql`COALESCE(last_name, company_name) IS NOT NULL`),
]);

export const properties = pgTable("properties", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	refCode: text("ref_code").notNull(),
	slug: text().notNull(),
	offerType: text("offer_type").notNull(),
	category: text().notNull(),
	subtype: text(),
	status: text().default('draft').notNull(),
	title: text().notNull(),
	summary: text(),
	description: text(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	priceCzk: bigint("price_czk", { mode: "number" }),
	priceNote: text("price_note"),
	feesCzk: integer("fees_czk"),
	depositCzk: integer("deposit_czk"),
	region: text(),
	city: text().notNull(),
	district: text(),
	street: text(),
	houseNo: text("house_no"),
	zip: text(),
	lat: doublePrecision(),
	lng: doublePrecision(),
	publicLat: doublePrecision("public_lat"),
	publicLng: doublePrecision("public_lng"),
	usableArea: integer("usable_area"),
	plotArea: integer("plot_area"),
	floor: integer(),
	floorsTotal: integer("floors_total"),
	ownership: text(),
	construction: text(),
	condition: text(),
	energyClass: char("energy_class", { length: 1 }),
	energyNote: text("energy_note"),
	furnished: text(),
	hasBalcony: boolean("has_balcony").default(false).notNull(),
	hasTerrace: boolean("has_terrace").default(false).notNull(),
	hasLoggia: boolean("has_loggia").default(false).notNull(),
	hasCellar: boolean("has_cellar").default(false).notNull(),
	hasGarage: boolean("has_garage").default(false).notNull(),
	hasParking: boolean("has_parking").default(false).notNull(),
	hasElevator: boolean("has_elevator").default(false).notNull(),
	hasGarden: boolean("has_garden").default(false).notNull(),
	hasPool: boolean("has_pool").default(false).notNull(),
	petsAllowed: boolean("pets_allowed"),
	availableFrom: date("available_from"),
	featured: boolean().default(false).notNull(),
	ownerContactId: uuid("owner_contact_id"),
	brokerId: uuid("broker_id"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("properties_broker_id_idx").using("btree", table.brokerId.asc().nullsLast().op("uuid_ops")),
	index("properties_lower_idx").using("btree", sql`lower(city)`),
	index("properties_price_czk_idx").using("btree", table.priceCzk.asc().nullsLast().op("int8_ops")),
	index("properties_published_at_idx").using("btree", table.publishedAt.desc().nullsFirst().op("timestamptz_ops")),
	index("properties_status_offer_type_category_idx").using("btree", table.status.asc().nullsLast().op("text_ops"), table.offerType.asc().nullsLast().op("text_ops"), table.category.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.ownerContactId],
			foreignColumns: [contacts.id],
			name: "properties_owner_contact_id_fkey"
		}),
	foreignKey({
			columns: [table.brokerId],
			foreignColumns: [appUsers.id],
			name: "properties_broker_id_fkey"
		}),
	unique("properties_ref_code_key").on(table.refCode),
	unique("properties_slug_key").on(table.slug),
	check("properties_offer_type_check", sql`offer_type = ANY (ARRAY['sale'::text, 'rent'::text, 'auction'::text])`),
	check("properties_category_check", sql`category = ANY (ARRAY['flat'::text, 'house'::text, 'land'::text, 'commercial'::text, 'other'::text])`),
	check("properties_status_check", sql`status = ANY (ARRAY['draft'::text, 'preparing'::text, 'published'::text, 'reserved'::text, 'sold'::text, 'rented'::text, 'archived'::text])`),
	check("properties_price_czk_check", sql`price_czk >= 0`),
	check("properties_ownership_check", sql`ownership = ANY (ARRAY['personal'::text, 'cooperative'::text, 'municipal'::text])`),
	check("properties_construction_check", sql`construction = ANY (ARRAY['brick'::text, 'panel'::text, 'wood'::text, 'stone'::text, 'mixed'::text, 'other'::text])`),
	check("properties_condition_check", sql`condition = ANY (ARRAY['new'::text, 'very_good'::text, 'good'::text, 'after_reconstruction'::text, 'before_reconstruction'::text, 'project'::text])`),
	check("properties_energy_class_check", sql`energy_class = ANY (ARRAY['A'::bpchar, 'B'::bpchar, 'C'::bpchar, 'D'::bpchar, 'E'::bpchar, 'F'::bpchar, 'G'::bpchar])`),
	check("properties_furnished_check", sql`furnished = ANY (ARRAY['yes'::text, 'partly'::text, 'no'::text])`),
	check("published_needs_energy", sql`(status <> ALL (ARRAY['published'::text, 'reserved'::text])) OR (category = ANY (ARRAY['land'::text, 'other'::text])) OR (energy_class IS NOT NULL)`),
	check("published_needs_price", sql`(status <> ALL (ARRAY['published'::text, 'reserved'::text])) OR (price_czk IS NOT NULL) OR (price_note IS NOT NULL)`),
]);

export const propertyMedia = pgTable("property_media", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	propertyId: uuid("property_id").notNull(),
	kind: text().default('photo').notNull(),
	path: text().notNull(),
	alt: text(),
	position: integer().default(0).notNull(),
	isCover: boolean("is_cover").default(false).notNull(),
	width: integer(),
	height: integer(),
}, (table) => [
	uniqueIndex("property_media_one_cover").using("btree", table.propertyId.asc().nullsLast().op("uuid_ops")).where(sql`is_cover`),
	index("property_media_property_id_position_idx").using("btree", table.propertyId.asc().nullsLast().op("int4_ops"), table.position.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "property_media_property_id_fkey"
		}).onDelete("cascade"),
	check("property_media_kind_check", sql`kind = ANY (ARRAY['photo'::text, 'floorplan'::text, 'video'::text, 'tour_3d'::text])`),
]);

export const propertyPriceHistory = pgTable("property_price_history", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	propertyId: uuid("property_id").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	priceCzk: bigint("price_czk", { mode: "number" }).notNull(),
	changedAt: timestamp("changed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	changedBy: uuid("changed_by"),
}, (table) => [
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "property_price_history_property_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.changedBy],
			foreignColumns: [appUsers.id],
			name: "property_price_history_changed_by_fkey"
		}),
]);

export const demands = pgTable("demands", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contactId: uuid("contact_id").notNull(),
	offerType: text("offer_type").notNull(),
	categories: text().array().default([""]).notNull(),
	subtypes: text().array().default([""]).notNull(),
	cities: text().array().default([""]).notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	priceMaxCzk: bigint("price_max_czk", { mode: "number" }),
	areaMin: integer("area_min"),
	status: text().default('active').notNull(),
	brokerId: uuid("broker_id"),
	note: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "demands_contact_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.brokerId],
			foreignColumns: [appUsers.id],
			name: "demands_broker_id_fkey"
		}),
	check("demands_offer_type_check", sql`offer_type = ANY (ARRAY['sale'::text, 'rent'::text])`),
	check("demands_status_check", sql`status = ANY (ARRAY['active'::text, 'paused'::text, 'fulfilled'::text, 'cancelled'::text])`),
]);

export const inquiries = pgTable("inquiries", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	kind: text().default('property_question').notNull(),
	propertyId: uuid("property_id"),
	contactId: uuid("contact_id").notNull(),
	source: text().notNull(),
	externalId: text("external_id"),
	message: text(),
	status: text().default('new').notNull(),
	assignedTo: uuid("assigned_to"),
	firstResponseAt: timestamp("first_response_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("inquiries_assigned_to_idx").using("btree", table.assignedTo.asc().nullsLast().op("uuid_ops")),
	index("inquiries_property_id_idx").using("btree", table.propertyId.asc().nullsLast().op("uuid_ops")),
	index("inquiries_status_created_at_idx").using("btree", table.status.asc().nullsLast().op("text_ops"), table.createdAt.desc().nullsFirst().op("text_ops")),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "inquiries_property_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "inquiries_contact_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.assignedTo],
			foreignColumns: [appUsers.id],
			name: "inquiries_assigned_to_fkey"
		}),
	unique("inquiries_source_external_id_key").on(table.externalId, table.source),
	check("inquiries_kind_check", sql`kind = ANY (ARRAY['property_question'::text, 'viewing_request'::text, 'valuation'::text, 'sell_request'::text, 'contact'::text])`),
	check("inquiries_source_check", sql`source = ANY (ARRAY['web'::text, 'sreality'::text, 'idnes'::text, 'phone'::text, 'walk_in'::text])`),
	check("inquiries_status_check", sql`status = ANY (ARRAY['new'::text, 'contacted'::text, 'viewing'::text, 'negotiating'::text, 'won'::text, 'lost'::text])`),
]);

export const deals = pgTable("deals", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	propertyId: uuid("property_id").notNull(),
	sellerContactId: uuid("seller_contact_id"),
	buyerContactId: uuid("buyer_contact_id"),
	brokerId: uuid("broker_id").notNull(),
	stage: text().notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	priceAgreedCzk: bigint("price_agreed_czk", { mode: "number" }),
	commissionCzk: integer("commission_czk"),
	expectedClose: date("expected_close"),
	closedAt: timestamp("closed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("deals_stage_idx").using("btree", table.stage.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "deals_property_id_fkey"
		}),
	foreignKey({
			columns: [table.sellerContactId],
			foreignColumns: [contacts.id],
			name: "deals_seller_contact_id_fkey"
		}),
	foreignKey({
			columns: [table.buyerContactId],
			foreignColumns: [contacts.id],
			name: "deals_buyer_contact_id_fkey"
		}),
	foreignKey({
			columns: [table.brokerId],
			foreignColumns: [appUsers.id],
			name: "deals_broker_id_fkey"
		}),
	check("deals_stage_check", sql`stage = ANY (ARRAY['lead'::text, 'acquisition'::text, 'brokerage_signed'::text, 'marketing'::text, 'reservation'::text, 'purchase_contract'::text, 'escrow'::text, 'cadastre'::text, 'handover'::text, 'done'::text, 'lost'::text])`),
]);

export const calendarEvents = pgTable("calendar_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	type: text().notNull(),
	title: text().notNull(),
	propertyId: uuid("property_id"),
	dealId: uuid("deal_id"),
	brokerId: uuid("broker_id").notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }).notNull(),
	location: text(),
	status: text().default('planned').notNull(),
	feedback: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("calendar_events_broker_id_starts_at_idx").using("btree", table.brokerId.asc().nullsLast().op("timestamptz_ops"), table.startsAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "calendar_events_property_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [deals.id],
			name: "calendar_events_deal_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.brokerId],
			foreignColumns: [appUsers.id],
			name: "calendar_events_broker_id_fkey"
		}),
	check("calendar_events_type_check", sql`type = ANY (ARRAY['viewing'::text, 'handover'::text, 'signing'::text, 'meeting'::text, 'photoshoot'::text])`),
	check("calendar_events_status_check", sql`status = ANY (ARRAY['planned'::text, 'confirmed'::text, 'done'::text, 'cancelled'::text, 'no_show'::text])`),
	check("calendar_events_check", sql`ends_at > starts_at`),
]);

export const tasks = pgTable("tasks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	title: text().notNull(),
	dueAt: timestamp("due_at", { withTimezone: true, mode: 'string' }),
	assigneeId: uuid("assignee_id").notNull(),
	createdBy: uuid("created_by"),
	propertyId: uuid("property_id"),
	contactId: uuid("contact_id"),
	dealId: uuid("deal_id"),
	priority: text().default('normal').notNull(),
	doneAt: timestamp("done_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("tasks_assignee_id_due_at_idx").using("btree", table.assigneeId.asc().nullsLast().op("timestamptz_ops"), table.dueAt.asc().nullsLast().op("timestamptz_ops")).where(sql`(done_at IS NULL)`),
	foreignKey({
			columns: [table.assigneeId],
			foreignColumns: [appUsers.id],
			name: "tasks_assignee_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [appUsers.id],
			name: "tasks_created_by_fkey"
		}),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "tasks_property_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "tasks_contact_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [deals.id],
			name: "tasks_deal_id_fkey"
		}).onDelete("cascade"),
	check("tasks_priority_check", sql`priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text])`),
]);

export const activities = pgTable("activities", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	type: text().notNull(),
	body: text().notNull(),
	userId: uuid("user_id"),
	contactId: uuid("contact_id"),
	propertyId: uuid("property_id"),
	dealId: uuid("deal_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [appUsers.id],
			name: "activities_user_id_fkey"
		}),
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "activities_contact_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "activities_property_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [deals.id],
			name: "activities_deal_id_fkey"
		}).onDelete("cascade"),
	check("activities_type_check", sql`type = ANY (ARRAY['call'::text, 'email'::text, 'note'::text, 'sms'::text, 'meeting'::text, 'status_change'::text])`),
]);

export const contractTemplates = pgTable("contract_templates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	code: text().notNull(),
	version: integer().default(1).notNull(),
	name: text().notNull(),
	body: text().notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	legalReviewedAt: date("legal_reviewed_at"),
}, (table) => [
	unique("contract_templates_code_version_key").on(table.code, table.version),
]);

export const contracts = pgTable("contracts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	number: text().notNull(),
	templateId: uuid("template_id").notNull(),
	dealId: uuid("deal_id"),
	propertyId: uuid("property_id"),
	status: text().default('draft').notNull(),
	data: jsonb().default({}).notNull(),
	renderedBody: text("rendered_body"),
	filePath: text("file_path"),
	exclusive: boolean(),
	validUntil: date("valid_until"),
	signedAt: timestamp("signed_at", { withTimezone: true, mode: 'string' }),
	createdBy: uuid("created_by").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("contracts_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.templateId],
			foreignColumns: [contractTemplates.id],
			name: "contracts_template_id_fkey"
		}),
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [deals.id],
			name: "contracts_deal_id_fkey"
		}),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "contracts_property_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [appUsers.id],
			name: "contracts_created_by_fkey"
		}),
	unique("contracts_number_key").on(table.number),
	check("contracts_status_check", sql`status = ANY (ARRAY['draft'::text, 'in_review'::text, 'ready'::text, 'sent'::text, 'partially_signed'::text, 'signed'::text, 'declined'::text, 'expired'::text, 'cancelled'::text])`),
]);

export const contractParties = pgTable("contract_parties", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contractId: uuid("contract_id").notNull(),
	contactId: uuid("contact_id"),
	userId: uuid("user_id"),
	role: text().notNull(),
	signOrder: integer("sign_order").default(1).notNull(),
	signedAt: timestamp("signed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	foreignKey({
			columns: [table.contractId],
			foreignColumns: [contracts.id],
			name: "contract_parties_contract_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "contract_parties_contact_id_fkey"
		}),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [appUsers.id],
			name: "contract_parties_user_id_fkey"
		}),
	check("contract_parties_role_check", sql`role = ANY (ARRAY['client'::text, 'broker'::text, 'counterparty'::text])`),
	check("contract_parties_check", sql`(contact_id IS NULL) <> (user_id IS NULL)`),
]);

export const signatureRequests = pgTable("signature_requests", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contractId: uuid("contract_id").notNull(),
	provider: text().notNull(),
	externalId: text("external_id"),
	status: text().default('created').notNull(),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	lastError: text("last_error"),
}, (table) => [
	foreignKey({
			columns: [table.contractId],
			foreignColumns: [contracts.id],
			name: "signature_requests_contract_id_fkey"
		}).onDelete("cascade"),
	unique("signature_requests_provider_external_id_key").on(table.externalId, table.provider),
	check("signature_requests_provider_check", sql`provider = ANY (ARRAY['mock'::text, 'digisign'::text, 'signi'::text])`),
	check("signature_requests_status_check", sql`status = ANY (ARRAY['created'::text, 'sent'::text, 'partially_signed'::text, 'completed'::text, 'declined'::text, 'expired'::text, 'cancelled'::text, 'error'::text])`),
]);

export const signatureEvents = pgTable("signature_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	requestId: uuid("request_id").notNull(),
	externalEventId: text("external_event_id").notNull(),
	event: text().notNull(),
	payload: jsonb().default({}).notNull(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.requestId],
			foreignColumns: [signatureRequests.id],
			name: "signature_events_request_id_fkey"
		}).onDelete("cascade"),
	unique("signature_events_request_id_external_event_id_key").on(table.externalEventId, table.requestId),
]);

export const portalPublications = pgTable("portal_publications", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	propertyId: uuid("property_id").notNull(),
	portalId: uuid("portal_id").notNull(),
	status: text().default('queued').notNull(),
	externalId: text("external_id"),
	externalUrl: text("external_url"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	lastSyncAt: timestamp("last_sync_at", { withTimezone: true, mode: 'string' }),
	lastError: text("last_error"),
}, (table) => [
	index("portal_publications_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "portal_publications_property_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.portalId],
			foreignColumns: [portals.id],
			name: "portal_publications_portal_id_fkey"
		}),
	unique("portal_publications_property_id_portal_id_key").on(table.portalId, table.propertyId),
	check("portal_publications_status_check", sql`status = ANY (ARRAY['queued'::text, 'published'::text, 'error'::text, 'withdrawn'::text, 'expired'::text])`),
]);

export const portals = pgTable("portals", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	code: text().notNull(),
	name: text().notNull(),
	active: boolean().default(true).notNull(),
}, (table) => [
	unique("portals_code_key").on(table.code),
]);

export const documents = pgTable("documents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	kind: text().notNull(),
	name: text().notNull(),
	path: text().notNull(),
	propertyId: uuid("property_id"),
	contactId: uuid("contact_id"),
	contractId: uuid("contract_id"),
	validUntil: date("valid_until"),
	uploadedBy: uuid("uploaded_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.propertyId],
			foreignColumns: [properties.id],
			name: "documents_property_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "documents_contact_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.contractId],
			foreignColumns: [contracts.id],
			name: "documents_contract_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.uploadedBy],
			foreignColumns: [appUsers.id],
			name: "documents_uploaded_by_fkey"
		}),
	check("documents_kind_check", sql`kind = ANY (ARRAY['penb'::text, 'ownership_extract'::text, 'floorplan'::text, 'contract_pdf'::text, 'handover_protocol'::text, 'id_copy'::text, 'other'::text])`),
]);

export const amlChecks = pgTable("aml_checks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	contactId: uuid("contact_id").notNull(),
	dealId: uuid("deal_id"),
	idDocType: text("id_doc_type").notNull(),
	idDocNumber: text("id_doc_number").notNull(),
	idDocValidUntil: date("id_doc_valid_until"),
	isPep: boolean("is_pep").default(false).notNull(),
	sanctionsCheckedAt: timestamp("sanctions_checked_at", { withTimezone: true, mode: 'string' }),
	risk: text().default('low').notNull(),
	performedBy: uuid("performed_by").notNull(),
	performedAt: timestamp("performed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	retainUntil: date("retain_until").notNull(),
}, (table) => [
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "aml_checks_contact_id_fkey"
		}),
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [deals.id],
			name: "aml_checks_deal_id_fkey"
		}),
	foreignKey({
			columns: [table.performedBy],
			foreignColumns: [appUsers.id],
			name: "aml_checks_performed_by_fkey"
		}),
	check("aml_checks_id_doc_type_check", sql`id_doc_type = ANY (ARRAY['id_card'::text, 'passport'::text, 'other'::text])`),
	check("aml_checks_risk_check", sql`risk = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])`),
]);

export const savedSearches = pgTable("saved_searches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: text().notNull(),
	filters: jsonb().notNull(),
	frequency: text().default('daily').notNull(),
	confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: 'string' }),
	unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	check("saved_searches_frequency_check", sql`frequency = ANY (ARRAY['instant'::text, 'daily'::text, 'weekly'::text])`),
]);

export const emailOutbox = pgTable("email_outbox", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	toEmail: text("to_email").notNull(),
	template: text().notNull(),
	subject: text().notNull(),
	body: text().notNull(),
	status: text().default('queued').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	check("email_outbox_status_check", sql`status = ANY (ARRAY['queued'::text, 'sent'::text, 'failed'::text])`),
]);

export const posts = pgTable("posts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text().notNull(),
	title: text().notNull(),
	excerpt: text(),
	body: text().notNull(),
	coverPath: text("cover_path"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	authorId: uuid("author_id"),
}, (table) => [
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [appUsers.id],
			name: "posts_author_id_fkey"
		}),
	unique("posts_slug_key").on(table.slug),
]);

export const testimonials = pgTable("testimonials", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	author: text().notNull(),
	body: text().notNull(),
	brokerId: uuid("broker_id"),
	isDemo: boolean("is_demo").default(false).notNull(),
	published: boolean().default(false).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.brokerId],
			foreignColumns: [appUsers.id],
			name: "testimonials_broker_id_fkey"
		}),
]);

export const faqs = pgTable("faqs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	question: text().notNull(),
	answer: text().notNull(),
	position: integer().default(0).notNull(),
});

export const settings = pgTable("settings", {
	key: text().primaryKey().notNull(),
	value: jsonb().notNull(),
});

export const auditLog = pgTable("audit_log", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id"),
	action: text().notNull(),
	entity: text().notNull(),
	entityId: uuid("entity_id"),
	diff: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [appUsers.id],
			name: "audit_log_user_id_fkey"
		}),
]);

export const eventAttendees = pgTable("event_attendees", {
	eventId: uuid("event_id").notNull(),
	contactId: uuid("contact_id").notNull(),
	rsvp: text().default('pending').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.eventId],
			foreignColumns: [calendarEvents.id],
			name: "event_attendees_event_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [contacts.id],
			name: "event_attendees_contact_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.contactId, table.eventId], name: "event_attendees_pkey"}),
	check("event_attendees_rsvp_check", sql`rsvp = ANY (ARRAY['pending'::text, 'yes'::text, 'no'::text])`),
]);

export const portalStatsDaily = pgTable("portal_stats_daily", {
	publicationId: uuid("publication_id").notNull(),
	day: date().notNull(),
	views: integer().default(0).notNull(),
	detailViews: integer("detail_views").default(0).notNull(),
	inquiries: integer().default(0).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.publicationId],
			foreignColumns: [portalPublications.id],
			name: "portal_stats_daily_publication_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.day, table.publicationId], name: "portal_stats_daily_pkey"}),
]);

export const dealChecklistItems = pgTable("deal_checklist_items", {
	dealId: uuid("deal_id").notNull(),
	item: text().notNull(),
	doneAt: timestamp("done_at", { withTimezone: true, mode: 'string' }),
	doneBy: uuid("done_by"),
	note: text(),
}, (table) => [
	foreignKey({
			columns: [table.dealId],
			foreignColumns: [deals.id],
			name: "deal_checklist_items_deal_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.doneBy],
			foreignColumns: [appUsers.id],
			name: "deal_checklist_items_done_by_fkey"
		}),
	primaryKey({ columns: [table.dealId, table.item], name: "deal_checklist_items_pkey"}),
	check("deal_checklist_items_item_check", sql`item = ANY (ARRAY['ownership_extract'::text, 'penb'::text, 'reservation'::text, 'purchase_contract'::text, 'escrow'::text, 'cadastre'::text, 'handover'::text])`),
]);
export const publicListings = pgView("public_listings", {	id: uuid(),
	refCode: text("ref_code"),
	slug: text(),
	offerType: text("offer_type"),
	category: text(),
	subtype: text(),
	status: text(),
	title: text(),
	summary: text(),
	description: text(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	priceCzk: bigint("price_czk", { mode: "number" }),
	priceNote: text("price_note"),
	feesCzk: integer("fees_czk"),
	depositCzk: integer("deposit_czk"),
	region: text(),
	city: text(),
	district: text(),
	lat: doublePrecision(),
	lng: doublePrecision(),
	usableArea: integer("usable_area"),
	plotArea: integer("plot_area"),
	floor: integer(),
	floorsTotal: integer("floors_total"),
	ownership: text(),
	construction: text(),
	condition: text(),
	energyClass: char("energy_class", { length: 1 }),
	energyNote: text("energy_note"),
	furnished: text(),
	hasBalcony: boolean("has_balcony"),
	hasTerrace: boolean("has_terrace"),
	hasLoggia: boolean("has_loggia"),
	hasCellar: boolean("has_cellar"),
	hasGarage: boolean("has_garage"),
	hasParking: boolean("has_parking"),
	hasElevator: boolean("has_elevator"),
	hasGarden: boolean("has_garden"),
	hasPool: boolean("has_pool"),
	petsAllowed: boolean("pets_allowed"),
	availableFrom: date("available_from"),
	featured: boolean(),
	brokerId: uuid("broker_id"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
}).with({"securityInvoker":true}).as(sql`SELECT id, ref_code, slug, offer_type, category, subtype, status, title, summary, description, price_czk, price_note, fees_czk, deposit_czk, region, city, district, public_lat AS lat, public_lng AS lng, usable_area, plot_area, floor, floors_total, ownership, construction, condition, energy_class, energy_note, furnished, has_balcony, has_terrace, has_loggia, has_cellar, has_garage, has_parking, has_elevator, has_garden, has_pool, pets_allowed, available_from, featured, broker_id, published_at FROM properties WHERE status = ANY (ARRAY['published'::text, 'reserved'::text])`);