// 引入作业要求的技术栈模块（Node.js + Express + 数据库连接）
const express = require('express');
const db = require('./event_db'); // 依赖作业要求的数据库连接文件 event_db.js
const app = express();
const PORT = 3000; // 服务端口（可修改，建议保持默认便于测试）

// 中间件：解析 JSON 请求体（支撑 API 接收前端参数）
app.use(express.json());
// 中间件：处理跨域（避免前端调用 API 时出现跨域错误）
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); // 允许所有前端域名访问（开发环境用）
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS'); // 仅允许 GET（作业无需 POST/PUT/DELETE）
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// -------------------------- 核心 API 接口（完全匹配作业 Part 2 要求） --------------------------
/**
 * API 1：获取首页数据（文档 1-52 要求）
 * 功能：返回所有 active/upcoming 事件（含分类信息），支撑首页动态列表展示
 * 接口地址：GET http://localhost:3000/api/home/events
 */
app.get('/api/home/events', async (req, res) => {
  try {
    // SQL：关联事件表和分类表，筛选“正常展示”且“未过期”的事件（文档 1-16、1-20）
    const sql = `
      SELECT e.*, c.category_name 
      FROM events e
      LEFT JOIN event_categories c ON e.category_id = c.category_id
      WHERE e.event_status = 'active' 
        AND e.event_date > NOW()  -- 筛选当前日期之后的 upcoming 事件
      ORDER BY e.event_date ASC  -- 按事件日期升序排列（最近的事件在前）
    `;
    // 调用 event_db.js 封装的查询函数（符合作业数据库连接要求）
    const results = await db.query(sql);
    // 返回成功响应（含事件数据）
    res.status(200).json({
      success: true,
      data: results,
      message: '首页 upcoming 事件数据获取成功'
    });
  } catch (err) {
    // 错误处理（返回具体错误信息，便于调试）
    res.status(500).json({
      success: false,
      message: '首页事件数据获取失败',
      error: err.message
    });
  }
});

/**
 * API 2：获取事件分类列表（文档 1-53 要求）
 * 功能：返回所有分类，支撑搜索页“分类筛选”下拉选项
 * 接口地址：GET http://localhost:3000/api/categories
 */
app.get('/api/categories', async (req, res) => {
  try {
    const sql = 'SELECT * FROM event_categories ORDER BY category_name ASC';
    const results = await db.query(sql);
    res.status(200).json({
      success: true,
      data: results,
      message: '事件分类列表获取成功'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: '分类列表获取失败',
      error: err.message
    });
  }
});

/**
 * API 3：搜索事件（文档 1-53 要求）
 * 功能：按日期、地点、分类筛选事件（支持单个/多个条件组合），支撑搜索页功能
 * 接口地址：GET http://localhost:3000/api/events/search?date=2025-11-01&location=Central Park&categoryId=1
 */
app.get('/api/events/search', async (req, res) => {
  try {
    // 1. 获取前端传递的筛选参数（日期、地点、分类ID）
    const { date, location, categoryId } = req.query;
    // 2. 构建动态 SQL（支持多条件组合，避免硬编码）
    let sql = `
      SELECT e.*, c.category_name 
      FROM events e
      LEFT JOIN event_categories c ON e.category_id = c.category_id
      WHERE e.event_status = 'active'  -- 仅搜索正常展示的事件
    `;
    const params = []; // 存储 SQL 参数（防止 SQL 注入）

    // 3. 动态添加筛选条件
    if (date) {
      sql += ' AND DATE(e.event_date) = ?'; // 按日期筛选（忽略时间，仅匹配年月日）
      params.push(date);
    }
    if (location) {
      sql += ' AND e.event_location LIKE ?'; // 按地点模糊匹配（支持部分关键词）
      params.push(`%${location}%`);
    }
    if (categoryId) {
      sql += ' AND e.category_id = ?'; // 按分类ID精确筛选
      params.push(categoryId);
    }

    // 4. 执行查询并返回结果
    const results = await db.query(sql, params);
    res.status(200).json({
      success: true,
      data: results,
      count: results.length, // 返回匹配事件数量
      message: `搜索到 ${results.length} 条符合条件的事件`
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: '事件搜索失败',
      error: err.message
    });
  }
});

/**
 * API 4：获取事件详情（文档 1-54 要求）
 * 功能：根据事件ID返回单个事件的全量信息，支撑详情页展示
 * 接口地址：GET http://localhost:3000/api/events/:id（id 为事件ID，如 1、2）
 */
app.get('/api/events/:id', async (req, res) => {
  try {
    // 1. 获取 URL 中的事件ID（文档 1-87 要求通过 URL 传递事件ID）
    const eventId = req.params.id;
    // 2. SQL：关联3张表，获取事件+分类+机构全量信息（文档 1-88 要求“comprehensive details”）
    const sql = `
      SELECT e.*, c.category_name, ch.charity_name, ch.charity_mission, ch.charity_contact
      FROM events e
      LEFT JOIN event_categories c ON e.category_id = c.category_id
      LEFT JOIN charities ch ON e.charity_id = ch.charity_id
      WHERE e.event_id = ?
    `;
    // 3. 执行查询（参数为事件ID，确保精确匹配）
    const results = await db.query(sql, [eventId]);

    // 4. 处理“事件不存在”的情况
    if (results.length === 0) {
      return res.status(404).json({
        success: false,
        message: `未找到 ID 为 ${eventId} 的事件`
      });
    }

    // 5. 返回单个事件详情（取数组第一个元素）
    res.status(200).json({
      success: true,
      data: results[0],
      message: '事件详情获取成功'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: '事件详情获取失败',
      error: err.message
    });
  }
});

// -------------------------- 服务启动与测试 --------------------------
// 启动 Express 服务
app.listen(PORT, () => {
  console.log(`✅ 作业 API 服务已启动！`);
  console.log(`📌 服务地址：http://localhost:${PORT}`);
  console.log(`🔍 测试接口示例：`);
  console.log(`   - 首页事件：GET http://localhost:${PORT}/api/home/events`);
  console.log(`   - 搜索事件：GET http://localhost:${PORT}/api/events/search?location=Central Park`);
  console.log(`   - 事件详情：GET http://localhost:${PORT}/api/events/1`);
});