import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index, uniqueIndex, check, primaryKey } from "drizzle-orm/sqlite-core";

export const submissions = sqliteTable("submissions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  accountEmail: text("account_email").notNull(),
  name: text("name").notNull(),
  normalizedName: text("normalized_name").notNull(),
  categorySelection:text("category_selection").notNull().default("[]"),
  summary: text("summary").notNull(),
  category: text("category").notNull(),
  stage: text("stage").notNull().default("building"),
  website: text("website").notNull(),
  normalizedHost: text("normalized_host").notNull(),
  launchUrl: text("launch_url").notNull(),
  xProfile: text("x_profile").notNull(),
  contactEmail: text("contact_email").notNull().default(""),
  ownershipEvidence: text("ownership_evidence").notNull(),
  verificationCode: text("verification_code").notNull(),
  status: text("status").notNull().default("pending"),
  reviewNote: text("review_note").notNull().default(""),
  revision: integer("revision").notNull().default(1),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, table => [
  uniqueIndex("submissions_unique_active_host").on(table.normalizedHost).where(sql`${table.status} <> 'rejected'`),
  uniqueIndex("submissions_unique_active_name").on(table.normalizedName).where(sql`${table.status} <> 'rejected'`),
  index("submissions_user_created").on(table.userId, table.createdAt),
  index("submissions_status_created").on(table.status, table.createdAt),
  check("submissions_valid_status", sql`${table.status} IN ('pending','needs_changes','approved','rejected','suspended')`),
  check("submissions_valid_category", sql`${table.category} IN ('Games','Music','Tools','Community')`),
]);

export const reviewEvents = sqliteTable("review_events", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id").notNull().references(() => submissions.id),
  reviewerId: text("reviewer_id").notNull(),
  previousStatus: text("previous_status").notNull(),
  nextStatus: text("next_status").notNull(),
  note: text("note").notNull(),
  revision: integer("revision").notNull(),
  createdAt: integer("created_at").notNull(),
}, table => [index("review_events_submission").on(table.submissionId, table.createdAt)]);

