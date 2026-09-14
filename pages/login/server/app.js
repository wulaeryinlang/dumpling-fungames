const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { pool, testConnection } = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());

// 统一响应格式
function response(success, message, data = null) {
    return { success, message, data };
}

// 注册接口
app.post('/api/register', async (req, res) => {
    try {
        const { username, password } = req.body;

        // 参数验证
        if (!username || !password) {
            return res.status(400).json(response(false, '用户名和密码不能为空'));
        }

        if (username.length < 3 || username.length > 32) {
            return res.status(400).json(response(false, '用户名长度应在3-32个字符之间'));
        }

        if (password.length < 6) {
            return res.status(400).json(response(false, '密码长度不能少于6个字符'));
        }

        // 检查用户名是否已存在
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json(response(false, '用户名已存在'));
        }

        // 加密密码
        const hashedPassword = await bcrypt.hash(password, 10);
        const now = Date.now();

        // 插入新用户，max_level 默认为 -1 表示未通关任何关卡
        const [result] = await pool.execute(
            'INSERT INTO users (username, password, nickname, avatar, max_level, last_login_time, create_time, update_time, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [username, hashedPassword, username, '', -1, now, now, now, 1]
        );

        if (result.affectedRows === 1) {
            return res.status(201).json(response(true, '注册成功'));
        } else {
            return res.status(500).json(response(false, '注册失败，请稍后重试'));
        }
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误'));
    }
});

// 登录接口
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        // 参数验证
        if (!username || !password) {
            return res.status(400).json(response(false, '用户名和密码不能为空'));
        }

        // 查询用户
        const [users] = await pool.execute(
            'SELECT id, username, password, nickname, avatar, max_level, role, create_time FROM users WHERE username = ? AND status = 1',
            [username]
        );

        if (users.length === 0) {
            return res.status(401).json(response(false, '用户名或密码错误'));
        }

        const user = users[0];

        // 验证密码
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json(response(false, '用户名或密码错误'));
        }

        // 更新最后登录时间
        await pool.execute(
            'UPDATE users SET last_login_time = ? WHERE id = ?',
            [Date.now(), user.id]
        );

        // 返回用户信息（不包含密码）
        const userInfo = {
            id: user.id,
            username: user.username,
            nickname: user.nickname,
            avatar: user.avatar,
            maxLevel: user.max_level,
            role: user.role,
            lastLoginTime: user.last_login_time,
            createTime: user.create_time
        };

        return res.json(response(true, '登录成功', userInfo));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误'));
    }
});

// 获取用户信息接口
app.get('/api/user/:id', async (req, res) => {
    try {
        const userId = req.params.id;

        const [users] = await pool.execute(
            'SELECT id, username, nickname, avatar, max_level, role, last_login_time, create_time FROM users WHERE id = ? AND status = 1',
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json(response(false, '用户不存在'));
        }

        const user = users[0];
        const userInfo = {
            id: user.id,
            username: user.username,
            nickname: user.nickname,
            avatar: user.avatar,
            maxLevel: user.max_level,
            role: user.role,
            lastLoginTime: user.last_login_time,
            createTime: user.create_time
        };

        return res.json(response(true, '获取成功', userInfo));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误'));
    }
});

