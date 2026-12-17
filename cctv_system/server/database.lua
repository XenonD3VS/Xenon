-- Databáze (oxmysql). Tabulky se vytvoří automaticky.
DB = {}

DB.Schema = {
    [[CREATE TABLE IF NOT EXISTS `cctv_businesses` (
        `id` VARCHAR(48) NOT NULL, `name` VARCHAR(64) NOT NULL, `owner` VARCHAR(80) NOT NULL,
        `camera_limit` INT NULL DEFAULT NULL, `zone` LONGTEXT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_owner` (`owner`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4]],
    [[CREATE TABLE IF NOT EXISTS `cctv_business_members` (
        `business_id` VARCHAR(48) NOT NULL, `identifier` VARCHAR(80) NOT NULL,
        `name` VARCHAR(80) NULL DEFAULT NULL, `permissions` LONGTEXT NULL,
        `added_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`business_id`, `identifier`), KEY `idx_identifier` (`identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4]],
    [[CREATE TABLE IF NOT EXISTS `cctv_cameras` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
        `cam_system` VARCHAR(16) NOT NULL, `model_key` VARCHAR(48) NOT NULL, `model` VARCHAR(64) NOT NULL,
        `cam_type` VARCHAR(16) NOT NULL DEFAULT 'ROTATABLE',
        `x` DOUBLE NOT NULL, `y` DOUBLE NOT NULL, `z` DOUBLE NOT NULL,
        `rx` DOUBLE NOT NULL DEFAULT 0, `ry` DOUBLE NOT NULL DEFAULT 0, `rz` DOUBLE NOT NULL DEFAULT 0,
        `name` VARCHAR(64) NOT NULL, `category` VARCHAR(48) NOT NULL DEFAULT '',
        `business_id` VARCHAR(48) NULL DEFAULT NULL, `department` VARCHAR(32) NULL DEFAULT NULL,
        `installer` VARCHAR(80) NOT NULL, `installer_name` VARCHAR(80) NOT NULL DEFAULT '',
        `installed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `status` VARCHAR(16) NOT NULL DEFAULT 'ok', `health` INT NOT NULL DEFAULT 100, `config` LONGTEXT NULL,
        PRIMARY KEY (`id`), KEY `idx_system` (`cam_system`), KEY `idx_business` (`business_id`),
        KEY `idx_department` (`department`), KEY `idx_status` (`status`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4]],
    [[CREATE TABLE IF NOT EXISTS `cctv_categories` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
        `cam_system` VARCHAR(16) NOT NULL, `scope` VARCHAR(48) NOT NULL DEFAULT '',
        `name` VARCHAR(48) NOT NULL, `created_by` VARCHAR(80) NOT NULL DEFAULT '',
        PRIMARY KEY (`id`), UNIQUE KEY `uq_category` (`cam_system`, `scope`, `name`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4]],
}

function DB.Init()
    for _, q in ipairs(DB.Schema) do
        MySQL.query.await(q)
    end
end

local function enc(t) if t == nil then return nil end return json.encode(t) end
local function dec(s) if type(s) ~= 'string' or s == '' then return nil end local ok, v = pcall(json.decode, s) return ok and v or nil end
DB.Decode = dec

-- ===== Businessy =====
function DB.LoadBusinesses()
    return MySQL.query.await('SELECT `id`, `name`, `owner`, `camera_limit`, `zone` FROM `cctv_businesses`', {}) or {}
end

function DB.LoadMembers()
    return MySQL.query.await('SELECT `business_id`, `identifier`, `name`, `permissions` FROM `cctv_business_members`', {}) or {}
end

function DB.UpsertBusiness(id, name, owner, limit, zone)
    MySQL.update.await([[INSERT INTO `cctv_businesses` (`id`, `name`, `owner`, `camera_limit`, `zone`) VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `owner` = VALUES(`owner`), `camera_limit` = VALUES(`camera_limit`), `zone` = VALUES(`zone`)]],
        { id, name, owner, limit, enc(zone) })
end

function DB.DeleteBusiness(id)
    MySQL.update.await('DELETE FROM `cctv_business_members` WHERE `business_id` = ?', { id })
    MySQL.update.await('DELETE FROM `cctv_categories` WHERE `cam_system` = ? AND `scope` = ?', { 'business', id })
    MySQL.update.await('DELETE FROM `cctv_businesses` WHERE `id` = ?', { id })
end

function DB.UpsertMember(businessId, identifier, name, perms)
    MySQL.update.await([[INSERT INTO `cctv_business_members` (`business_id`, `identifier`, `name`, `permissions`) VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `permissions` = VALUES(`permissions`)]],
        { businessId, identifier, name, enc(perms) })
end

function DB.DeleteMember(businessId, identifier)
    MySQL.update.await('DELETE FROM `cctv_business_members` WHERE `business_id` = ? AND `identifier` = ?', { businessId, identifier })
end

-- ===== Kamery =====
function DB.LoadCameras()
    return MySQL.query.await([[SELECT `id`, `cam_system`, `model_key`, `model`, `cam_type`, `x`, `y`, `z`, `rx`, `ry`, `rz`,
        `name`, `category`, `business_id`, `department`, `installer`, `installer_name`,
        DATE_FORMAT(`installed_at`, '%Y-%m-%d %H:%i') AS `installed_at`, `status`, `health`, `config` FROM `cctv_cameras`]], {}) or {}
end

function DB.InsertCamera(c)
    return MySQL.insert.await([[INSERT INTO `cctv_cameras`
        (`cam_system`, `model_key`, `model`, `cam_type`, `x`, `y`, `z`, `rx`, `ry`, `rz`, `name`, `category`,
         `business_id`, `department`, `installer`, `installer_name`, `status`, `health`, `config`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)]],
        { c.system, c.model_key, c.model, c.type, c.x, c.y, c.z, c.rx, c.ry, c.rz, c.name, c.category,
          c.business_id, c.department, c.installer, c.installer_name, c.status, c.health, enc(c.config) })
end

function DB.DeleteCamera(id)
    MySQL.update.await('DELETE FROM `cctv_cameras` WHERE `id` = ?', { id })
end

function DB.DeleteBusinessCameras(businessId)
    MySQL.update.await('DELETE FROM `cctv_cameras` WHERE `cam_system` = ? AND `business_id` = ?', { 'business', businessId })
end

function DB.UpdateName(id, name)
    MySQL.update.await('UPDATE `cctv_cameras` SET `name` = ? WHERE `id` = ?', { name, id })
end

function DB.UpdateCategory(id, category)
    MySQL.update.await('UPDATE `cctv_cameras` SET `category` = ? WHERE `id` = ?', { category, id })
end

function DB.UpdateStatus(id, status, health)
    MySQL.update.await('UPDATE `cctv_cameras` SET `status` = ?, `health` = ? WHERE `id` = ?', { status, health, id })
end

function DB.UpdateHealth(id, health)
    MySQL.update.await('UPDATE `cctv_cameras` SET `health` = ? WHERE `id` = ?', { health, id })
end

-- ===== Kategorie =====
function DB.LoadCategories()
    return MySQL.query.await('SELECT `cam_system`, `scope`, `name` FROM `cctv_categories`', {}) or {}
end

function DB.InsertCategory(system, scope, name, by)
    return MySQL.update.await('INSERT IGNORE INTO `cctv_categories` (`cam_system`, `scope`, `name`, `created_by`) VALUES (?, ?, ?, ?)',
        { system, scope, name, by })
end