export const projectClaims = sqliteTable('project_claims', {
  proofMethod:text('proof_method').notNull().default('manual'),
  id: text('id').primaryKey(), projectId: text('project_id').notNull(), projectName: text('project_name').notNull(),
  userId: text('user_id').notNull(), accountEmail: text('account_email').notNull(), method: text('method').notNull(),
  officialChannelUrl: text('official_channel_url').notNull(), verificationCode: text('verification_code').notNull(),
  proofUrl: text('proof_url').notNull().default(''), note: text('note').notNull().default(''),
  status: text('status').notNull().default('draft'), reviewNote: text('review_note').notNull().default(''),
  revision: integer('revision').notNull().default(1), expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(), updatedAt: integer('updated_at').notNull(),
}, table => [
  index('claims_user_created').on(table.userId,table.createdAt), index('claims_project_status').on(table.projectId,table.status),
  check('claims_valid_status',sql`${table.status} IN ('draft','pending','approved','rejected','revoked')`),
  check('claims_valid_method',sql`${table.method} IN ('website','x','opensea')`),
]);
export const claimReviewEvents = sqliteTable('claim_review_events', {
  id:text('id').primaryKey(), claimId:text('claim_id').notNull().references(()=>projectClaims.id), reviewerId:text('reviewer_id').notNull(),
  previousStatus:text('previous_status').notNull(), nextStatus:text('next_status').notNull(), note:text('note').notNull(),
  revision:integer('revision').notNull(), createdAt:integer('created_at').notNull(),
},table=>[index('claim_events_claim').on(table.claimId,table.createdAt)]);
export const projectOwners = sqliteTable('project_owners', {
  projectId:text('project_id').primaryKey(), userId:text('user_id').notNull(), claimId:text('claim_id'),
  status:text('status').notNull().default('active'), revision:integer('revision').notNull().default(1),
  createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(),
},table=>[index('owners_user_status').on(table.userId,table.status),check('owner_valid_status',sql`${table.status} IN ('active','revoked')`)]);
export const projectEdits = sqliteTable('project_edits', {
  id:text('id').primaryKey(), projectId:text('project_id').notNull(), projectName:text('project_name').notNull(), userId:text('user_id').notNull(),
  ownershipRevision:integer('ownership_revision').notNull(), baseRevision:integer('base_revision').notNull(), payloadJson:text('payload_json').notNull(),
  status:text('status').notNull().default('pending'), reviewNote:text('review_note').notNull().default(''), revision:integer('revision').notNull().default(1),
  createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(),
},table=>[
  uniqueIndex('edits_one_pending_project').on(table.projectId).where(sql`${table.status} = 'pending'`),
  index('edits_user_created').on(table.userId,table.createdAt),index('edits_status_created').on(table.status,table.createdAt),
  check('edit_valid_status',sql`${table.status} IN ('pending','approved','rejected')`),
]);
export const projectOverrides = sqliteTable('project_overrides', {
  projectId:text('project_id').primaryKey(), payloadJson:text('payload_json').notNull(), revision:integer('revision').notNull(),
  editId:text('edit_id').notNull().references(()=>projectEdits.id), updatedAt:integer('updated_at').notNull(),
});
export const editReviewEvents = sqliteTable('edit_review_events', {
  id:text('id').primaryKey(),editId:text('edit_id').notNull().references(()=>projectEdits.id),reviewerId:text('reviewer_id').notNull(),
  previousStatus:text('previous_status').notNull(),nextStatus:text('next_status').notNull(),note:text('note').notNull(),
  revision:integer('revision').notNull(),createdAt:integer('created_at').notNull(),
},table=>[index('edit_events_edit').on(table.editId,table.createdAt)]);
export const notificationOutbox = sqliteTable('notification_outbox', {
  id:text('id').primaryKey(), eventKey:text('event_key').notNull(), kind:text('kind').notNull(), entityId:text('entity_id').notNull(),
  projectName:text('project_name').notNull(),channel:text('channel').notNull(),status:text('status').notNull().default('pending'),
  attemptCount:integer('attempt_count').notNull().default(0),providerId:text('provider_id').notNull().default(''),lastError:text('last_error').notNull().default(''),
  payloadJson:text('payload_json').notNull().default(''),firstAttemptAt:integer('first_attempt_at'),sentAt:integer('sent_at'),
  createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),
},table=>[
  uniqueIndex('outbox_event_channel').on(table.eventKey,table.channel),index('outbox_status_created').on(table.status,table.createdAt),
  check('outbox_valid_kind',sql`${table.kind} IN ('submission','claim','edit','update')`),check('outbox_valid_channel',sql`${table.channel} IN ('email','sms')`),
  check('outbox_valid_status',sql`${table.status} IN ('pending','sending','sent','failed','unconfigured','uncertain')`),
]);

export const savedProjects = sqliteTable('saved_projects', {
  userId: text('user_id').notNull(),
  projectId: text('project_id').notNull(),
  createdAt: integer('created_at').notNull(),
}, table => [
  primaryKey({columns: [table.userId, table.projectId]}),
  index('saved_projects_project').on(table.projectId),
  index('saved_projects_user_created').on(table.userId, table.createdAt),
]);

export const reviewAlertReceipts = sqliteTable('review_alert_receipts', {
  reviewerId: text('reviewer_id').notNull(),
  eventKey: text('event_key').notNull(),
  acknowledgedAt: integer('acknowledged_at').notNull(),
}, table => [
  primaryKey({columns: [table.reviewerId, table.eventKey]}),
  index('review_alert_receipts_reviewer_acknowledged').on(table.reviewerId, table.acknowledgedAt),
]);

export const accountLinks = sqliteTable("account_links", {
  firebaseUid: text("firebase_uid").primaryKey(),
  legacyUserId: text("legacy_user_id").notNull().unique(),
  createdAt: integer("created_at").notNull(),
});

export const projectArtwork = sqliteTable('project_artwork', {
  id: text('id').primaryKey(), projectId: text('project_id').notNull(), userId: text('user_id').notNull(),
  ownershipRevision: integer('ownership_revision').notNull(), kind: text('kind').notNull(),
  objectKey: text('object_key').notNull(), mime: text('mime').notNull(), width: integer('width').notNull(),
  height: integer('height').notNull(), byteSize: integer('byte_size').notNull(), digest: text('digest').notNull(),
  status: text('status').notNull().default('uploading'), createdAt: integer('created_at').notNull(),
}, table => [
  index('artwork_user_created').on(table.userId, table.createdAt),
  index('artwork_project_status').on(table.projectId, table.status),
  uniqueIndex('artwork_object_key').on(table.objectKey),
  check('artwork_valid_kind', sql`${table.kind} IN ('logo','banner')`),
  check('artwork_valid_mime', sql`${table.mime} IN ('image/png','image/jpeg','image/webp')`),
  check('artwork_valid_status', sql`${table.status} IN ('uploading','ready','failed')`),
]);


