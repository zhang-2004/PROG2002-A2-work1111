// 引入 MySQL 模块（需先通过 npm 安装 mysql 包）
const mysql = require('mysql');

// 1. 配置数据库连接参数（根据你的 MySQL 实际环境修改）
const dbConfig = {
  host: 'localhost',        // 数据库主机（本地环境默认 localhost）
  user: 'root',             // MySQL 用户名（默认 root，根据实际设置修改）
  password: '123456',// MySQL 密码（替换为你自己的 root 密码）
  database: 'charityevents_db', // 作业要求的数据库名称（必须一致）
  port: 3306,               // MySQL 默认端口（通常为 3306，无需修改）
  multipleStatements: true  // 允许执行多语句 SQL（方便初始化表和数据）
};

// 2. 创建数据库连接池（优化连接性能，避免频繁创建/关闭连接）
const pool = mysql.createPool(dbConfig);

// 3. 测试数据库连接并处理连接状态
pool.getConnection((err, connection) => {
  if (err) {
    // 连接失败的错误处理（常见错误：密码错误、服务未启动、数据库不存在）
    console.error('❌ Database connection failed:', err.message);
    switch (err.code) {
      case 'ER_ACCESS_DENIED_ERROR':
        console.error('🔑 错误原因：用户名或密码不正确，请检查 dbConfig 中的 user 和 password');
        break;
      case 'ER_BAD_DB_ERROR':
        console.error('📁 错误原因：数据库 charityevents_db 不存在，请先创建该数据库');
        break;
      case 'ETIMEDOUT':
        console.error('⏱️ 错误原因：MySQL 服务未启动，请先启动服务（参考作业中服务启动步骤）');
        break;
      default:
        console.error('📋 完整错误信息：', err);
    }
    return; // 连接失败时终止后续操作
  }

  // 连接成功的提示
  console.log('✅ Database connected successfully! (Connection ID: ' + connection.threadId + ')');

  // 4. （可选）初始化数据库表结构和示例数据（作业要求：8个以上事件、多个分类）
  // 注意：仅首次运行时执行，后续需注释掉，避免重复创建表
  const initSql = `
    -- 1. 创建事件分类表（存储活动类型：fun run、gala、auction 等）
    CREATE TABLE IF NOT EXISTS event_categories (
      category_id INT PRIMARY KEY AUTO_INCREMENT,
      category_name VARCHAR(50) NOT NULL UNIQUE, -- 分类名称（如 "Fun Run", "Gala Dinner"）
      category_desc TEXT -- 分类描述（可选）
    );

    -- 2. 创建慈善机构表（存储举办方信息）
    CREATE TABLE IF NOT EXISTS charities (
      charity_id INT PRIMARY KEY AUTO_INCREMENT,
      charity_name VARCHAR(100) NOT NULL, -- 机构名称
      charity_mission TEXT, -- 机构使命（作业要求的静态内容关联）
      charity_contact VARCHAR(100) -- 联系方式（如邮箱/电话）
    );

    -- 3. 创建事件表（核心表，存储所有慈善活动信息）
    CREATE TABLE IF NOT EXISTS events (
      event_id INT PRIMARY KEY AUTO_INCREMENT,
      event_name VARCHAR(100) NOT NULL, -- 事件名称
      event_desc TEXT, -- 事件详细描述
      event_date DATETIME NOT NULL, -- 事件日期（用于区分 past/upcoming）
      event_location VARCHAR(100) NOT NULL, -- 事件地点（搜索功能的筛选条件）
      event_ticket_price DECIMAL(10,2) NOT NULL DEFAULT 0.00, -- 门票价格（可免费）
      event_goal DECIMAL(12,2) NOT NULL, -- 筹款目标（用于显示 Goal vs Progress）
      event_progress DECIMAL(12,2) NOT NULL DEFAULT 0.00, -- 当前进度
      event_status ENUM('active', 'suspended', 'past') NOT NULL, -- 状态（作业要求：suspended 不显示）
      category_id INT, -- 关联分类表（外键）
      charity_id INT, -- 关联机构表（外键）
      FOREIGN KEY (category_id) REFERENCES event_categories(category_id),
      FOREIGN KEY (charity_id) REFERENCES charities(charity_id)
    );

    -- 4. 插入示例分类数据（3个分类，满足作业“多个分类”要求）
    INSERT IGNORE INTO event_categories (category_name, category_desc) VALUES
    ('Fun Run', 'Outdoor running event for charity fundraising'),
    ('Gala Dinner', 'Formal dinner with auctions and performances'),
    ('Silent Auction', 'Quiet auction where bids are written on sheets');

    -- 5. 插入示例机构数据（2个机构，关联事件的举办方）
    INSERT IGNORE INTO charities (charity_name, charity_mission, charity_contact) VALUES
    ('Community Care', 'Supporting low-income families with food and education', 'contact@communitycare.org'),
    ('Green Earth Fund', 'Protecting the environment through reforestation and clean energy', 'info@greenearth.org');

    -- 6. 插入示例事件数据（10个事件，满足作业“至少8个”要求，包含不同状态和分类）
    INSERT IGNORE INTO events (event_name, event_desc, event_date, event_location, event_ticket_price, event_goal, event_progress, event_status, category_id, charity_id) VALUES
    --  upcoming 事件（当前日期之后）
    ('City Fun Run 2025', '5km run to raise funds for children''s hospitals', '2025-11-15 08:00:00', 'Central Park', 25.00, 50000.00, 12500.00, 'active', 1, 1),
    ('Winter Gala 2025', 'Formal dinner with live music and charity auction', '2025-12-02 18:30:00', 'Grand Hotel Ballroom', 150.00, 100000.00, 35000.00, 'active', 2, 2),
    ('Beach Clean-up Run', 'Combine fitness and environmental protection', '2025-10-20 07:30:00', 'Ocean Beach', 15.00, 20000.00, 8000.00, 'active', 1, 2),
    ('Art Gala & Auction', 'Gala featuring local artists'' work for charity', '2025-11-28 19:00:00', 'City Art Gallery', 120.00, 75000.00, 22500.00, 'active', 2, 1),
    ('Tech Silent Auction', 'Auction of tech gadgets (laptops, phones) for charity', '2025-10-25 10:00:00', 'Tech Convention Center', 0.00, 30000.00, 10500.00, 'active', 3, 2),
    --  past 事件（当前日期之前）
    ('Spring Fun Run 2025', 'Annual spring run for community care', '2025-09-01 08:00:00', 'Riverside Park', 20.00, 40000.00, 42000.00, 'past', 1, 1),
    ('Summer Gala 2025', 'Summer-themed dinner with fireworks', '2025-08-15 19:00:00', 'Lake Resort', 180.00, 90000.00, 95000.00, 'past', 2, 2),
    --  suspended 事件（违反政策，不显示）
    ('Concert for Kids', 'Music concert for children''s charity (suspended due to venue issue)', '2025-10-10 18:00:00', 'City Hall', 30.00, 35000.00, 5000.00, 'suspended', 3, 1),
    ('Book Silent Auction', 'Auction of rare books for literacy programs', '2025-09-20 14:00:00', 'Community Library', 0.00, 15000.00, 12000.00, 'past', 3, 1),
    ('Autumn Fun Run', 'Fall-themed run for senior care', '2025-11-01 09:00:00', 'Mountain Trail', 22.00, 38000.00, 15200.00, 'active', 1, 2);
  `;

  // 执行初始化 SQL（首次运行后注释掉，避免重复插入数据）
  connection.query(initSql, (initErr) => {
    if (initErr) {
      console.error('❌ Failed to initialize database tables/data:', initErr.message);
    } else {
      console.log('✅ Database tables and sample data initialized successfully!');
    }
    // 释放连接（连接池模式下必须释放，避免资源泄漏）
    connection.release();
  });
});

// 4. 封装通用数据库查询函数（供 API 调用，符合作业 Part 2 的 API 开发需求）
/**
 * 通用 SQL 查询函数
 * @param {string} sql - SQL 语句
 * @param {Array} params - SQL 参数（防止 SQL 注入）
 * @returns {Promise} - 返回查询结果的 Promise 对象
 */
const query = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    pool.query(sql, params, (err, results) => {
      if (err) {
        console.error('❌ SQL query error:', err.message);
        reject(err);
        return;
      }
      resolve(results);
    });
  });
};

// 5. 导出连接池和查询函数（供其他 API 文件调用，如 Express 路由）
module.exports = {
  pool,
  query
};