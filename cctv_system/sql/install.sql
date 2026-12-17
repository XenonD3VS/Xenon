-- cctv_system – databázové tabulky (resource je vytvoří automaticky; tento soubor slouží jako reference)

CREATE TABLE IF NOT EXISTS `cctv_businesses` (
    `id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(64) NOT NULL,
    `owner` VARCHAR(80) NOT NULL,
    `camera_limit` INT NULL DEFAULT NULL,
    `zone` LONGTEXT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_owner` (`owner`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `cctv_business_members` (
    `business_id` VARCHAR(48) NOT NULL,
    `identifier` VARCHAR(80) NOT NULL,
    `name` VARCHAR(80) NULL DEFAULT NULL,
    `permissions` LONGTEXT NULL,
    `added_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`business_id`, `identifier`),
    KEY `idx_identifier` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `cctv_cameras` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `cam_system` VARCHAR(16) NOT NULL,
    `model_key` VARCHAR(48) NOT NULL,
    `model` VARCHAR(64) NOT NULL,
    `cam_type` VARCHAR(16) NOT NULL DEFAULT 'ROTATABLE',
    `x` DOUBLE NOT NULL, `y` DOUBLE NOT NULL, `z` DOUBLE NOT NULL,
    `rx` DOUBLE NOT NULL DEFAULT 0, `ry` DOUBLE NOT NULL DEFAULT 0, `rz` DOUBLE NOT NULL DEFAULT 0,
    `name` VARCHAR(64) NOT NULL,
    `category` VARCHAR(48) NOT NULL DEFAULT '',
    `business_id` VARCHAR(48) NULL DEFAULT NULL,
    `department` VARCHAR(32) NULL DEFAULT NULL,
    `installer` VARCHAR(80) NOT NULL,
    `installer_name` VARCHAR(80) NOT NULL DEFAULT '',
    `installed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `status` VARCHAR(16) NOT NULL DEFAULT 'ok',
    `health` INT NOT NULL DEFAULT 100,
    `config` LONGTEXT NULL,
    PRIMARY KEY (`id`),
    KEY `idx_system` (`cam_system`),
    KEY `idx_business` (`business_id`),
    KEY `idx_department` (`department`),
    KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `cctv_categories` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `cam_system` VARCHAR(16) NOT NULL,
    `scope` VARCHAR(48) NOT NULL DEFAULT '',
    `name` VARCHAR(48) NOT NULL,
    `created_by` VARCHAR(80) NOT NULL DEFAULT '',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_category` (`cam_system`, `scope`, `name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