export const projectUpdates = sqliteTable('project_updates', {
  isEvent: integer('is_event').notNull().default(0),
  id: text('id').primaryKey(), projectId: text('project_id').notNull(), projectName: text('project_name').notNull(),
  userId: text('user_id').notNull(), ownershipRevision: integer('ownership_revision').notNull(),
  kind: text('kind').notNull(), title: text('title').notNull(), body: text('body').notNull(),
  linkLabel: text('link_label').notNull().default(''), linkUrl: text('link_url').notNull().default(''),
  status: text('status').notNull().default('draft'), reviewNote: text('review_note').notNull().default(''),
  revision: integer('revision').notNull().default(1), publishedAt: integer('published_at'),
  createdAt: integer('created_at').notNull(), updatedAt: integer('updated_at').notNull(),
}, table => [
  uniqueIndex('updates_one_pending_project').on(table.projectId).where(sql`${table.status} = 'pending'`),
  index('updates_user_updated').on(table.userId, table.updatedAt, table.id),
  index('updates_project_published').on(table.projectId, table.status, table.publishedAt, table.id),
  index('updates_review_updated').on(table.status, table.updatedAt, table.id),
  check('updates_valid_status', sql`${table.status} IN ('draft','pending','approved','rejected','archived')`),
  check('updates_valid_kind', sql`${table.kind} IN ('announcement','progress','release')`),
]);
export const projectUpdateEvents = sqliteTable('project_update_events', {
  id: text('id').primaryKey(), updateId: text('update_id').notNull().references(() => projectUpdates.id),
  actorId: text('actor_id').notNull(), action: text('action').notNull(), previousStatus: text('previous_status').notNull(),
  nextStatus: text('next_status').notNull(), note: text('note').notNull().default(''),
  revision: integer('revision').notNull(), createdAt: integer('created_at').notNull(),
}, table => [
  index('update_events_update_created').on(table.updateId, table.createdAt),
  index('update_events_actor_action_created').on(table.actorId, table.action, table.createdAt),
]);

export const profiles = sqliteTable('profiles', {
  userId: text('user_id').primaryKey(), handle: text('handle'), displayName: text('display_name').notNull().default(''),
  bio: text('bio').notNull().default(''), visibility: text('visibility').notNull().default('private'),
  showManagedProjects: integer('show_managed_projects').notNull().default(0),
  avatarAssetId: text('avatar_asset_id'), bannerAssetId: text('banner_asset_id'), linksJson: text('links_json').notNull().default('[]'),
  lastMutationId: text('last_mutation_id').notNull().default(''),
  revision: integer('revision').notNull().default(1), firstPublishedAt: integer('first_published_at'),
  createdAt: integer('created_at').notNull(), updatedAt: integer('updated_at').notNull(),
},table=>[
  uniqueIndex('profiles_unique_handle').on(table.handle),
  check('profiles_valid_visibility',sql`${table.visibility} IN ('private','public')`),
  check('profiles_valid_project_optin',sql`${table.showManagedProjects} IN (0,1)`),
  check('profiles_lowercase_handle',sql`${table.handle} IS NULL OR ${table.handle} = lower(${table.handle})`),
  check('profiles_public_identity',sql`${table.visibility} = 'private' OR (${table.handle} IS NOT NULL AND length(${table.displayName}) >= 2 AND ${table.firstPublishedAt} IS NOT NULL)`),
]);
export const profileEvents = sqliteTable('profile_events', {
  id: text('id').primaryKey(), userId: text('user_id').notNull().references(()=>profiles.userId),
  revision: integer('revision').notNull(), visibility: text('visibility').notNull(), createdAt: integer('created_at').notNull(),
},table=>[
  uniqueIndex('profile_events_revision').on(table.userId,table.revision),
  index('profile_events_user_created').on(table.userId,table.createdAt),
]);
export const profileArtwork = sqliteTable('profile_artwork', {
  id: text('id').primaryKey(), userId: text('user_id').notNull(), kind: text('kind').notNull(), objectKey: text('object_key').notNull(),
  mime: text('mime').notNull(), width: integer('width').notNull(), height: integer('height').notNull(), byteSize: integer('byte_size').notNull(),
  digest: text('digest').notNull(), status: text('status').notNull().default('uploading'), createdAt: integer('created_at').notNull(),
},table=>[
  uniqueIndex('profile_artwork_object_key').on(table.objectKey),
  index('profile_artwork_user_created').on(table.userId,table.createdAt),
  check('profile_artwork_valid_kind',sql`${table.kind} IN ('avatar','banner')`),
  check('profile_artwork_valid_mime',sql`${table.mime} = 'image/png'`),
  check('profile_artwork_valid_status',sql`${table.status} IN ('uploading','ready','failed')`),
]);

