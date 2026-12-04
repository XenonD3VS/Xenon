-- Database schema shared by both storage drivers.
-- The MySQL driver turns this into CREATE TABLE / ALTER TABLE statements on start,
-- the JSON driver uses it for defaults, unique checks and type casting.
--
-- column types: id, string(len), text, json, int, bigint, float, bool, time (unix seconds)

Schema = {}

local function col(type, extra)
    extra = extra or {}
    extra.type = type
    return extra
end

-- physical table name in MySQL: the phone_ prefix is replaced by Config.Storage.TablePrefix,
-- so the tables never collide with another phone script in the same database
local PREFIX = (Config.Storage and Config.Storage.TablePrefix) or 'xphone_'

local function define(name, def)
    def.name = name
    def.table = PREFIX .. name:gsub('^phone_', '')
    def.order = {}
    for _, c in ipairs(def.columns) do def.order[#def.order + 1] = c[1] end
    local map = {}
    for _, c in ipairs(def.columns) do map[c[1]] = c[2] end
    def.map = map
    Schema[name] = def
end

define('phone_phones', {
    columns = {
        { 'id', col('id') },
        { 'identifier', col('string', { len = 80 }) },
        { 'number', col('string', { len = 20 }) },
        { 'name', col('string', { len = 64, default = '' }) },
        { 'email', col('string', { len = 100 }) },
        { 'balance', col('bigint', { default = 0 }) },
        { 'battery', col('int', { default = 100 }) },
        { 'settings', col('json') },
        { 'last_seen', col('time', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    unique = { { 'identifier' }, { 'number' } },
})

define('phone_contacts', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 20 }) },
        { 'name', col('string', { len = 64 }) },
        { 'number', col('string', { len = 20 }) },
        { 'email', col('string', { len = 100 }) },
        { 'avatar', col('text') },
        { 'favourite', col('bool', { default = false }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'owner' } },
})

define('phone_calls', {
    columns = {
        { 'id', col('id') },
        { 'caller', col('string', { len = 20 }) },
        { 'callee', col('string', { len = 20 }) },
        { 'status', col('string', { len = 16 }) },   -- answered | missed | declined | busy
        { 'duration', col('int', { default = 0 }) },
        { 'hidden', col('bool', { default = false }) },
        { 'company', col('string', { len = 32 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'caller' }, { 'callee' } },
})

define('phone_conversations', {
    columns = {
        { 'id', col('id') },
        { 'is_group', col('bool', { default = false }) },
        { 'name', col('string', { len = 64 }) },
        { 'avatar', col('text') },
        { 'owner', col('string', { len = 20 }) },
        { 'last_message', col('text') },
        { 'last_sender', col('string', { len = 20 }) },
        { 'last_at', col('time', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
})

define('phone_conversation_members', {
    columns = {
        { 'id', col('id') },
        { 'conversation_id', col('int') },
        { 'number', col('string', { len = 20 }) },
        { 'unread', col('int', { default = 0 }) },
        { 'hidden', col('bool', { default = false }) },
        { 'muted', col('bool', { default = false }) },
        { 'last_read', col('time', { default = 0 }) },
        { 'cleared_at', col('time', { default = 0 }) },
    },
    index = { { 'conversation_id' }, { 'number' } },
})

define('phone_messages', {
    columns = {
        { 'id', col('id') },
        { 'conversation_id', col('int') },
        { 'sender', col('string', { len = 20 }) },
        { 'content', col('text') },
        { 'attachments', col('json') },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'conversation_id' } },
})

define('phone_photos', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 20 }) },
        { 'url', col('text') },
        { 'kind', col('string', { len = 12, default = 'photo' }) },  -- photo | selfie | video | import
        { 'favourite', col('bool', { default = false }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'owner' } },
})

-- locally stored images (Config.Upload.Method = 'local')
define('phone_media', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 20 }) },
        { 'mime', col('string', { len = 32 }) },
        { 'data', col('text', { external = true }) }, -- base64 data url (JSON driver keeps it in its own file)
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'owner' } },
})