// 更新用户信息接口
app.put('/api/user/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        const { nickname, avatar, maxLevel } = req.body;

        const updateFields = [];
        const updateValues = [];

        if (nickname !== undefined) {
            updateFields.push('nickname = ?');
            updateValues.push(nickname);
        }

        if (avatar !== undefined) {
            updateFields.push('avatar = ?');
            updateValues.push(avatar);
        }

        if (maxLevel !== undefined) {
            updateFields.push('max_level = ?');
            updateValues.push(maxLevel);
        }

        if (updateFields.length === 0) {
            return res.status(400).json(response(false, '没有要更新的字段'));
        }

        updateFields.push('last_login_time = ?');
        updateValues.push(Date.now());
        updateValues.push(userId);

        const [result] = await pool.execute(
            `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        if (result.affectedRows === 1) {
            return res.json(response(true, '更新成功'));
        } else {
            return res.status(404).json(response(false, '用户不存在'));
        }
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误'));
    }
});

// 获取排行榜接口
app.get('/api/rankings', async (req, res) => {
    try {
        let limit = parseInt(req.query.limit) || 50;
        // 验证 limit 范围，防止异常值
        if (isNaN(limit) || limit < 1) limit = 50;
        if (limit > 100) limit = 100;

        // 从用户表和进度表联查，按通关关卡优先、最高关分数次之排序
        const [rows] = await pool.query(
            `SELECT
                u.id,
                u.username,
                u.nickname,
                u.avatar,
                COALESCE(ulp.max_completed_level, -1) as maxLevel,
                COALESCE(ulp.max_level_score, 0) as maxLevelScore,
                COALESCE(ulp.total_score, 0) as totalScore,
                COALESCE(ulp.endless_score, 0) as endlessScore
            FROM users u
            LEFT JOIN user_level_progress ulp ON u.id = ulp.user_id
            WHERE u.status = 1 AND ulp.max_completed_level > -1
            ORDER BY ulp.max_completed_level DESC, ulp.max_level_score DESC
            LIMIT ${limit}`
        );

        // 添加排名
        const rankings = rows.map((user, index) => ({
            rank: index + 1,
            ...user
        }));

        return res.json(response(true, '获取成功', rankings));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 获取无尽模式排行榜接口
app.get('/api/rankings/endless', async (req, res) => {
    try {
        let limit = parseInt(req.query.limit) || 50;
        if (isNaN(limit) || limit < 1) limit = 50;
        if (limit > 100) limit = 100;

        const [rows] = await pool.query(
            `SELECT
                u.id,
                u.username,
                u.nickname,
                u.avatar,
                COALESCE(ulp.endless_score, 0) as endlessScore
            FROM users u
            LEFT JOIN user_level_progress ulp ON u.id = ulp.user_id
            WHERE u.status = 1 AND ulp.endless_score > 0
            ORDER BY ulp.endless_score DESC
            LIMIT ${limit}`
        );

        const rankings = rows.map((user, index) => ({
            rank: index + 1,
            ...user
        }));

        return res.json(response(true, '获取成功', rankings));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 获取用户关卡进度接口
app.get('/api/user/:id/progress', async (req, res) => {
    try {
        const userId = req.params.id;

        // 获取用户进度
        const [progress] = await pool.execute(
            'SELECT max_unlocked_level, max_completed_level, total_score, total_stars FROM user_level_progress WHERE user_id = ?',
            [userId]
        );

        // 获取各关卡记录
        const [records] = await pool.execute(
            'SELECT level, score, stars, completed_at as completedAt FROM user_game_records WHERE user_id = ? ORDER BY level ASC',
            [userId]
        );

        const result = {
            maxUnlockedLevel: progress.length > 0 ? progress[0].max_unlocked_level : 0,
            maxCompletedLevel: progress.length > 0 ? progress[0].max_completed_level : -1,
            totalScore: progress.length > 0 ? progress[0].total_score : 0,
            totalStars: progress.length > 0 ? progress[0].total_stars : 0,
            records: records
        };

        return res.json(response(true, '获取成功', result));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 更新用户关卡进度接口（通关时调用）
app.post('/api/user/:id/level-complete', async (req, res) => {
    try {
        const userId = req.params.id;
        const { level, score, stars } = req.body;

        if (level === undefined || score === undefined) {
            return res.status(400).json(response(false, '参数不完整'));
        }

        const now = Date.now();

        // 开始事务
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // 1. 更新或插入关卡记录
            const [recordResult] = await connection.execute(
                `INSERT INTO user_game_records (user_id, level, score, stars, completed_at, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                 score = GREATEST(score, VALUES(score)),
                 stars = GREATEST(stars, VALUES(stars)),
                 completed_at = VALUES(completed_at)`,
                [userId, level, score, stars || 0, now, now]
            );

            // 2. 更新用户最大通关关卡（level 是关卡数，不是索引）
            const [userResult] = await connection.execute(
                `UPDATE users SET max_level = GREATEST(max_level, ?), update_time = ?, last_login_time = ? WHERE id = ?`,
                [level, now, now, userId]
            );

            // 3. 先检查是否已有记录
            const [existing] = await connection.execute(
                'SELECT * FROM user_level_progress WHERE user_id = ?',
                [userId]
            );

            // 4. 更新或插入关卡进度表
            // level 是关卡数（1-10），max_completed_level 存储关卡数，max_unlocked_level = level + 1
            let progressResult;
            if (existing.length === 0) {
                // 插入新记录
                [progressResult] = await connection.execute(
                    `INSERT INTO user_level_progress (user_id, max_unlocked_level, max_completed_level, max_level_score, total_score, total_stars, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [userId, level + 1, level, score, score, stars || 0, now]
                );
            } else {
                const currentMaxLevel = existing[0].max_completed_level;
                
                // 计算新的最高关分数：如果当前关卡是最高关，取较大分数；否则保持原分数
                let newMaxLevelScore = existing[0].max_level_score;
                if (level > currentMaxLevel) {
                    // 通关了新的最高关
                    newMaxLevelScore = score;
                } else if (level === currentMaxLevel) {
                    // 重新通关最高关，取较大分数
                    newMaxLevelScore = Math.max(existing[0].max_level_score, score);
                }
                
                // 更新现有记录
                [progressResult] = await connection.execute(
                    `UPDATE user_level_progress SET
                     max_unlocked_level = GREATEST(max_unlocked_level, ?),
                     max_completed_level = GREATEST(max_completed_level, ?),
                     max_level_score = ?,
                     total_score = total_score + ?,
                     total_stars = total_stars + ?,
                     updated_at = ?
                     WHERE user_id = ?`,
                    [level + 1, level, newMaxLevelScore, score, stars || 0, now, userId]
                );
            }

            await connection.commit();
            connection.release();

            return res.json(response(true, '通关记录保存成功', {
                level: level,
                score: score,
                nextLevel: level + 1
            }));
        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 保存无尽模式分数接口
app.post('/api/user/:id/endless-score', async (req, res) => {
    try {
        const userId = req.params.id;
        const { score } = req.body;

        if (score === undefined || score < 0) {
            return res.status(400).json(response(false, '参数不完整'));
        }

        const now = Date.now();

        const [existing] = await pool.execute(
            'SELECT endless_score FROM user_level_progress WHERE user_id = ?',
            [userId]
        );

        if (existing.length === 0) {
            await pool.execute(
                `INSERT INTO user_level_progress (user_id, endless_score, updated_at)
                 VALUES (?, ?, ?)`,
                [userId, score, now]
            );
        } else {
            const currentEndlessScore = existing[0].endless_score || 0;
            if (score > currentEndlessScore) {
                await pool.execute(
                    `UPDATE user_level_progress SET endless_score = ?, updated_at = ? WHERE user_id = ?`,
                    [score, now, userId]
                );
            }
        }

        return res.json(response(true, '无尽模式分数保存成功', { score: score }));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 调试接口：查看所有用户进度数据
app.get('/api/debug/progress', async (req, res) => {
    try {
        const [users] = await pool.query('SELECT id, username, max_level FROM users WHERE status = 1');
        const [progress] = await pool.query('SELECT * FROM user_level_progress');
        const [records] = await pool.query('SELECT * FROM user_game_records ORDER BY user_id, level');
        
        return res.json(response(true, '调试数据', {
            users: users,
            progress: progress,
            records: records
        }));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误'));
    }
});

// 测试接口：手动更新用户 max_level
app.post('/api/test/update-max-level', async (req, res) => {
    try {
        const { userId, level } = req.body;
        const now = Date.now();
        
        const [result] = await pool.execute(
            'UPDATE users SET max_level = ?, update_time = ?, last_login_time = ? WHERE id = ?',
            [level, now, now, userId]
        );
        
        return res.json(response(true, '测试更新成功', {
            affectedRows: result.affectedRows
        }));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误'));
    }
});

// 管理员创建用户
app.post('/api/admin/user', async (req, res) => {
    try {
        const { username, password, nickname, role, status } = req.body;

        if (!username || !password) {
            return res.status(400).json(response(false, '用户名和密码不能为空'));
        }
        if (username.length < 3 || username.length > 32) {
            return res.status(400).json(response(false, '用户名长度应在3-32个字符之间'));
        }
        if (password.length < 6) {
            return res.status(400).json(response(false, '密码长度至少6个字符'));
        }
        if (role !== undefined && ![0, 1, 2].includes(Number(role))) {
            return res.status(400).json(response(false, '无效的角色'));
        }

        const [exists] = await pool.execute('SELECT id FROM users WHERE username = ?', [username]);
        if (exists.length > 0) {
            return res.status(409).json(response(false, '用户名已存在'));
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const now = Date.now();
        const userRole = role !== undefined ? Number(role) : 0;
        const userStatus = status !== undefined ? Number(status) : 1;

        const [result] = await pool.execute(
            'INSERT INTO users (username, password, nickname, avatar, max_level, role, last_login_time, create_time, update_time, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [username, hashedPassword, nickname || '', '', 0, userRole, 0, now, now, userStatus]
        );

        return res.json(response(true, '用户创建成功', { id: result.insertId }));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 管理员更新用户信息
app.put('/api/admin/user/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        const { nickname, avatar, role, status, max_level, password } = req.body;

        const [user] = await pool.execute('SELECT id, role FROM users WHERE id = ?', [userId]);
        if (user.length === 0) {
            return res.status(404).json(response(false, '用户不存在'));
        }
        if (user[0].role === 2) {
            return res.status(403).json(response(false, '超级管理员账号无法修改'));
        }

        const updateFields = [];
        const updateValues = [];

        if (nickname !== undefined) {
            updateFields.push('nickname = ?');
            updateValues.push(nickname);
        }
        if (avatar !== undefined) {
            updateFields.push('avatar = ?');
            updateValues.push(avatar);
        }
        if (role !== undefined) {
            if (![0, 1, 2].includes(Number(role))) {
                return res.status(400).json(response(false, '无效的角色'));
            }
            updateFields.push('role = ?');
            updateValues.push(Number(role));
        }
        if (status !== undefined) {
            if (![0, 1].includes(Number(status))) {
                return res.status(400).json(response(false, '无效的状态'));
            }
            updateFields.push('status = ?');
            updateValues.push(Number(status));
        }
        if (max_level !== undefined) {
            const newMax = Number(max_level);
            // users 表：0 表示未通关，>0 表示关卡数
            updateFields.push('max_level = ?');
            updateValues.push(newMax);
        }
        if (password) {
            if (password.length < 6) {
                return res.status(400).json(response(false, '密码长度至少6个字符'));
            }
            const hashedPassword = await bcrypt.hash(password, 10);
            updateFields.push('password = ?');
            updateValues.push(hashedPassword);
        }

        if (updateFields.length === 0) {
            return res.status(400).json(response(false, '没有要更新的字段'));
        }

        updateFields.push('update_time = ?');
        updateValues.push(Date.now());
        updateValues.push(userId);

        await pool.execute(
            `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        if (max_level !== undefined) {
            const newMax = Number(max_level);
            // user_level_progress 表：-1 表示未通关，>0 表示关卡数
            const completedLevel = newMax > 0 ? newMax : -1;
            await pool.execute(
                'UPDATE user_level_progress SET max_completed_level = ?, max_level_score = 0, total_score = 0, total_stars = 0, endless_score = 0, updated_at = ? WHERE user_id = ?',
                [completedLevel, Date.now(), userId]
            );
            if (completedLevel <= 0) {
                // 重置为未通关：清空所有关卡记录
                await pool.execute(
                    'DELETE FROM user_game_records WHERE user_id = ?',
                    [userId]
                );
            } else {
                // 1. 删除超出新最高关卡的记录
                await pool.execute(
                    'DELETE FROM user_game_records WHERE user_id = ? AND level > ?',
                    [userId, completedLevel]
                );
                // 2. 把当前最高关卡的得分/星星清零（不再有任何得分依据）
                await pool.execute(
                    'UPDATE user_game_records SET score = 0, stars = 0 WHERE user_id = ? AND level = ?',
                    [userId, completedLevel]
                );
            }
        }

        return res.json(response(true, '更新成功'));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 健康检查接口
app.get('/api/health', async (req, res) => {
    const dbConnected = await testConnection();
    if (dbConnected) {
        res.json(response(true, '服务正常运行', { database: 'connected' }));
    } else {
        res.status(503).json(response(false, '数据库连接异常', { database: 'disconnected' }));
    }
});

// 获取所有用户列表（超级管理员）
app.get('/api/admin/users', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const keyword = req.query.keyword || '';
        const offset = (page - 1) * pageSize;
        
        let query = `SELECT id, username, nickname, avatar, max_level, role, status, last_login_time, create_time FROM users WHERE role != 2`;
        const params = [];
        
        if (keyword) {
            query += ` AND (username LIKE ? OR nickname LIKE ?)`;
            params.push(`%${keyword}%`, `%${keyword}%`);
        }
        
        query += ` ORDER BY id DESC LIMIT ?, ?`;
        params.push(offset, pageSize);
        
        const [users] = await pool.query(query, params);
        
        const countQuery = keyword 
            ? `SELECT COUNT(*) as total FROM users WHERE role != 2 AND (username LIKE ? OR nickname LIKE ?)`
            : `SELECT COUNT(*) as total FROM users WHERE role != 2`;
        const countParams = keyword ? [`%${keyword}%`, `%${keyword}%`] : [];
        const [countResult] = await pool.query(countQuery, countParams);
        
        return res.json(response(true, '获取成功', {
            users: users,
            total: countResult[0].total,
            page: parseInt(page),
            pageSize: parseInt(pageSize)
        }));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 更新用户状态（禁用/启用）
app.put('/api/admin/user/:id/status', async (req, res) => {
    try {
        const userId = req.params.id;
        const { status } = req.body;
        
        if (status !== 0 && status !== 1) {
            return res.status(400).json(response(false, '无效的状态值'));
        }
        
        const [user] = await pool.execute('SELECT id, role FROM users WHERE id = ?', [userId]);
        if (user.length === 0) {
            return res.status(404).json(response(false, '用户不存在'));
        }
        
        if (user[0].role === 2) {
            return res.status(403).json(response(false, '超级管理员账号无法修改'));
        }
        
        await pool.execute(
            'UPDATE users SET status = ?, update_time = ? WHERE id = ?',
            [status, Date.now(), userId]
        );
        
        return res.json(response(true, status === 1 ? '用户已启用' : '用户已禁用'));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 删除用户
app.delete('/api/admin/user/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        
        const [user] = await pool.execute('SELECT id, role FROM users WHERE id = ?', [userId]);
        if (user.length === 0) {
            return res.status(404).json(response(false, '用户不存在'));
        }
        
        if (user[0].role === 2) {
            return res.status(403).json(response(false, '超级管理员账号无法删除'));
        }
        
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            await connection.execute('DELETE FROM user_game_records WHERE user_id = ?', [userId]);
            await connection.execute('DELETE FROM user_level_progress WHERE user_id = ?', [userId]);
            await connection.execute('DELETE FROM users WHERE id = ?', [userId]);
            
            await connection.commit();
            connection.release();
            
            return res.json(response(true, '用户已删除'));
        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 修改排行榜数据（超级管理员专属）
app.put('/api/admin/rankings/:id', async (req, res) => {
    try {
        const userId = Number(req.params.id);
        const { tab, maxLevel, maxLevelScore, endlessScore } = req.body;

        const [users] = await pool.execute('SELECT id, role FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json(response(false, '用户不存在'));
        }
        if (users[0].role === 2) {
            return res.status(403).json(response(false, '超级管理员账号无法修改'));
        }

        const now = Date.now();
        const [existing] = await pool.execute(
            'SELECT * FROM user_level_progress WHERE user_id = ?',
            [userId]
        );

        if (tab === 'endless') {
            const score = Math.max(0, Number(endlessScore) || 0);
            if (existing.length === 0) {
                await pool.execute(
                    'INSERT INTO user_level_progress (user_id, max_completed_level, endless_score, updated_at) VALUES (?, ?, ?, ?)',
                    [userId, -1, score, now]
                );
            } else {
                await pool.execute(
                    'UPDATE user_level_progress SET endless_score = ?, updated_at = ? WHERE user_id = ?',
                    [score, now, userId]
                );
            }
            return res.json(response(true, '排行榜已更新'));
        }

        // 默认处理闯关榜
        const completedLevel = Math.max(-1, Number(maxLevel) || -1);
        const levelScore = Math.max(0, Number(maxLevelScore) || 0);

        if (existing.length === 0) {
            await pool.execute(
                'INSERT INTO user_level_progress (user_id, max_unlocked_level, max_completed_level, max_level_score, total_score, endless_score, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [userId, completedLevel > 0 ? completedLevel + 1 : 1, completedLevel, levelScore, levelScore, 0, now]
            );
        } else {
            await pool.execute(
                'UPDATE user_level_progress SET max_completed_level = ?, max_level_score = ?, total_score = ?, updated_at = ? WHERE user_id = ?',
                [completedLevel, levelScore, levelScore, now, userId]
            );
        }

        // 同步 users.max_level（0 表示未通关）
        await pool.execute(
            'UPDATE users SET max_level = ?, update_time = ? WHERE id = ?',
            [completedLevel > 0 ? completedLevel : 0, now, userId]
        );

        return res.json(response(true, '排行榜已更新'));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 删除上榜记录（超级管理员专属）
app.delete('/api/admin/rankings/:id', async (req, res) => {
    try {
        const userId = Number(req.params.id);

        const [users] = await pool.execute('SELECT id, role FROM users WHERE id = ?', [userId]);
        if (users.length === 0) {
            return res.status(404).json(response(false, '用户不存在'));
        }
        if (users[0].role === 2) {
            return res.status(403).json(response(false, '超级管理员账号无法删除'));
        }

        const now = Date.now();
        // 清空闯关记录与进度（max_completed_level 置 -1 使其从排行榜移除）
        await pool.execute('DELETE FROM user_game_records WHERE user_id = ?', [userId]);
        await pool.execute('DELETE FROM user_level_progress WHERE user_id = ?', [userId]);
        await pool.execute(
            'UPDATE users SET max_level = 0, update_time = ? WHERE id = ?',
            [now, userId]
        );

        return res.json(response(true, '已从排行榜移除'));
    } catch (error) {
        console.error(error);
        return res.status(500).json(response(false, '服务器内部错误: ' + error.message));
    }
});

// 开始启动服务器
async function startServer() {
    const dbConnected = await testConnection();
    if (!dbConnected) {
        console.error('无法连接到数据库，服务器启动失败',error);
        process.exit(1);
    }

    app.listen(PORT, () => {
        console.log(`服务器运行在 http://localhost:${PORT}`);
    });
}

startServer();