// Release 13 management records are additive; runtime owner IDs stay in secrets.
export const controlMembers = sqliteTable('control_members', {
 userId:text('user_id').primaryKey(),email:text('email').notNull().default(''),displayName:text('display_name').notNull().default(''),
 providersJson:text('providers_json').notNull().default('[]'),emailVerified:integer('email_verified'),
 firebaseCreatedAt:integer('firebase_created_at'),firstSeenAt:integer('first_seen_at'),lastSeenAt:integer('last_seen_at'),historicalSinceAt:integer('historical_since_at'),
 status:text('status').notNull().default('active'),statusReason:text('status_reason').notNull().default(''),revision:integer('revision').notNull().default(1),
 createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),
},table=>[index('control_firebase_created').on(table.firebaseCreatedAt),index('control_members_status_user').on(table.status,table.userId),index('control_members_seen').on(table.lastSeenAt),check('control_members_status_valid',sql`${table.status} IN ('active','suspended')`),check('control_members_verified_valid',sql`${table.emailVerified} IS NULL OR ${table.emailVerified} IN (0,1)`)]);
export const controlRoles=sqliteTable('control_roles',{
 userId:text('user_id').primaryKey().references(()=>controlMembers.userId),role:text('role').notNull().default('member'),revision:integer('revision').notNull().default(1),updatedAt:integer('updated_at').notNull(),updatedBy:text('updated_by').notNull(),
},table=>[check('control_roles_valid',sql`${table.role} IN ('member','admin','moderator')`)]);
export const controlAuditEvents=sqliteTable('control_audit_events',{
 id:text('id').primaryKey(),actorId:text('actor_id').notNull(),action:text('action').notNull(),entityType:text('entity_type').notNull(),entityId:text('entity_id').notNull(),reason:text('reason').notNull(),beforeJson:text('before_json').notNull().default('{}'),afterJson:text('after_json').notNull().default('{}'),createdAt:integer('created_at').notNull(),
},table=>[index('control_audit_created').on(table.createdAt,table.id),index('control_audit_entity').on(table.entityType,table.entityId,table.createdAt)]);
export const controlInstallation=sqliteTable('control_installation',{
 id:integer('id').primaryKey(),observedSince:integer('observed_since').notNull(),
},table=>[check('control_installation_singleton',sql`${table.id}=1`)]);
export const projectControls=sqliteTable('project_controls',{
 projectId:text('project_id').primaryKey(),source:text('source').notNull().default('existing'),definitionJson:text('definition_json'),spotlightJson:text('spotlight_json'),presentationJson:text('presentation_json'),nameOverride:text('name_override').notNull().default(''),payloadJson:text('payload_json'),
 normalizedName:text('normalized_name'),normalizedHost:text('normalized_host'),logoAssetId:text('logo_asset_id'),bannerAssetId:text('banner_asset_id'),artworkOverride:integer('artwork_override').notNull().default(0),baseOverrideRevision:integer('base_override_revision').notNull().default(0),visibility:text('visibility').notNull().default('public'),featured:integer('featured'),revision:integer('revision').notNull().default(1),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),
},table=>[index('project_controls_visibility_updated').on(table.visibility,table.updatedAt),index('project_controls_source_created').on(table.source,table.createdAt),uniqueIndex('project_controls_unique_admin_name').on(table.normalizedName).where(sql`${table.source}='admin' AND ${table.normalizedName} IS NOT NULL`),uniqueIndex('project_controls_unique_admin_host').on(table.normalizedHost).where(sql`${table.source}='admin' AND ${table.normalizedHost} IS NOT NULL`),check('project_controls_source_valid',sql`${table.source} IN ('existing','admin')`),check('project_controls_visibility_valid',sql`${table.visibility} IN ('public','hidden','archived')`),check('project_controls_featured_valid',sql`${table.featured} IS NULL OR ${table.featured} IN (0,1)`),check('project_controls_artwork_override_valid',sql`${table.artworkOverride} IN (0,1)`)]);
export const controlContent=sqliteTable('control_content',{
 entityType:text('entity_type').notNull(),entityId:text('entity_id').notNull(),hidden:integer('hidden').notNull().default(0),reason:text('reason').notNull().default(''),revision:integer('revision').notNull().default(1),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),
},table=>[primaryKey({columns:[table.entityType,table.entityId]}),index('control_content_hidden_updated').on(table.hidden,table.updatedAt),check('control_content_type_valid',sql`${table.entityType} IN ('profile','update')`),check('control_content_hidden_valid',sql`${table.hidden} IN (0,1)`)]);
export const controlSettings=sqliteTable('control_settings',{
 id:text('id').primaryKey(),payloadJson:text('payload_json').notNull(),revision:integer('revision').notNull(),updatedAt:integer('updated_at').notNull(),updatedBy:text('updated_by').notNull(),
},table=>[check('control_settings_singleton',sql`${table.id}='site'`)]);
export const controlMetricEvents=sqliteTable('control_metric_events',{
 id:text('id').primaryKey(),day:text('day').notNull(),kind:text('kind').notNull(),projectId:text('project_id').notNull().default(''),createdAt:integer('created_at').notNull(),
},table=>[index('control_metric_day_kind').on(table.day,table.kind),index('control_metric_project_day').on(table.projectId,table.day),check('control_metric_kind_valid',sql`${table.kind} IN ('visit','project_view','outbound')`)]);