define('phone_notifications', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 20 }) },
        { 'app', col('string', { len = 24 }) },
        { 'title', col('string', { len = 120 }) },
        { 'content', col('text') },
        { 'data', col('json') },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'owner' } },
})

define('phone_mails', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 100 }) },
        { 'box', col('string', { len = 10, default = 'inbox' }) }, -- inbox | sent | trash
        { 'sender', col('string', { len = 100 }) },
        { 'sender_name', col('string', { len = 64 }) },
        { 'recipient', col('string', { len = 100 }) },
        { 'subject', col('string', { len = 160 }) },
        { 'body', col('text') },
        { 'attachments', col('json') },
        { 'is_read', col('bool', { default = false }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'owner' } },
})

define('phone_transactions', {
    columns = {
        { 'id', col('id') },
        { 'number', col('string', { len = 20 }) },
        { 'amount', col('bigint') },
        { 'label', col('string', { len = 120 }) },
        { 'counterparty', col('string', { len = 64 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'number' } },
})

define('phone_crypto', {
    columns = {
        { 'id', col('id') },
        { 'number', col('string', { len = 20 }) },
        { 'coin', col('string', { len = 16 }) },
        { 'amount', col('float', { default = 0 }) },
        { 'invested', col('float', { default = 0 }) },
    },
    index = { { 'number' } },
})

define('phone_kv', {
    columns = {
        { 'id', col('id') },
        { 'k', col('string', { len = 64 }) },
        { 'v', col('json') },
    },
    unique = { { 'k' } },
})

-- social apps (chirp, pixly, vibe) share these tables
define('phone_social_accounts', {
    columns = {
        { 'id', col('id') },
        { 'app', col('string', { len = 12 }) },
        { 'owner', col('string', { len = 20 }) },
        { 'username', col('string', { len = 32 }) },
        { 'display_name', col('string', { len = 48 }) },
        { 'password', col('string', { len = 128 }) },
        { 'avatar', col('text') },
        { 'banner', col('text') },
        { 'bio', col('text') },
        { 'verified', col('bool', { default = false }) },
        { 'private', col('bool', { default = false }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'app' }, { 'owner' } },
})

define('phone_social_posts', {
    columns = {
        { 'id', col('id') },
        { 'app', col('string', { len = 12 }) },
        { 'kind', col('string', { len = 10, default = 'post' }) }, -- post | reply | story
        { 'account_id', col('int') },
        { 'content', col('text') },
        { 'media', col('json') },
        { 'reply_to', col('int') },
        { 'repost_of', col('int') },
        { 'likes', col('int', { default = 0 }) },
        { 'reposts', col('int', { default = 0 }) },
        { 'replies', col('int', { default = 0 }) },
        { 'views', col('int', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'app' }, { 'account_id' } },
})

define('phone_social_likes', {
    columns = {
        { 'id', col('id') },
        { 'app', col('string', { len = 12 }) },
        { 'post_id', col('int') },
        { 'account_id', col('int') },
        { 'kind', col('string', { len = 8, default = 'like' }) }, -- like | repost
    },
    index = { { 'post_id' }, { 'account_id' } },
})

define('phone_social_follows', {
    columns = {
        { 'id', col('id') },
        { 'app', col('string', { len = 12 }) },
        { 'follower', col('int') },
        { 'followed', col('int') },
    },
    index = { { 'follower' }, { 'followed' } },
})

define('phone_social_activity', {
    columns = {
        { 'id', col('id') },
        { 'app', col('string', { len = 12 }) },
        { 'account_id', col('int') },
        { 'from_id', col('int') },
        { 'type', col('string', { len = 12 }) }, -- like | follow | reply | repost | mention
        { 'post_id', col('int') },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'account_id' } },
})

define('phone_flame_profiles', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 20 }) },
        { 'name', col('string', { len = 32 }) },
        { 'age', col('int', { default = 21 }) },
        { 'bio', col('text') },
        { 'photos', col('json') },
        { 'interests', col('json') },
        { 'gender', col('string', { len = 8, default = 'x' }) },
        { 'looking_for', col('string', { len = 8, default = 'all' }) },
        { 'active', col('bool', { default = true }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    unique = { { 'owner' } },
})

define('phone_flame_swipes', {
    columns = {
        { 'id', col('id') },
        { 'swiper', col('int') },
        { 'swiped', col('int') },
        { 'liked', col('bool', { default = false }) },
        { 'super', col('bool', { default = false }) },
    },
    index = { { 'swiper' }, { 'swiped' } },
})

define('phone_flame_matches', {
    columns = {
        { 'id', col('id') },
        { 'a', col('int') },
        { 'b', col('int') },
        { 'last_message', col('text') },
        { 'last_at', col('time', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'a' }, { 'b' } },
})

-- generic channel chat (flame matches, shadow channels, company threads)
define('phone_chat_messages', {
    columns = {
        { 'id', col('id') },
        { 'channel', col('string', { len = 64 }) },
        { 'sender', col('string', { len = 32 }) },
        { 'sender_name', col('string', { len = 48 }) },
        { 'content', col('text') },
        { 'attachments', col('json') },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'channel' } },
})

define('phone_ads', {
    columns = {
        { 'id', col('id') },
        { 'app', col('string', { len = 10 }) }, -- pages | market
        { 'owner', col('string', { len = 20 }) },
        { 'author', col('string', { len = 64 }) },
        { 'title', col('string', { len = 120 }) },
        { 'description', col('text') },
        { 'price', col('bigint') },
        { 'category', col('string', { len = 24 }) },
        { 'media', col('json') },
        { 'sold', col('bool', { default = false }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'app' } },
})

define('phone_shadow_channels', {
    columns = {
        { 'id', col('id') },
        { 'name', col('string', { len = 32 }) },
        { 'password', col('string', { len = 128 }) },
        { 'owner', col('string', { len = 20 }) },
        { 'last_message', col('text') },
        { 'last_at', col('time', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    unique = { { 'name' } },
})

define('phone_shadow_members', {
    columns = {
        { 'id', col('id') },
        { 'channel_id', col('int') },
        { 'number', col('string', { len = 20 }) },
    },
    index = { { 'channel_id' }, { 'number' } },
})

define('phone_company_threads', {
    columns = {
        { 'id', col('id') },
        { 'company', col('string', { len = 32 }) },
        { 'number', col('string', { len = 20 }) },
        { 'last_message', col('text') },
        { 'last_at', col('time', { default = 0 }) },
        { 'unread_company', col('int', { default = 0 }) },
        { 'unread_customer', col('int', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'company' }, { 'number' } },
})

-- employees of companies (hired in the phone, or seen with the job / ACE)
define('phone_company_employees', {
    columns = {
        { 'id', col('id') },
        { 'company', col('string', { len = 32 }) },
        { 'identifier', col('string', { len = 80 }) },
        { 'number', col('string', { len = 20 }) },
        { 'name', col('string', { len = 64, default = '' }) },
        { 'grade', col('int', { default = 0 }) },
        { 'grade_label', col('string', { len = 48 }) },
        { 'boss', col('bool', { default = false }) },
        { 'via', col('string', { len = 8, default = 'phone' }) },
        { 'hired_at', col('time', { default = 0 }) },
        { 'last_seen', col('time', { default = 0 }) },
    },
    unique = { { 'company', 'identifier' } },
    index = { { 'identifier' }, { 'number' } },
})

define('phone_company_accounts', {
    columns = {
        { 'id', col('id') },
        { 'company', col('string', { len = 32 }) },
        { 'balance', col('bigint', { default = 0 }) },
    },
    unique = { { 'company' } },
})

define('phone_notes', {
    columns = {
        { 'id', col('id') },
        { 'owner', col('string', { len = 20 }) },
        { 'title', col('string', { len = 120 }) },
        { 'content', col('text') },
        { 'pinned', col('bool', { default = false }) },
        { 'updated_at', col('time', { default = 0 }) },
        { 'created_at', col('time', { default = 0 }) },
    },
    index = { { 'owner' } },
})
