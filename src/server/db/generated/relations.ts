import { relations } from "drizzle-orm/relations";
import { branches, appUsers, calendarFeeds, contacts, properties, propertyMedia, propertyPriceHistory, demands, inquiries, deals, calendarEvents, tasks, activities, contractTemplates, contracts, contractParties, signatureRequests, signatureEvents, portalPublications, portals, documents, amlChecks, posts, testimonials, auditLog, eventAttendees, portalStatsDaily, dealChecklistItems } from "./schema";

export const appUsersRelations = relations(appUsers, ({one, many}) => ({
	branch: one(branches, {
		fields: [appUsers.branchId],
		references: [branches.id]
	}),
	calendarFeeds: many(calendarFeeds),
	contacts: many(contacts),
	properties: many(properties),
	propertyPriceHistories: many(propertyPriceHistory),
	demands: many(demands),
	inquiries: many(inquiries),
	deals: many(deals),
	calendarEvents: many(calendarEvents),
	tasks_assigneeId: many(tasks, {
		relationName: "tasks_assigneeId_appUsers_id"
	}),
	tasks_createdBy: many(tasks, {
		relationName: "tasks_createdBy_appUsers_id"
	}),
	activities: many(activities),
	contracts: many(contracts),
	contractParties: many(contractParties),
	documents: many(documents),
	amlChecks: many(amlChecks),
	posts: many(posts),
	testimonials: many(testimonials),
	auditLogs: many(auditLog),
	dealChecklistItems: many(dealChecklistItems),
}));

export const branchesRelations = relations(branches, ({many}) => ({
	appUsers: many(appUsers),
}));

export const calendarFeedsRelations = relations(calendarFeeds, ({one}) => ({
	appUser: one(appUsers, {
		fields: [calendarFeeds.userId],
		references: [appUsers.id]
	}),
}));

export const contactsRelations = relations(contacts, ({one, many}) => ({
	appUser: one(appUsers, {
		fields: [contacts.ownerUserId],
		references: [appUsers.id]
	}),
	properties: many(properties),
	demands: many(demands),
	inquiries: many(inquiries),
	deals_sellerContactId: many(deals, {
		relationName: "deals_sellerContactId_contacts_id"
	}),
	deals_buyerContactId: many(deals, {
		relationName: "deals_buyerContactId_contacts_id"
	}),
	tasks: many(tasks),
	activities: many(activities),
	contractParties: many(contractParties),
	documents: many(documents),
	amlChecks: many(amlChecks),
	eventAttendees: many(eventAttendees),
}));

export const propertiesRelations = relations(properties, ({one, many}) => ({
	contact: one(contacts, {
		fields: [properties.ownerContactId],
		references: [contacts.id]
	}),
	appUser: one(appUsers, {
		fields: [properties.brokerId],
		references: [appUsers.id]
	}),
	propertyMedias: many(propertyMedia),
	propertyPriceHistories: many(propertyPriceHistory),
	inquiries: many(inquiries),
	deals: many(deals),
	calendarEvents: many(calendarEvents),
	tasks: many(tasks),
	activities: many(activities),
	contracts: many(contracts),
	portalPublications: many(portalPublications),
	documents: many(documents),
}));

export const propertyMediaRelations = relations(propertyMedia, ({one}) => ({
	property: one(properties, {
		fields: [propertyMedia.propertyId],
		references: [properties.id]
	}),
}));

export const propertyPriceHistoryRelations = relations(propertyPriceHistory, ({one}) => ({
	property: one(properties, {
		fields: [propertyPriceHistory.propertyId],
		references: [properties.id]
	}),
	appUser: one(appUsers, {
		fields: [propertyPriceHistory.changedBy],
		references: [appUsers.id]
	}),
}));

export const demandsRelations = relations(demands, ({one}) => ({
	contact: one(contacts, {
		fields: [demands.contactId],
		references: [contacts.id]
	}),
	appUser: one(appUsers, {
		fields: [demands.brokerId],
		references: [appUsers.id]
	}),
}));

export const inquiriesRelations = relations(inquiries, ({one}) => ({
	property: one(properties, {
		fields: [inquiries.propertyId],
		references: [properties.id]
	}),
	contact: one(contacts, {
		fields: [inquiries.contactId],
		references: [contacts.id]
	}),
	appUser: one(appUsers, {
		fields: [inquiries.assignedTo],
		references: [appUsers.id]
	}),
}));

export const dealsRelations = relations(deals, ({one, many}) => ({
	property: one(properties, {
		fields: [deals.propertyId],
		references: [properties.id]
	}),
	contact_sellerContactId: one(contacts, {
		fields: [deals.sellerContactId],
		references: [contacts.id],
		relationName: "deals_sellerContactId_contacts_id"
	}),
	contact_buyerContactId: one(contacts, {
		fields: [deals.buyerContactId],
		references: [contacts.id],
		relationName: "deals_buyerContactId_contacts_id"
	}),
	appUser: one(appUsers, {
		fields: [deals.brokerId],
		references: [appUsers.id]
	}),
	calendarEvents: many(calendarEvents),
	tasks: many(tasks),
	activities: many(activities),
	contracts: many(contracts),
	amlChecks: many(amlChecks),
	dealChecklistItems: many(dealChecklistItems),
}));

export const calendarEventsRelations = relations(calendarEvents, ({one, many}) => ({
	property: one(properties, {
		fields: [calendarEvents.propertyId],
		references: [properties.id]
	}),
	deal: one(deals, {
		fields: [calendarEvents.dealId],
		references: [deals.id]
	}),
	appUser: one(appUsers, {
		fields: [calendarEvents.brokerId],
		references: [appUsers.id]
	}),
	eventAttendees: many(eventAttendees),
}));