export const controlProjectArtwork=sqliteTable('control_project_artwork',{
 id:text('id').primaryKey(),projectId:text('project_id').notNull(),uploaderId:text('uploader_id').notNull(),objectKey:text('object_key').notNull(),kind:text('kind').notNull(),mime:text('mime').notNull(),width:integer('width').notNull(),height:integer('height').notNull(),byteSize:integer('byte_size').notNull(),digest:text('digest').notNull(),status:text('status').notNull().default('uploading'),createdAt:integer('created_at').notNull(),
},table=>[uniqueIndex('control_artwork_object_key').on(table.objectKey),index('control_artwork_uploader_created').on(table.uploaderId,table.createdAt),index('control_artwork_project_status').on(table.projectId,table.status),check('control_artwork_kind_valid',sql`${table.kind} IN ('logo','banner')`),check('control_artwork_mime_valid',sql`${table.mime}='image/png'`),check('control_artwork_status_valid',sql`${table.status} IN ('uploading','ready','failed')`)]);

export const projectFollows = sqliteTable('project_follows', {
  userId:text('user_id').notNull(), projectId:text('project_id').notNull(), followedAt:integer('followed_at').notNull(),
}, t=>[primaryKey({columns:[t.userId,t.projectId]}),index('project_follow_counts').on(t.projectId,t.userId),
  index('member_follow_timeline').on(t.userId,t.followedAt,t.projectId)]);

export const discoveryMembers = sqliteTable('discovery_members', {
  userId: text('user_id').primaryKey(), interests: text('interests').notNull().default('[]'),
  notificationsEnabled: integer('notifications_enabled').notNull().default(1), onboarding: text('onboarding'),
});
export const discoveryReads = sqliteTable('discovery_reads', {
  userId: text('user_id').notNull(), updateId: text('update_id').notNull().references(()=>projectUpdates.id),
}, t=>[primaryKey({columns:[t.userId,t.updateId]})]);
export const discoveryConfig = sqliteTable('discovery_config', {
  id: text('id').primaryKey(), payloadJson: text('payload_json').notNull(), revision: integer('revision').notNull(),
});

