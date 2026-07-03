-- Fun games 用户数据库表结构

-- 创建数据库
CREATE DATABASE IF NOT EXISTS fun_games DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE fun_games;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '用户ID',
    username VARCHAR(32) NOT NULL UNIQUE COMMENT '用户名',
    password VARCHAR(255) NOT NULL COMMENT '密码（加密存储）',
    nickname VARCHAR(32) DEFAULT '' COMMENT '昵称',
    avatar VARCHAR(255) DEFAULT '' COMMENT '头像URL',
    max_level INT DEFAULT 0 COMMENT '最高通关关卡（0表示未通关，1表示通关第1关）',
    role TINYINT DEFAULT 0 COMMENT '角色：0-普通用户，1-管理员，2-超级管理员',
    last_login_time BIGINT UNSIGNED DEFAULT 0 COMMENT '最后登录时间',
    create_time BIGINT UNSIGNED DEFAULT 0 COMMENT '创建时间',
    update_time BIGINT UNSIGNED DEFAULT 0 COMMENT '更新时间',
    status TINYINT DEFAULT 1 COMMENT '状态：0-禁用，1-正常',
    INDEX idx_username (username),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- 兼容旧表：添加缺失的字段（兼容MySQL 5.7及以下版本）
SET @exist_role := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = 'fun_games' AND table_name = 'users' AND column_name = 'role');
SET @exist_status := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = 'fun_games' AND table_name = 'users' AND column_name = 'status');
SET @exist_create_time := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = 'fun_games' AND table_name = 'users' AND column_name = 'create_time');
SET @exist_update_time := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE table_schema = 'fun_games' AND table_name = 'users' AND column_name = 'update_time');

SET @sql_role = IF(@exist_role = 0, 'ALTER TABLE users ADD COLUMN role TINYINT DEFAULT 0 COMMENT ''角色：0-普通用户，1-管理员，2-超级管理员'';', 'SELECT 1;');
SET @sql_status = IF(@exist_status = 0, 'ALTER TABLE users ADD COLUMN status TINYINT DEFAULT 1 COMMENT ''状态：0-禁用，1-正常'';', 'SELECT 1;');
SET @sql_create_time = IF(@exist_create_time = 0, 'ALTER TABLE users ADD COLUMN create_time BIGINT UNSIGNED DEFAULT 0 COMMENT ''创建时间'';', 'SELECT 1;');
SET @sql_update_time = IF(@exist_update_time = 0, 'ALTER TABLE users ADD COLUMN update_time BIGINT UNSIGNED DEFAULT 0 COMMENT ''更新时间'';', 'SELECT 1;');

PREPARE stmt FROM @sql_role; EXECUTE stmt; DEALLOCATE PREPARE stmt;
PREPARE stmt FROM @sql_status; EXECUTE stmt; DEALLOCATE PREPARE stmt;
PREPARE stmt FROM @sql_create_time; EXECUTE stmt; DEALLOCATE PREPARE stmt;
PREPARE stmt FROM @sql_update_time; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 插入超级管理员账号（密码经过 bcrypt 加密，原始密码为 admin123）
INSERT IGNORE INTO users (username, password, nickname, avatar, max_level, role, last_login_time, create_time, update_time, status) VALUES 
('admin', '$2b$10$x1puMQexq/sqQUBKo.4UA.K0yvDQKSH8MrfOV85/m9cKFsn6LFdU.', '超级管理员', '', 0, 2, UNIX_TIMESTAMP()*1000, UNIX_TIMESTAMP()*1000, UNIX_TIMESTAMP()*1000, 1);

-- 用户游戏记录表
CREATE TABLE IF NOT EXISTS user_game_records (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '记录ID',
    user_id INT UNSIGNED NOT NULL COMMENT '用户ID',
    level INT UNSIGNED NOT NULL COMMENT '关卡',
    score INT UNSIGNED DEFAULT 0 COMMENT '得分',
    stars TINYINT DEFAULT 0 COMMENT '获得星星数',
    completed_at BIGINT UNSIGNED DEFAULT 0 COMMENT '通关时间',
    created_at BIGINT UNSIGNED DEFAULT 0 COMMENT '记录创建时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_level (level),
    UNIQUE KEY uk_user_level (user_id, level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户游戏记录表';

-- 用户关卡进度表（用于更细粒度的关卡解锁管理）
CREATE TABLE IF NOT EXISTS user_level_progress (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '记录ID',
    user_id INT UNSIGNED NOT NULL COMMENT '用户ID',
    max_unlocked_level INT UNSIGNED DEFAULT 0 COMMENT '最大解锁关卡',
    max_completed_level INT DEFAULT -1 COMMENT '最大通关关卡（-1表示未通关任何关卡）',
    max_level_score INT UNSIGNED DEFAULT 0 COMMENT '最高关通关分数',
    total_score INT UNSIGNED DEFAULT 0 COMMENT '总得分',
    total_stars INT UNSIGNED DEFAULT 0 COMMENT '总星星数',
    endless_score INT UNSIGNED DEFAULT 0 COMMENT '无尽模式最高分',
    updated_at BIGINT UNSIGNED DEFAULT 0 COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户关卡进度表';