export const tasksRelations = relations(tasks, ({one}) => ({
	appUser_assigneeId: one(appUsers, {
		fields: [tasks.assigneeId],
		references: [appUsers.id],
		relationName: "tasks_assigneeId_appUsers_id"
	}),
	appUser_createdBy: one(appUsers, {
		fields: [tasks.createdBy],
		references: [appUsers.id],
		relationName: "tasks_createdBy_appUsers_id"
	}),
	property: one(properties, {
		fields: [tasks.propertyId],
		references: [properties.id]
	}),
	contact: one(contacts, {
		fields: [tasks.contactId],
		references: [contacts.id]
	}),
	deal: one(deals, {
		fields: [tasks.dealId],
		references: [deals.id]
	}),
}));

export const activitiesRelations = relations(activities, ({one}) => ({
	appUser: one(appUsers, {
		fields: [activities.userId],
		references: [appUsers.id]
	}),
	contact: one(contacts, {
		fields: [activities.contactId],
		references: [contacts.id]
	}),
	property: one(properties, {
		fields: [activities.propertyId],
		references: [properties.id]
	}),
	deal: one(deals, {
		fields: [activities.dealId],
		references: [deals.id]
	}),
}));

export const contractsRelations = relations(contracts, ({one, many}) => ({
	contractTemplate: one(contractTemplates, {
		fields: [contracts.templateId],
		references: [contractTemplates.id]
	}),
	deal: one(deals, {
		fields: [contracts.dealId],
		references: [deals.id]
	}),
	property: one(properties, {
		fields: [contracts.propertyId],
		references: [properties.id]
	}),
	appUser: one(appUsers, {
		fields: [contracts.createdBy],
		references: [appUsers.id]
	}),
	contractParties: many(contractParties),
	signatureRequests: many(signatureRequests),
	documents: many(documents),
}));

export const contractTemplatesRelations = relations(contractTemplates, ({many}) => ({
	contracts: many(contracts),
}));

export const contractPartiesRelations = relations(contractParties, ({one}) => ({
	contract: one(contracts, {
		fields: [contractParties.contractId],
		references: [contracts.id]
	}),
	contact: one(contacts, {
		fields: [contractParties.contactId],
		references: [contacts.id]
	}),
	appUser: one(appUsers, {
		fields: [contractParties.userId],
		references: [appUsers.id]
	}),
}));

export const signatureRequestsRelations = relations(signatureRequests, ({one, many}) => ({
	contract: one(contracts, {
		fields: [signatureRequests.contractId],
		references: [contracts.id]
	}),
	signatureEvents: many(signatureEvents),
}));

export const signatureEventsRelations = relations(signatureEvents, ({one}) => ({
	signatureRequest: one(signatureRequests, {
		fields: [signatureEvents.requestId],
		references: [signatureRequests.id]
	}),
}));

export const portalPublicationsRelations = relations(portalPublications, ({one, many}) => ({
	property: one(properties, {
		fields: [portalPublications.propertyId],
		references: [properties.id]
	}),
	portal: one(portals, {
		fields: [portalPublications.portalId],
		references: [portals.id]
	}),
	portalStatsDailies: many(portalStatsDaily),
}));

export const portalsRelations = relations(portals, ({many}) => ({
	portalPublications: many(portalPublications),
}));

export const documentsRelations = relations(documents, ({one}) => ({
	property: one(properties, {
		fields: [documents.propertyId],
		references: [properties.id]
	}),
	contact: one(contacts, {
		fields: [documents.contactId],
		references: [contacts.id]
	}),
	contract: one(contracts, {
		fields: [documents.contractId],
		references: [contracts.id]
	}),
	appUser: one(appUsers, {
		fields: [documents.uploadedBy],
		references: [appUsers.id]
	}),
}));

export const amlChecksRelations = relations(amlChecks, ({one}) => ({
	contact: one(contacts, {
		fields: [amlChecks.contactId],
		references: [contacts.id]
	}),
	deal: one(deals, {
		fields: [amlChecks.dealId],
		references: [deals.id]
	}),
	appUser: one(appUsers, {
		fields: [amlChecks.performedBy],
		references: [appUsers.id]
	}),
}));

export const postsRelations = relations(posts, ({one}) => ({
	appUser: one(appUsers, {
		fields: [posts.authorId],
		references: [appUsers.id]
	}),
}));

export const testimonialsRelations = relations(testimonials, ({one}) => ({
	appUser: one(appUsers, {
		fields: [testimonials.brokerId],
		references: [appUsers.id]
	}),
}));

export const auditLogRelations = relations(auditLog, ({one}) => ({
	appUser: one(appUsers, {
		fields: [auditLog.userId],
		references: [appUsers.id]
	}),
}));

export const eventAttendeesRelations = relations(eventAttendees, ({one}) => ({
	calendarEvent: one(calendarEvents, {
		fields: [eventAttendees.eventId],
		references: [calendarEvents.id]
	}),
	contact: one(contacts, {
		fields: [eventAttendees.contactId],
		references: [contacts.id]
	}),
}));

export const portalStatsDailyRelations = relations(portalStatsDaily, ({one}) => ({
	portalPublication: one(portalPublications, {
		fields: [portalStatsDaily.publicationId],
		references: [portalPublications.id]
	}),
}));

export const dealChecklistItemsRelations = relations(dealChecklistItems, ({one}) => ({
	deal: one(deals, {
		fields: [dealChecklistItems.dealId],
		references: [deals.id]
	}),
	appUser: one(appUsers, {
		fields: [dealChecklistItems.doneBy],
		references: [appUsers.id]
	}),
}));