export const walletClaimChallenges=sqliteTable('wallet_claim_challenges',{
  id:text('id').primaryKey(),claimId:text('claim_id').notNull().references(()=>projectClaims.id),
  projectId:text('project_id').notNull(),userId:text('user_id').notNull(),address:text('address').notNull(),contract:text('contract').notNull(),
  origin:text('origin').notNull(),browserHash:text('browser_hash').notNull(),message:text('message').notNull(),revision:integer('revision').notNull(),
  createdAt:integer('created_at').notNull(),expiresAt:integer('expires_at').notNull(),consumedAt:integer('consumed_at'),
  outcome:text('outcome').notNull().default('issued'),signature:text('signature'),
},t=>[index('wallet_challenge_account_time').on(t.userId,t.createdAt),index('wallet_challenge_time').on(t.createdAt)]);
export const walletClaimEvidence=sqliteTable('wallet_claim_evidence',{
  claimId:text('claim_id').primaryKey().references(()=>projectClaims.id),challengeId:text('challenge_id').notNull().unique().references(()=>walletClaimChallenges.id),
  evidenceJson:text('evidence_json').notNull(),recheckJson:text('recheck_json'),
});
export const walletClaimChecks=sqliteTable('wallet_claim_checks',{
  id:text('id').primaryKey(),claimId:text('claim_id').notNull().references(()=>projectClaims.id),
  challengeId:text('challenge_id').notNull().references(()=>walletClaimChallenges.id),reviewerId:text('reviewer_id').notNull(),
  revision:integer('revision').notNull(),resultJson:text('result_json').notNull(),checkedAt:integer('checked_at').notNull(),
},t=>[index('wallet_checks_claim').on(t.claimId,t.checkedAt)]);
export const claimRpcUsage=sqliteTable('claim_rpc_usage',{
  id:text('id').primaryKey(),userId:text('user_id').notNull(),createdAt:integer('created_at').notNull(),
},t=>[index('claim_rpc_member_time').on(t.userId,t.createdAt),index('claim_rpc_time').on(t.createdAt)]);

export const analyticsMeta=sqliteTable('analytics_meta',{
  id:integer('id').primaryKey(),startMs:integer('start_ms').notNull(),activeDay:text('active_day').notNull(),accepted:integer('accepted').notNull().default(0),
});
export const analyticsDaily=sqliteTable('analytics_daily',{
  day:text('day').notNull(),projectId:text('project_id').notNull(),kind:text('kind').notNull(),dimension:text('dimension').notNull().default(''),total:integer('total').notNull(),
},t=>[primaryKey({columns:[t.day,t.projectId,t.kind,t.dimension]}),index('analytics_project_day').on(t.projectId,t.day)]);
export const analyticsEvents=sqliteTable('analytics_events',{
  id:text('id').primaryKey(),day:text('day').notNull(),projectId:text('project_id').notNull(),kind:text('kind').notNull(),
  dimension:text('dimension').notNull(),visitor:text('visitor').notNull(),createdAt:integer('created_at').notNull(),
},t=>[index('analytics_event_expiry').on(t.day),index('analytics_event_visitors').on(t.projectId,t.kind,t.visitor,t.day)]);
export const claimEligibilityCache=sqliteTable('claim_eligibility_cache',{
  projectId:text('project_id').primaryKey(),binding:text('binding').notNull(),status:text('status').notNull(),ownerToken:text('owner_token').notNull(),
  resultJson:text('result_json').notNull(),checkedAt:integer('checked_at').notNull(),expiresAt:integer('expires_at').notNull(),
},t=>[index('claim_eligibility_checked').on(t.checkedAt)]);

export const taxonomyCategories=sqliteTable('taxonomy_categories',{
 id:text('id').primaryKey(),name:text('name').notNull().unique(),position:integer('position').notNull(),archived:integer('archived').notNull().default(0)
},t=>[check('taxonomy_archived',sql`${t.archived} IN (0,1)`)]);
export const projectCategories=sqliteTable('project_categories',{
 projectId:text('project_id').notNull(),categoryId:text('category_id').notNull().references(()=>taxonomyCategories.id),isPrimary:integer('is_primary').notNull()
},t=>[primaryKey({columns:[t.projectId,t.categoryId]}),uniqueIndex('project_primary_category').on(t.projectId).where(sql`${t.isPrimary}=1`),index('category_members').on(t.categoryId,t.projectId),check('category_primary',sql`${t.isPrimary} IN (0,1)`)]);
export const taxonomyReviews=sqliteTable('taxonomy_reviews',{
 revision:integer('revision').primaryKey(),actor:text('actor').notNull(),action:text('action').notNull(),detail:text('detail').notNull(),reviewedAt:integer('reviewed_at').notNull()
});

export const calendarTypes = sqliteTable('calendar_types',{
  id:text('id').primaryKey(),name:text('name').notNull(),archived:integer('archived').notNull().default(0),revision:integer('revision').notNull().default(1)
});
export const calendarEvents = sqliteTable('calendar_events',{
  id:text('id').primaryKey(),projectId:text('project_id').notNull(),typeId:text('type_id').notNull().references(()=>calendarTypes.id),
  draft:text('draft').notNull(),published:text('published'),publishedAt:integer('published_at'),status:text('status').notNull(),
  revision:integer('revision').notNull(),featured:integer('featured').notNull().default(0),source:text('source'),sourceHash:text('source_hash'),
  actor:text('actor').notNull(),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull()
},t=>[index('calendar_project_events').on(t.projectId,t.status),uniqueIndex('calendar_source').on(t.projectId,t.source)]);
export const calendarHistory=sqliteTable('calendar_history',{
  id:integer('id').primaryKey({autoIncrement:true}),eventId:text('event_id').notNull(),actor:text('actor').notNull(),action:text('action').notNull(),
  reason:text('reason').notNull(),revision:integer('revision').notNull(),snapshot:text('snapshot').notNull(),createdAt:integer('created_at').notNull()
},t=>[index('calendar_history_event_action_revision').on(t.eventId,t.action,t.revision)]);
export const calendarMembers=sqliteTable('calendar_members',{
  userId:text('user_id').notNull(),eventId:text('event_id').notNull().references(()=>calendarEvents.id),
  reminder:integer('reminder').notNull().default(0)
},t=>[primaryKey({columns:[t.userId,t.eventId]})]);

export const sourceSuggestions=sqliteTable('source_suggestions',{
  id:text('id').primaryKey(),projectId:text('project_id').notNull(),projectName:text('project_name').notNull(),
  sourceUrl:text('source_url').notNull(),evidence:text('evidence').notNull(),status:text('status').notNull().default('pending'),
  revision:integer('revision').notNull().default(1),updatedAt:integer('updated_at').notNull()
},t=>[index('source_suggestion_queue').on(t.status,t.updatedAt)]);

export const lammbVaultWallets = sqliteTable('lammb_vault_wallets', {
  browserHash:text('browser_hash').primaryKey().notNull(),
  challengeId:text('challenge_id').notNull(),
  origin:text('origin').notNull(),
  address:text('address').notNull(),
  issuedAt:integer('issued_at').notNull(),
  expiresAt:integer('expires_at').notNull(),
  usedAt:integer('used_at'),
  sessionHash:text('session_hash'),
}, table=>[index('lammb_vault_wallets_expiry').on(table.expiresAt)]);
export const lammbVaultLimits = sqliteTable('lammb_vault_limits', {
  key:text('key').primaryKey().notNull(),
  expiresAt:integer('expires_at').notNull(),
  count:integer('count').notNull(),
},table=>[index('lammb_vault_limits_expiry').on(table.expiresAt)]);
export const lammbVaultReceipts = sqliteTable('lammb_vault_receipts', {
  hash:text('hash').primaryKey().notNull(),
  tokenId:text('token_id').notNull(),
  recipient:text('recipient').notNull(),
  asset:text('asset').notNull(),
  amount:text('amount').notNull(),
  block:integer('block_number').notNull(),
  blockHash:text('block_hash').notNull(),
  timestamp:integer('block_timestamp').notNull(),
  createdAt:integer('created_at').notNull(),
},table=>[
  index('lammb_vault_receipts_block').on(table.block),
  check('lammb_vault_receipts_asset',sql`${table.asset} IN ('ETH','WETH','USDG')`),
  check('lammb_vault_receipts_positive',sql`length(${table.amount}) BETWEEN 1 AND 78 AND ${table.amount} NOT GLOB '*[^0-9]*' AND substr(${table.amount},1,1) BETWEEN '1' AND '9'`),
]);
export const lammbVaultTreasury = sqliteTable('lammb_vault_treasury', {
  id:integer('id').primaryKey().notNull(),
  address:text('address'),
  revision:integer('revision').notNull(),
  updatedAt:integer('updated_at').notNull(),
  updatedBy:text('updated_by').notNull(),
},table=>[check('lammb_vault_treasury_singleton',sql`${table.id}=1`)]);

export const adCampaigns = sqliteTable('rmt_ad_campaigns',{
  id:text('id').primaryKey(),
  userId:text('user_id').notNull(),
  projectId:text('project_id').notNull(),
  ownerRevision:integer('owner_revision').notNull(),
  tier:text('tier').notNull(),
  state:text('state').notNull(),
  mode:text('mode'),
  subtotal:integer('subtotal').notNull(),
  created:integer('created').notNull(),
  updated:integer('updated').notNull(),
  checkoutStarted:integer('checkout_started'),
  checkoutOrigin:text('checkout_origin'),
  session:text('stripe_session'),
  intent:text('stripe_intent'),
  charge:text('stripe_charge'),
  tax:integer('tax').notNull().default(0),
  gross:integer('gross').notNull().default(0),
  fee:integer('fee'),
  refunded:integer('refunded').notNull().default(0),
  ethRecipient:text('eth_recipient'),
  ethWei:text('eth_wei'),
  ethRate:text('eth_rate'),
  ethExpires:integer('eth_expires'),
  ethHash:text('eth_hash'),
  ethPayer:text('eth_payer'),
  ethBlock:integer('eth_block'),
  ethBlockHash:text('eth_block_hash'),
  ethPaidAt:integer('eth_paid_at'),
  ethReview:integer('eth_review').notNull().default(0),
  starts:integer('starts'),
  ends:integer('ends'),
  reviewer:text('reviewer'),
  reason:text('reason'),
},t=>[
  uniqueIndex('rmt_ad_eth_quote').on(t.ethRecipient,t.ethWei),
  uniqueIndex('rmt_ad_eth_hash').on(t.ethHash),
  index('rmt_ad_owner').on(t.userId,t.created),
  index('rmt_ad_inventory').on(t.tier,t.state,t.ends),
  uniqueIndex('rmt_ad_stripe_session').on(t.session),
  uniqueIndex('rmt_ad_stripe_intent').on(t.intent),
  uniqueIndex('rmt_ad_stripe_charge').on(t.charge),
  check('rmt_ad_valid_tier',sql`${t.tier} in ('featured','spotlight','premier')`),
  check('rmt_ad_valid_state',sql`${t.state} in ('requested','approved','checkout','active','rejected','expired','canceled','reversed')`),
  check('rmt_ad_valid_mode',sql`${t.mode} is null or ${t.mode} in ('live','test')`),
]);
export const adMetrics = sqliteTable('rmt_ad_metrics',{
  campaignId:text('campaign_id').notNull().references(()=>adCampaigns.id,{onDelete:'cascade'}),
  day:text('day').notNull(),
  kind:text('kind').notNull(),
  count:integer('count').notNull(),
  seen:text('seen').notNull(),
},t=>[
  primaryKey({columns:[t.campaignId,t.day,t.kind]}),
  check('rmt_ad_metric_kind',sql`${t.kind} in ('impression','click')`),
]);
export const lammbMarketObservations = sqliteTable('lammb_market_observations',{
  hour:integer('hour').primaryKey(),
  observed:integer('observed').notNull(),
  ask:integer('ask').notNull(),
  hashvalue:integer('hashvalue').notNull(),
  depth:integer('depth').notNull(),
  poolBps:integer('pool_bps').notNull(),
  marketBps:integer('market_bps').notNull(),
});

export const lammbWeeklyReports = sqliteTable('lammb_weekly_reports',{
  day:integer('day').primaryKey(),
  saved:integer('saved').notNull(),
  report:text('report').notNull(),
});

export const lammbBtcEntries = sqliteTable('lammb_btc_entries',{
  txid:text('txid').primaryKey(),
  address:text('address').notNull(),
  category:text('category').notNull(),
  delta:integer('delta').notNull(),
  fee:integer('fee').notNull(),
  height:integer('height').notNull(),
  blockHash:text('block_hash').notNull(),
  occurred:integer('occurred').notNull(),
  recorded:integer('recorded').notNull(),
  actor:text('actor').notNull(),
},t=>[index('lammb_btc_address_time').on(t.address,t.height)]);

export const lammbBraiinsCredential = sqliteTable('lammb_braiins_credential',{
  id:integer('id').primaryKey().notNull(),
  revision:text('revision').notNull(),
  nonce:text('nonce').notNull(),
  ciphertext:text('ciphertext').notNull(),
  verifiedAt:integer('verified_at').notNull(),
},t=>[check('lammb_braiins_singleton',sql`${t.id}=1`)]);

export const lammbSpotEvidence = sqliteTable('lammb_spot_evidence',{
  hour:integer('hour').primaryKey().notNull(),
  observed:integer('observed').notNull(),
  usdCents:integer('usd_cents').notNull(),
  bid:integer('bid').notNull(),
  bidDepth:integer('bid_depth').notNull(),
});
