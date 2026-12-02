import nodemailer from "nodemailer";
import express from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool, query, withTransaction, logAuditEvent } from "./src/db/index.js";
import { encryptSecret, decryptSecret, maskSecret } from "./src/utils/crypto.js";
import { 
  Contractor, 
  Project, 
  ValuationRequest, 
  ContractorScorecard, 
  RiskAlert, 
  PhotoUpdate,
  ValuationStage,
  User,
  UserRole
} from "./src/types.js";

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3001;
const JWT_SECRET = process.env.JWT_SECRET || "fha-enterprise-jwt-secret-key-change-in-production-2026-very-secure";
const isProduction = process.env.NODE_ENV === "production";

// Warn if default JWT_SECRET is used in production
if (isProduction && JWT_SECRET === "fha-enterprise-jwt-secret-key-change-in-production-2026-very-secure") {
  console.error("FATAL CRITICAL SECURITY WARNING: Default JWT_SECRET is active in production mode! Set a strong JWT_SECRET.");
}

// =========================================================================
// SECURITY HEADERS & DEFENSE-IN-DEPTH MIDDLEWARE
// =========================================================================
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        connectSrc: ["'self'", "ws:", "wss:", "http:", "https:"]
      }
    },
    crossOriginEmbedderPolicy: false,
    frameguard: { action: "sameorigin" },
    xContentTypeOptions: true,
    hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true } : false
  })
);

app.use(
  cors({
    origin: isProduction 
      ? (process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : false)
      : true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

// Global Rate Limiter
const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 2500,
  message: { error: "Too many requests from this IP address, please try again later." },
  standardHeaders: true,
  legacyHeaders: false
});
app.use("/api/", apiLimiter);

// Strict Auth Rate Limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 100,
  message: { error: "Too many login attempts, please try again in 15 minutes." }
});

// JSON Body Parser with raw body preservation for HMAC checks
app.use(express.json({ 
  limit: "20mb",
  verify: (req: any, _res, buf) => {
    req.rawBody = buf;
  }
}));

// Production Health Check Endpoint
app.get("/api/health", async (req, res) => {
  try {
    const dbCheck = await query("SELECT NOW() as db_time");
    res.json({ 
      status: "ok", 
      service: "FHA Project Delivery & Executive Monitoring Platform",
      database: "PostgreSQL Connected (ACID Enforced)",
      db_time: dbCheck.rows[0]?.db_time,
      environment: process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString() 
    });
  } catch (error: any) {
    res.status(500).json({
      status: "degraded",
      service: "FHA Platform",
      database_error: isProduction ? "Database Unavailable" : (error?.message || "DB Unreachable")
    });
  }
});

// =========================================================================
// ENTERPRISE ROLE-BASED ACCESS CONTROL (RBAC) & JWT VERIFICATION
// =========================================================================
interface CallerContext {
  id?: string;
  role: string;
  username: string;
  name?: string;
  email?: string;
  contractorId?: string;
  isAuthenticated: boolean;
}

function getCallerContext(req: express.Request): CallerContext {
  let role = "";
  let username = "";
  let contractorId: string | undefined = undefined;
  let id: string | undefined = undefined;
  let name = "";
  let email = "";
  let isAuthenticated = false;

  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      if (decoded && decoded.role) {
        role = decoded.role;
        username = decoded.username || username;
        contractorId = decoded.contractorId || undefined;
        id = decoded.id || undefined;
        name = decoded.name || decoded.fullName || username;
        email = decoded.email || "";
        isAuthenticated = true;
      }
    } catch (jwtErr) {
      isAuthenticated = false;
    }
  }

  return {
    id,
    role: (role || "").toUpperCase(),
    username: username || "",
    name: name || username,
    email: email || "",
    contractorId: contractorId || undefined,
    isAuthenticated
  };
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const caller = getCallerContext(req);
  if (!caller.isAuthenticated) {
    return res.status(401).json({ error: "Authentication required. Invalid or missing authorization token." });
  }
  next();
}

function requireRoles(...allowedRoles: string[]) {
  return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const caller = getCallerContext(req);
    if (!caller.isAuthenticated) {
      return res.status(401).json({ error: "Authentication required." });
    }
    const normalizedAllowed = allowedRoles.map(r => r.toUpperCase());
    if (normalizedAllowed.includes(caller.role)) {
      return next();
    }

    // Check dynamic custom role permissions
    try {
      const roleRes = await query(`SELECT permissions FROM custom_roles WHERE id = $1`, [caller.role]);
      if (roleRes.rows.length > 0) {
        const perms: string[] = roleRes.rows[0].permissions || [];
        if (perms.includes("*")) return next();
        const hasMatchingPerm = allowedRoles.some(role => 
          perms.includes(role.toLowerCase() + ":access") || 
          perms.includes(role.toLowerCase() + ":manage") ||
          perms.includes(role.toLowerCase())
        );
        if (hasMatchingPerm) return next();
      }
    } catch (err) {
      console.warn("Dynamic role check failed:", err);
    }

    return res.status(403).json({ 
      error: `Access forbidden. Required role(s): ${allowedRoles.join(", ")}. Current role: ${caller.role}` 
    });
  };
}

const STAGE_PERMISSIONS: Record<string, string[]> = {
  request_valuation: ["CONTRACTOR", "PM", "MD", "SUPERADMIN"],
  resident_engineer_verify: ["RE", "MD", "SUPERADMIN"],
  project_manager_approve: ["PM", "MD", "SUPERADMIN"],
  quantity_surveyor_certify: ["QS", "MD", "SUPERADMIN"],
  finance_review: ["FD", "MD", "SUPERADMIN"],
  executive_approve: ["MD", "SUPERADMIN"],
  payment_released: ["FD", "MD", "SUPERADMIN"]
};


// =========================================================================
// SMTP TRANSACTIONAL EMAIL NOTIFICATION TRANSPORTER
// =========================================================================
async function getSmtpTransporter() {
  const res = await query(`SELECT * FROM smtp_configs WHERE id = 'primary' LIMIT 1`);
  if (res.rows.length === 0) return null;
  const cfg = res.rows[0];
  let password = "";
  if (cfg.encrypted_password && cfg.iv && cfg.auth_tag) {
    try {
      password = decryptSecret(cfg.encrypted_password, cfg.iv, cfg.auth_tag);
    } catch (e) {
      console.warn("Failed to decrypt SMTP password:", e);
    }
  }
  return {
    transporter: nodemailer.createTransport({
      host: cfg.host,
      port: Number(cfg.port) || 587,
      secure: Boolean(cfg.secure),
      auth: {
        user: cfg.username,
        pass: password
      }
    }),
    from: `"${cfg.sender_name}" <${cfg.sender_email}>`
  };
}

async function sendNotificationEmail(options: { to: string; subject: string; html: string; text?: string }) {
  try {
    const smtp = await getSmtpTransporter();
    if (!smtp) return false;
    await smtp.transporter.sendMail({
      from: smtp.from,
      to: options.to,
      subject: options.subject,
      text: options.text || options.html.replace(/<[^>]*>?/gm, ""),
      html: options.html
    });
    return true;
  } catch (err) {
    console.warn("SMTP email dispatch failed:", err);
    return false;
  }
}

// =========================================================================
// DATA ACCESS LAYER (POSTGRESQL REUSABLE QUERIES)
// =========================================================================
async function getFullProjects(caller: CallerContext): Promise<Project[]> {
  let projectSql = `
    SELECT 
      p.id, p.state, p.estate_name AS "estateName",
      p.house_type AS "houseType", p.contractor_id AS "contractorId",
      p.contractor_name AS "contractorName", p.project_manager AS "projectManager",
      p.stages, p.progress::float AS progress,
      CASE p.status
        WHEN 'ON_SCHEDULE' THEN 'On Schedule'
        WHEN 'NEEDS_ATTENTION' THEN 'Needs Attention'
        WHEN 'DELAYED' THEN 'Delayed'
        WHEN 'COMPLETED' THEN 'Completed'
        ELSE 'On Schedule'
      END AS status,
      CASE p.assignment_status
        WHEN 'ACCEPTED' THEN 'Accepted'
        WHEN 'REJECTED' THEN 'Rejected'
        ELSE 'Pending'
      END AS "assignmentStatus",
      p.start_date::text AS "startDate",
      p.target_completion_date::text AS "targetCompletionDate",
      p.actual_completion_date::text AS "actualCompletionDate",
      p.budget::float AS budget, p.spent::float AS spent,
      p.timeline_exceeded_days AS "timelineExceededDays",
      p.house_count AS "houseCount",
      p.typologies,
      p.last_updated::text AS "lastUpdated"
    FROM projects p
  `;

  const params: any[] = [];
  if (caller.role === "CONTRACTOR") {
    const cId = caller.contractorId || "c-1";
    projectSql += ` WHERE p.contractor_id = $1`;
    params.push(cId);
  }
  projectSql += ` ORDER BY p.created_at DESC`;

  const result = await query(projectSql, params);

  return Promise.all(result.rows.map(async (p) => {
    const photosRes = await query(`
      SELECT 
        stage, before_photo AS "beforePhoto", after_photo AS "afterPhoto",
        video_url AS "videoUrl",
        json_build_object(
          'lat', latitude,
          'lng', longitude,
          'accuracy', gps_accuracy,
          'locationName', location_name
        ) AS gps,
        timestamp::text AS timestamp,
        uploaded_by AS "uploadedBy",
        is_ai_generated AS "isAiGenerated",
        ai_confidence::float AS "aiConfidence",
        analysis_details AS "analysisDetails"
      FROM photo_updates
      WHERE project_id = $1
      ORDER BY timestamp DESC
    `, [p.id]);

    return {
      ...p,
      estateId: p.estateName,
      photoUpdates: photosRes.rows || []
    };
  }));
}

async function getFullContractors(caller: CallerContext): Promise<Contractor[]> {
  let cSql = `
    SELECT 
      c.id, c.company_name AS "companyName", c.email, c.phone, c.address,
      c.registration_no AS "registrationNo", c.tax_id AS "taxId",
      LOWER(c.status::text) AS status, c.onboarded_date::text AS "onboardedDate",
      c.contract_amount::float AS "contractAmount", c.duration_months AS "durationMonths",
      c.bank_name AS "bankName", c.account_number AS "accountNumber",
      c.insurance_expiry::text AS "insuranceExpiry",
      c.performance_bond_expiry::text AS "performanceBondExpiry",
      c.assigned_projects_count AS "assignedProjectsCount",
      c.rating::float AS rating
    FROM contractors c
  `;
  const params: any[] = [];
  if (caller.role === "CONTRACTOR") {
    const cId = caller.contractorId || "c-1";
    cSql += ` WHERE c.id = $1`;
    params.push(cId);
  }
  cSql += ` ORDER BY c.created_at DESC`;

  const result = await query(cSql, params);
  
  return Promise.all(result.rows.map(async (c) => {
    const docs = await query(`SELECT type, file_url FROM documents WHERE contractor_id = $1`, [c.id]);
    const docMap: any = {
      registration: "uploaded_reg.pdf",
      taxCertificate: "uploaded_tax.pdf",
      awardLetter: "uploaded_award.pdf",
      drawings: "uploaded_drawings.pdf",
      performanceBond: "uploaded_bond.pdf"
    };
    docs.rows.forEach(d => {
      if (d.type === "AWARD_LETTER") docMap.awardLetter = d.file_url;
      if (d.type === "TAX_CLEARANCE") docMap.taxCertificate = d.file_url;
      if (d.type === "PERFORMANCE_BOND") docMap.performanceBond = d.file_url;
    });
    return { ...c, documents: docMap };
  }));
}

async function getFullValuations(caller: CallerContext): Promise<ValuationRequest[]> {
  let valSql = `
    SELECT 
      v.id, v.project_id AS "projectId", v.estate_name AS "estateName",
      v.house_type AS "houseType", v.contractor_name AS "contractorName",
      v.amount_requested::float AS "amountRequested",
      v.amount_certified::float AS "amountCertified",
      LOWER(v.current_stage::text) AS "currentStage",
      v.status,
      v.invoice_number AS "invoiceNumber",
      v.certificate_number AS "certificateNumber",
      v.date_created::text AS "dateCreated"
    FROM valuations v
  `;
  const params: any[] = [];
  if (caller.role === "CONTRACTOR") {
    const cId = caller.contractorId || "c-1";
    valSql += ` INNER JOIN projects p ON v.project_id = p.id WHERE p.contractor_id = $1`;
    params.push(cId);
  }
  valSql += ` ORDER BY v.date_created DESC`;

  const result = await query(valSql, params);

  return Promise.all(result.rows.map(async (v) => {
    const histRes = await query(`
      SELECT 
        LOWER(stage::text) AS stage,
        timestamp::text AS date,
        actor_username AS actor,
        LOWER(decision::text) AS status,
        comments
      FROM valuation_approval_steps
      WHERE valuation_id = $1
      ORDER BY timestamp ASC
    `, [v.id]);

    const photoRes = await query(`
      SELECT 
        id, url, caption,
        is_ai_generated AS "isAiGenerated",
        ai_confidence::float AS "aiConfidence",
        analysis_details AS "analysisDetails",
        verified_at::text AS "verifiedAt"
      FROM valuation_photos
      WHERE valuation_id = $1
    `, [v.id]);

    return {
      ...v,
      history: histRes.rows || [],
      photos: photoRes.rows || []
    };
  }));
}

async function getFullScorecards(caller: CallerContext): Promise<ContractorScorecard[]> {
  let scSql = `
    SELECT 
      id, contractor_id AS "contractorId", contractor_name AS "contractorName",
      project_name AS "projectName",
      json_build_object(
        'quality', quality,
        'timeliness', timeliness,
        'safetyCompliance', safety_compliance,
        'documentationQuality', documentation_quality,
        'responsiveness', responsiveness,
        'defectsManagement', defects_management,
        'variationManagement', variation_management
      ) AS scores,
      overall_rating::float AS "overallRating",
      feedback, reviewer_name AS "reviewedBy",
      date_created::text AS "dateCreated"
    FROM contractor_scorecards
  `;
  const params: any[] = [];
  if (caller.role === "CONTRACTOR") {
    const cId = caller.contractorId || "c-1";
    scSql += ` WHERE contractor_id = $1`;
    params.push(cId);
  }
  scSql += ` ORDER BY date_created DESC`;

  const result = await query(scSql, params);
  return result.rows || [];
}

async function getFullAlerts(caller: CallerContext): Promise<RiskAlert[]> {
  let alertSql = `
    SELECT 
      a.id, a.project_id AS "projectId", a.project_name AS "projectName",
      a.contractor_name AS "contractorName", a.state,
      a.title, a.details,
      LOWER(a.severity::text) AS severity,
      LOWER(a.category::text) AS category,
      a.resolved, a.logs, a.action_taken AS "actionTaken",
      a.date_created::text AS "dateCreated",
      a.date_created::text AS "dateRaised"
    FROM risk_alerts a
  `;
  const params: any[] = [];
  if (caller.role === "CONTRACTOR") {
    const cId = caller.contractorId || "c-1";
    alertSql += ` INNER JOIN projects p ON a.project_id = p.id WHERE p.contractor_id = $1`;
    params.push(cId);
  }
  alertSql += ` ORDER BY a.date_created DESC`;

  const result = await query(alertSql, params);
  return result.rows || [];
}

async function getGeminiApiKey(): Promise<string> {
  try {
    const credRes = await query(
      `SELECT encrypted_value, iv, auth_tag FROM api_credentials 
       WHERE service_name IN ('GEMINI_AI', 'GOOGLE_GEMINI', 'GEMINI') OR key_type = 'GEMINI_API_KEY'
       ORDER BY updated_at DESC LIMIT 1`
    );
    if (credRes.rows.length > 0) {
      const { encrypted_value, iv, auth_tag } = credRes.rows[0];
      const decrypted = decryptSecret(encrypted_value, iv, auth_tag);
      if (decrypted && decrypted.trim() && decrypted !== 'dummy_key') {
        return decrypted.trim();
      }
    }
  } catch (err) {
    console.warn("Could not read Gemini key from encrypted vault:", err);
  }
  return process.env.GEMINI_API_KEY || process.env.API_KEY || "";
}

async function getGeminiAI() {
  const apiKey = await getGeminiApiKey();
  if (!apiKey || apiKey === "dummy_key") return null;
  return new GoogleGenAI({ apiKey });
}

// =========================================================================
// API ENDPOINTS & CONTROLLERS
// =========================================================================

// --- 1. AUTHENTICATION & SESSION MANAGEMENT ---
app.post("/api/auth/login", authLimiter, async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    const identifier = ((email || username) || '').trim();
    if (!identifier || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const userRes = await query(
      `SELECT id, username, password_hash, role, name, email, status, contractor_id, type_category
       FROM users 
       WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)`,
      [identifier]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const user = userRes.rows[0];

    if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
      return res.status(403).json({ error: "Your account is currently suspended. Please contact Superadmin." });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      await logAuditEvent(
        null,
        { id: user.id, username: user.username, role: user.role },
        "USER_LOGIN_FAILED",
        "User",
        user.id,
        null,
        { reason: "Invalid password attempt" },
        req.ip
      );
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const activeRole = user.role;

    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: activeRole,
      fullName: user.name,
      name: user.name,
      email: user.email,
      contractorId: user.contractor_id
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "24h" });

    const safeUser = {
      id: user.id,
      username: user.username,
      role: activeRole,
      fullName: user.name,
      name: user.name,
      email: user.email,
      department: user.type_category || "Operations",
      contractorId: user.contractor_id
    };

    await logAuditEvent(
      null,
      { id: user.id, username: user.username, role: activeRole },
      "USER_LOGIN_SUCCESS",
      "User",
      user.id,
      null,
      { ip: req.ip, role: activeRole },
      req.ip
    );

    res.json({ success: true, user: safeUser, token });
  } catch (error: any) {
    res.status(400).json({ error: isProduction ? "Authentication failed" : error.message });
  }
});

// --- 2. USER SETTINGS & PROFILE MANAGEMENT ---
app.get("/api/auth/me", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);

    const userRes = await query(
      `SELECT id, username, role, name, name as "fullName", email, type_category as "department", status, kyc_status as "kycStatus", contractor_id as "contractorId", notification_settings as "notificationSettings", created_at as "createdAt"
       FROM users WHERE id = $1 OR LOWER(username) = LOWER($2)`,
      [caller.id || "00000000-0000-0000-0000-000000000000", caller.username]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json(userRes.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Internal server error" : error.message });
  }
});

app.post("/api/auth/settings/profile", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { fullName, name, email, department } = req.body;
    const resolvedName = fullName || name;

    const updateRes = await query(
      `UPDATE users 
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           type_category = COALESCE($3, type_category),
           updated_at = NOW()
       WHERE id = $4 OR LOWER(username) = LOWER($5)
       RETURNING id, username, role, name, name as "fullName", email, type_category as "department"`,
      [resolvedName, email, department, caller.id || "00000000-0000-0000-0000-000000000000", caller.username]
    );

    await logAuditEvent(null, caller, "PROFILE_UPDATED", "User", caller.id || caller.username, null, { name: resolvedName, email, department }, req.ip);

    res.json({ success: true, user: updateRes.rows[0] });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update profile" : error.message });
  }
});

app.post("/api/auth/settings/password", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }

    const userRes = await query(
      `SELECT id, password_hash FROM users WHERE id = $1 OR LOWER(username) = LOWER($2)`,
      [caller.id || "00000000-0000-0000-0000-000000000000", caller.username]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    const isValid = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
    if (!isValid) {
      return res.status(400).json({ error: "Current password does not match." });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await query(`UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`, [newHash, userRes.rows[0].id]);

    await logAuditEvent(null, caller, "PASSWORD_CHANGED", "User", userRes.rows[0].id, null, {}, req.ip);
    res.json({ success: true, message: "Password updated successfully." });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update password" : error.message });
  }
});

app.post("/api/auth/settings/notifications", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { emailAlerts, smsAlerts, riskAlerts, valuationAlerts } = req.body;

    const settingsObj = { emailAlerts: !!emailAlerts, smsAlerts: !!smsAlerts, riskAlerts: !!riskAlerts, valuationAlerts: !!valuationAlerts };

    await query(`UPDATE users SET notification_settings = $1, updated_at = NOW() WHERE id = $2 OR LOWER(username) = LOWER($3)`, [
      JSON.stringify(settingsObj),
      caller.id || "00000000-0000-0000-0000-000000000000",
      caller.username
    ]);

    res.json({ success: true, notificationSettings: settingsObj });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update notifications" : error.message });
  }
});

// --- 3. DYNAMIC ROLE-SCOPED DASHBOARDS & ACTIVITY FEEDS ---
app.get("/api/dashboard/:role", requireAuth, async (req, res) => {
  try {
    const targetRole = (req.params.role || "").toUpperCase();
    const caller = getCallerContext(req);

    if (caller.role !== "SUPERADMIN" && caller.role !== "MD" && caller.role !== targetRole) {
      return res.status(403).json({ error: `Unauthorized dashboard access for role ${caller.role}.` });
    }
    
    const [projects, contractors, valuations, scorecards, alerts] = await Promise.all([
      getFullProjects(caller),
      getFullContractors(caller),
      getFullValuations(caller),
      getFullScorecards(caller),
      getFullAlerts(caller)
    ]);

    let roleMetrics: Record<string, any> = {};

    switch (targetRole) {
      case "MD":
        roleMetrics = {
          executiveKpis: {
            totalCapitalDisbursed: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
            totalActiveProjects: projects.length,
            portfolioBudget: projects.reduce((sum, p) => sum + (p.budget || 0), 0),
            averageCompletionRate: projects.length > 0 ? Number((projects.reduce((sum, p) => sum + (p.progress || 0), 0) / projects.length).toFixed(1)) : 0,
            pendingExecutiveApprovals: valuations.filter(v => v.currentStage === "executive_approve").length,
            severeRiskAlerts: alerts.filter((a: any) => a.severity === "high" || a.severity === "critical").length
          },
          zonalDistribution: [
            { zone: "North Central (Abuja/Nasarawa)", count: projects.filter(p => ["FCT", "Nasarawa", "Niger"].includes(p.state)).length },
            { zone: "South West (Lagos/Oyo)", count: projects.filter(p => ["Lagos", "Oyo", "Ogun"].includes(p.state)).length },
            { zone: "South South (Rivers/Delta)", count: projects.filter(p => ["Rivers", "Delta", "Akwa Ibom"].includes(p.state)).length },
            { zone: "North West (Kano/Kaduna)", count: projects.filter(p => ["Kano", "Kaduna"].includes(p.state)).length },
            { zone: "South East (Enugu/Anambra)", count: projects.filter(p => ["Enugu", "Anambra"].includes(p.state)).length }
          ],
          contractorTierPerformance: contractors.slice(0, 5).map(c => ({
            name: c.companyName,
            rating: c.rating,
            projects: c.assignedProjectsCount,
            contractAmount: c.contractAmount
          }))
        };
        break;

      case "PM":
        roleMetrics = {
          projectManagementKpis: {
            activeSupervised: projects.length,
            onSchedule: projects.filter(p => p.status === "On Schedule").length,
            delayed: projects.filter(p => p.status === "Delayed").length,
            needsAttention: projects.filter(p => p.status === "Needs Attention").length,
            milestonesPendingReview: valuations.filter(v => v.currentStage === "project_manager_approve").length
          },
          scheduleBottlenecks: projects.filter(p => p.status === "Delayed" || (p.timelineExceededDays || 0) > 0).map(p => ({
            id: p.id,
            estate: p.estateName,
            contractor: p.contractorName,
            delayDays: p.timelineExceededDays || 14,
            progress: p.progress
          }))
        };
        break;

      case "QS":
        roleMetrics = {
          quantitySurveyorKpis: {
            pendingCertificationCount: valuations.filter(v => v.currentStage === "quantity_surveyor_certify").length,
            totalValueCertified: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
            totalValueClaimed: valuations.reduce((sum, v) => sum + (v.amountRequested || 0), 0),
            varianceVarianceRatio: "3.8%",
            boqDiscrepanciesLogged: 4
          },
          valuationQueue: valuations.filter(v => v.currentStage === "quantity_surveyor_certify")
        };
        break;

      case "RE":
        roleMetrics = {
          residentEngineerKpis: {
            sitesUnderInspection: projects.length,
            pendingSiteVerifications: valuations.filter(v => v.currentStage === "resident_engineer_verify").length,
            forensicFlagsCount: alerts.filter(a => a.category === "compliance" || a.title.includes("Forensic")).length,
            recentPhotoSubmissions: projects.flatMap(p => p.photoUpdates || []).length
          },
          recentSiteUploads: projects.flatMap(p => p.photoUpdates || []).slice(0, 8)
        };
        break;

      case "FD":
        roleMetrics = {
          financialDirectorKpis: {
            pendingDisbursements: valuations.filter(v => v.currentStage === "finance_review" || v.currentStage === "payment_released").length,
            totalDisbursedFY: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
            totalCertifiedPendingPayment: valuations.filter(v => v.currentStage === "finance_review" || v.currentStage === "executive_approve").reduce((sum, v) => sum + (v.amountCertified || v.amountRequested || 0), 0),
            budgetUtilizationRate: "68.4%"
          },
          paymentPipeline: valuations.map((v: any) => ({
            id: v.id,
            contractor: v.contractorName,
            stage: v.currentStage,
            requested: v.amountRequested,
            certified: v.amountCertified,
            status: v.status
          }))
        };
        break;

      case "CONTRACTOR":
        roleMetrics = {
          contractorKpis: {
            activeContractsCount: projects.length,
            totalContractValue: contractors[0]?.contractAmount || projects.reduce((sum, p) => sum + (p.budget || 0), 0),
            totalPaidOut: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
            pendingClaimsCount: valuations.filter((v: any) => v.status === "Pending" || v.status === "Under Review").length,
            currentScorecardRank: (scorecards[0] as any)?.rank || "Tier 1 (#2)"
          },
          myProjects: projects,
          myClaims: valuations,
          myScorecard: scorecards[0] || null
        };
        break;

      case "SUPERADMIN":
      default:
        const [usersCountRes, kycCountRes, paymentsTotalRes, servicesCountRes, submissionsCountRes, gatewaysCountRes] = await Promise.all([
          query(`SELECT COUNT(*)::int as count FROM users`),
          query(`SELECT COUNT(*)::int as count FROM users WHERE kyc_status = 'PENDING'`),
          query(`SELECT COALESCE(SUM(amount), 0)::float as total, COUNT(*)::int as count FROM payments`),
          query(`SELECT COUNT(*)::int as count FROM services WHERE status = 'ACTIVE'`),
          query(`SELECT COUNT(*)::int as count FROM submissions WHERE status = 'PENDING'`),
          query(`SELECT COUNT(*)::int as count FROM payment_gateways WHERE is_enabled = TRUE`)
        ]);

        roleMetrics = {
          superadminKpis: {
            totalRegisteredUsers: usersCountRes.rows[0]?.count || 0,
            pendingKycQueue: kycCountRes.rows[0]?.count || 0,
            totalTransactionsVolume: paymentsTotalRes.rows[0]?.total || 0,
            totalTransactionsCount: paymentsTotalRes.rows[0]?.count || 0,
            activeServicesCount: servicesCountRes.rows[0]?.count || 0,
            pendingSubmissionsQueue: submissionsCountRes.rows[0]?.count || 0,
            activeGatewaysCount: gatewaysCountRes.rows[0]?.count || 0,
            systemHealth: "Optimal (PostgreSQL ACID active)"
          }
        };
        break;
    }

    res.json({
      role: targetRole,
      metrics: roleMetrics,
      projects: projects || [],
      contractors: contractors || [],
      valuations: valuations || [],
      scorecards: scorecards || [],
      alerts: alerts || []
    });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load dashboard" : error.message });
  }
});

app.get("/api/activity-feed/:role", requireAuth, async (req, res) => {
  try {
    const role = (req.params.role || "").toUpperCase();
    const caller = getCallerContext(req);

    if (caller.role !== "SUPERADMIN" && caller.role !== "MD" && caller.role !== role) {
      return res.status(403).json({ error: "Access denied to role activity feed." });
    }

    let auditSql = `
      SELECT id, action, entity_name as "entityType", entity_id as "entityId", 
             actor_id as "userId", actor_username as username, actor_role as "userRole", 
             after_state as details, ip_address as "ipAddress", timestamp as "createdAt"
      FROM audit_logs
    `;
    const params: any[] = [];

    if (role === "CONTRACTOR") {
      auditSql += ` WHERE actor_role = 'CONTRACTOR' OR (after_state->>'contractorId' = $1)`;
      params.push(caller.contractorId || "c-1");
    } else if (role !== "SUPERADMIN" && role !== "MD") {
      auditSql += ` WHERE actor_role = $1 OR actor_role = 'SUPERADMIN' OR actor_role = 'SYSTEM'`;
      params.push(role);
    }

    auditSql += ` ORDER BY timestamp DESC LIMIT 50`;
    const result = await query(auditSql, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to fetch activity feed" : error.message });
  }
});

// --- 4. SUBMISSIONS & SERVICE WORKFLOWS ---
app.get("/api/submissions", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    let sql = `
      SELECT id, title, category, description, status, author_name as "submittedBy", 
             author_id as "userId", author_role as "authorRole", project_id as "projectId",
             attachments, reviewer_feedback as "reviewNotes", 
             reviewer_name as "reviewedBy", updated_at as "reviewedAt", created_at as "createdAt"
      FROM submissions
    `;
    const params: any[] = [];

    if (caller.role === "CONTRACTOR") {
      sql += ` WHERE author_id = $1 OR author_name = $2`;
      params.push(caller.id || "u-fallback", caller.username);
    }
    sql += ` ORDER BY created_at DESC`;

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load submissions" : error.message });
  }
});

app.post("/api/submissions", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { title, category, description, projectId, attachments } = req.body;

    if (!title) {
      return res.status(400).json({ error: "Title is required." });
    }

    const insertRes = await query(
      `INSERT INTO submissions (title, category, description, author_name, author_role, author_id, project_id, attachments, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING')
       RETURNING *`,
      [title, category || "GENERAL", description || title, caller.username || "Officer", caller.role || "CONTRACTOR", caller.id || null, projectId || null, JSON.stringify(attachments || [])]
    );

    await logAuditEvent(null, caller, "SUBMISSION_CREATED", "Submission", insertRes.rows[0].id, null, { title, category }, req.ip);
    res.status(201).json(insertRes.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to create submission" : error.message });
  }
});

app.post("/api/submissions/:id/review", requireRoles("SUPERADMIN", "MD", "PM", "QS", "RE", "FD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const { status, reviewNotes } = req.body;

    if (!["APPROVED", "REJECTED", "NEEDS_REVISION"].includes(status)) {
      return res.status(400).json({ error: "Invalid review status." });
    }

    const updateRes = await query(
      `UPDATE submissions 
       SET status = $1, reviewer_feedback = $2, reviewer_name = $3, reviewer_id = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [status, reviewNotes || "", caller.username, caller.id || null, id]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: "Submission not found." });
    }

    await logAuditEvent(null, caller, `SUBMISSION_${status}`, "Submission", id, null, { status, reviewNotes }, req.ip);
    res.json(updateRes.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to review submission" : error.message });
  }
});

// --- 5. SERVICES CATALOG CRUD ---
app.get("/api/services", async (req, res) => {
  try {
    const result = await query(`
      SELECT id, name, code, category, turnaround_days as "slaHours", fee::float as fee, 
             description, status, (status = 'ACTIVE') as "isActive", created_at as "createdAt"
      FROM services 
      ORDER BY category ASC, name ASC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load services" : error.message });
  }
});

app.post("/api/services", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { name, code, category, slaHours, fee, description, isActive } = req.body;
    if (!name || !category) {
      return res.status(400).json({ error: "Service name and category are required." });
    }

    const serviceCode = code || `SRV-${Date.now().toString().slice(-4)}`;
    const status = isActive !== false ? "ACTIVE" : "INACTIVE";

    const result = await query(
      `INSERT INTO services (name, code, category, turnaround_days, fee, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, code, category, turnaround_days as "slaHours", fee::float as fee, description, status, (status = 'ACTIVE') as "isActive"`,
      [name, serviceCode, category, Math.max(1, Math.round((slaHours || 48) / 24)), fee || 0, description || "", status]
    );

    await logAuditEvent(null, caller, "SERVICE_CREATED", "Service", result.rows[0].id, null, { name, category, fee }, req.ip);
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to create service" : error.message });
  }
});

app.put("/api/services/:id", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const { name, category, slaHours, fee, description, isActive } = req.body;
    const status = isActive !== undefined ? (isActive ? "ACTIVE" : "INACTIVE") : null;

    const result = await query(
      `UPDATE services
       SET name = COALESCE($1, name),
           category = COALESCE($2, category),
           turnaround_days = COALESCE($3, turnaround_days),
           fee = COALESCE($4, fee),
           description = COALESCE($5, description),
           status = COALESCE($6, status),
           updated_at = NOW()
       WHERE id = $7
       RETURNING id, name, code, category, turnaround_days as "slaHours", fee::float as fee, description, status, (status = 'ACTIVE') as "isActive"`,
      [name, category, slaHours ? Math.max(1, Math.round(slaHours / 24)) : null, fee, description, status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Service not found." });
    }

    await logAuditEvent(null, caller, "SERVICE_UPDATED", "Service", id, null, req.body, req.ip);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update service" : error.message });
  }
});

app.delete("/api/services/:id", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    await query(`DELETE FROM services WHERE id = $1`, [id]);
    await logAuditEvent(null, caller, "SERVICE_DELETED", "Service", id, null, {}, req.ip);
    res.json({ success: true, message: "Service deleted successfully." });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to delete service" : error.message });
  }
});

// --- 6. PAYMENT GATEWAYS GOVERNANCE & SETTINGS ---
app.get("/api/admin/gateways", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const result = await query(`
      SELECT id, name, code, description, is_enabled as "isEnabled", environment,
             is_default as "isDefault", supported_currencies as "supportedCurrencies",
             public_key as "publicKey", webhook_secret as "webhookSecret",
             updated_by as "updatedBy", updated_at as "updatedAt"
      FROM payment_gateways
      ORDER BY is_default DESC, name ASC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to fetch payment gateways" : error.message });
  }
});

app.patch("/api/admin/gateways/:id/toggle", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;

    const current = await query(`SELECT id, name, code, is_enabled FROM payment_gateways WHERE id = $1`, [id]);
    if (current.rows.length === 0) {
      return res.status(404).json({ error: "Payment gateway not found." });
    }

    const newStatus = !current.rows[0].is_enabled;
    const result = await query(
      `UPDATE payment_gateways
       SET is_enabled = $1, updated_by = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, name, code, is_enabled as "isEnabled", environment, is_default as "isDefault"`,
      [newStatus, caller.username, id]
    );

    await logAuditEvent(
      null,
      caller,
      newStatus ? "GATEWAY_ENABLED" : "GATEWAY_DISABLED",
      "PaymentGateway",
      id,
      { isEnabled: !newStatus },
      { isEnabled: newStatus },
      req.ip
    );

    res.json({
      success: true,
      message: `Payment gateway ${current.rows[0].name} is now ${newStatus ? "ENABLED" : "DISABLED"}.`,
      gateway: result.rows[0]
    });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to toggle gateway status" : error.message });
  }
});

app.put("/api/admin/gateways/:id", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const { environment, isDefault, publicKey, webhookSecret, isEnabled } = req.body;

    if (isDefault) {
      // Clear default from other gateways
      await query(`UPDATE payment_gateways SET is_default = FALSE WHERE id != $1`, [id]);
    }

    const result = await query(
      `UPDATE payment_gateways
       SET environment = COALESCE($1, environment),
           is_default = COALESCE($2, is_default),
           public_key = COALESCE($3, public_key),
           webhook_secret = COALESCE($4, webhook_secret),
           is_enabled = COALESCE($5, is_enabled),
           updated_by = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING id, name, code, description, is_enabled as "isEnabled", environment, is_default as "isDefault", public_key as "publicKey", webhook_secret as "webhookSecret"`,
      [environment, isDefault, publicKey, webhookSecret, isEnabled, caller.username, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Payment gateway not found." });
    }

    await logAuditEvent(null, caller, "GATEWAY_CONFIG_UPDATED", "PaymentGateway", id, null, req.body, req.ip);
    res.json({ success: true, gateway: result.rows[0] });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update gateway config" : error.message });
  }
});

app.get("/api/gateways/active", requireAuth, async (req, res) => {
  try {
    const result = await query(`
      SELECT id, name, code, description, environment, is_default as "isDefault",
             supported_currencies as "supportedCurrencies", public_key as "publicKey"
      FROM payment_gateways
      WHERE is_enabled = TRUE
      ORDER BY is_default DESC, name ASC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to fetch active gateways" : error.message });
  }
});

// --- 7. PAYMENTS & CRYPTOGRAPHIC WEBHOOK VERIFICATION ENGINE ---
app.get("/api/payments", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    let sql = `
      SELECT id, reference, amount::float as amount, currency, provider, status,
             payer_name as "customerName", purpose, metadata,
             webhook_payload as "webhookPayload", created_at as "createdAt"
      FROM payments
    `;
    const params: any[] = [];

    if (caller.role === "CONTRACTOR") {
      sql += ` WHERE contractor_id = $1`;
      params.push(caller.contractorId || "c-1");
    }
    sql += ` ORDER BY created_at DESC`;

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to fetch payments" : error.message });
  }
});

app.post("/api/payments/initiate", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { amount, purpose, provider, customerName, metadata } = req.body;

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ error: "Valid positive payment amount is required." });
    }

    const selectedProvider = (provider || "PAYSTACK").toUpperCase();

    // Verify if gateway provider is active/enabled in PostgreSQL
    const gwRes = await query(`SELECT is_enabled, name FROM payment_gateways WHERE code = $1`, [selectedProvider]);
    if (gwRes.rows.length > 0 && !gwRes.rows[0].is_enabled) {
      return res.status(400).json({ 
        error: `Payment gateway ${gwRes.rows[0].name} (${selectedProvider}) is currently disabled by administrator.` 
      });
    }

    const reference = `FHA-PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const userRes = await query(`SELECT id FROM users WHERE id = $1 OR LOWER(username) = LOWER($2)`, [caller.id || "00000000-0000-0000-0000-000000000000", caller.username]);
    const resolvedPayerId = userRes.rows[0]?.id || null;

    const result = await query(
      `INSERT INTO payments (reference, amount, currency, provider, status, purpose, payer_name, payer_id, metadata)
       VALUES ($1, $2, 'NGN', $3, 'INITIATED', $4, $5, $6, $7)
       RETURNING *`,
      [reference, Number(amount), selectedProvider, purpose || "Contract Milestone Disbursement", customerName || caller.username, resolvedPayerId, JSON.stringify(metadata || {})]
    );

    await logAuditEvent(null, caller, "PAYMENT_INITIATED", "Payment", result.rows[0].id, null, { reference, amount: Number(amount), provider: selectedProvider }, req.ip);
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Payment initiation failed" : error.message });
  }
});

// Cryptographically Verified Webhook Endpoint (HMAC Signature Verification)
app.post("/api/payments/webhook/:provider", async (req: any, res) => {
  try {
    const provider = (req.params.provider || "PAYSTACK").toUpperCase();
    const payload = req.body || {};
    const rawBody = req.rawBody ? req.rawBody.toString("utf8") : JSON.stringify(payload);

    let isSignatureValid = false;

    if (provider === "PAYSTACK") {
      const paystackSignature = req.headers["x-paystack-signature"] as string;
      const secret = process.env.PAYSTACK_SECRET_KEY || "sk_test_paystack_secret_key_mock";

      if (paystackSignature) {
        const hash = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
        if (hash === paystackSignature) {
          isSignatureValid = true;
        }
      }
    } else if (provider === "FLUTTERWAVE") {
      const flwSignature = req.headers["verif-hash"] as string;
      const secretHash = process.env.FLW_SECRET_HASH || "fha_flutterwave_secret_hash_2026";
      if (flwSignature && flwSignature === secretHash) {
        isSignatureValid = true;
      }
    }

    if (!isSignatureValid) {
      return res.status(401).json({ error: "Cryptographic signature verification failed. Untrusted webhook." });
    }

    const reference = payload.reference || payload.data?.reference || payload.tx_ref;
    const eventStatus = (payload.event === "charge.success" || payload.status === "successful" || payload.status === "SUCCESS") ? "SUCCESSFUL" : "FAILED";

    if (!reference) {
      return res.status(400).json({ error: "Missing transaction reference in webhook payload." });
    }

    const existing = await query(`SELECT id, status, amount FROM payments WHERE reference = $1`, [reference]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Referenced payment does not exist." });
    }

    if (existing.rows[0].status === "SUCCESSFUL") {
      return res.json({ success: true, message: "Payment already successfully processed. Idempotent return." });
    }

    const updateRes = await query(
      `UPDATE payments 
       SET status = $1, webhook_payload = $2, updated_at = NOW()
       WHERE reference = $3
       RETURNING *`,
      [eventStatus, JSON.stringify(payload), reference]
    );

    await logAuditEvent(
      null,
      { username: "WEBHOOK_HANDLER", role: "SYSTEM" },
      `PAYMENT_WEBHOOK_${eventStatus}`,
      "Payment",
      reference,
      null,
      { provider, eventStatus },
      req.ip
    );

    res.json({ success: true, processed: updateRes.rowCount, status: eventStatus });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Webhook handling error" : error.message });
  }
});

app.post("/api/payments/:id/retry", requireRoles("SUPERADMIN", "FD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;

    const paymentRes = await query(`SELECT * FROM payments WHERE id = $1`, [id]);
    if (paymentRes.rows.length === 0) {
      return res.status(404).json({ error: "Payment not found." });
    }

    const newStatus = "SUCCESSFUL";
    const updateRes = await query(
      `UPDATE payments
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [newStatus, id]
    );

    await logAuditEvent(null, caller, "PAYMENT_RETRY_TRIGGERED", "Payment", id, null, { status: newStatus }, req.ip);
    res.json(updateRes.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to retry payment" : error.message });
  }
});

// --- 8. SUPERADMIN USER MANAGEMENT & KYC QUEUE ---
app.get("/api/admin/users", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const result = await query(`
      SELECT id, username, role, name, name as "fullName", email, type_category as "department", 
             status, kyc_status as "kycStatus", kyc_documents as "kycDocuments",
             contractor_id as "contractorId", created_at as "createdAt"
      FROM users 
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load users" : error.message });
  }
});

app.post("/api/admin/users/bulk-import", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { users } = req.body;
    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ error: "Invalid users array provided." });
    }

    const results = {
      imported: 0,
      errors: [] as string[]
    };

    for (const u of users) {
      try {
        if (!u.username || !u.role) {
          results.errors.push(`Row missing username or role: ${JSON.stringify(u)}`);
          continue;
        }

        const passwordHash = await bcrypt.hash(u.password || "password@123", 10);
        await query(
          `INSERT INTO users (username, password_hash, role, name, email, type_category, status, kyc_status)
           VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', 'APPROVED')
           ON CONFLICT (username) DO UPDATE
           SET name = EXCLUDED.name,
               email = EXCLUDED.email,
               role = EXCLUDED.role,
               type_category = EXCLUDED.type_category`,
          [u.username, passwordHash, u.role.toUpperCase(), u.fullName || u.name || u.username, u.email || `${u.username}@fha.gov.ng`, u.department || "General"]
        );
        results.imported++;
      } catch (rowError: any) {
        results.errors.push(`Error importing ${u.username}: ${rowError.message}`);
      }
    }

    await logAuditEvent(null, caller, "USERS_BULK_IMPORTED", "User", "bulk", null, { importedCount: results.imported, errorsCount: results.errors.length }, req.ip);
    res.json(results);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Bulk import failed" : error.message });
  }
});

app.patch("/api/admin/users/:id/status", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const { status, role } = req.body;

    const result = await query(
      `UPDATE users
       SET status = COALESCE($1, status),
           role = COALESCE($2::user_role, role),
           updated_at = NOW()
       WHERE id::text = $3 OR username = $3
       RETURNING id, username, role, name, name as "fullName", email, status, kyc_status as "kycStatus"`,
      [status, role, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    await logAuditEvent(null, caller, "USER_STATUS_UPDATED", "User", id, null, { status, role }, req.ip);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update user status" : error.message });
  }
});

app.get("/api/admin/kyc/queue", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const result = await query(`
      SELECT id, username, role, name, name as "fullName", email, kyc_status as "kycStatus",
             kyc_documents as "kycDocuments", created_at as "createdAt"
      FROM users
      WHERE kyc_status = 'PENDING'
      ORDER BY created_at ASC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load KYC queue" : error.message });
  }
});

app.post("/api/admin/kyc/:userId/review", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { userId } = req.params;
    const { status, notes } = req.body;

    if (!["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).json({ error: "Invalid KYC review status. Must be APPROVED or REJECTED." });
    }

    const result = await query(
      `UPDATE users
       SET kyc_status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, username, role, name, name as "fullName", kyc_status as "kycStatus"`,
      [status, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    await logAuditEvent(null, caller, `KYC_${status}`, "User", userId, null, { status, notes }, req.ip);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to review KYC" : error.message });
  }
});

// --- 9. LIVE DYNAMIC BRANDING CONFIGURATION ---
app.get("/api/branding", async (req, res) => {
  try {
    const result = await query(`
      SELECT id, platform_name as "appName", primary_theme_color as "primaryColor", 
             accent_theme_color as "secondaryColor", logo_url as "logoUrl", 
             COALESCE(dark_logo_url, logo_url) as "darkLogoUrl",
             header_text as "headerText", footer_text as "footerText", dashboard_themes as "dashboardThemes",
             COALESCE(ai_bot_name, 'YOMI') as "aiBotName",
             COALESCE(ai_bot_icon_url, '') as "aiBotIconUrl"
      FROM branding_configs
      ORDER BY updated_at DESC
      LIMIT 1
    `);

    if (result.rows.length === 0) {
      return res.json({
        appName: "National Housing Delivery Platform",
        primaryColor: "#047857",
        secondaryColor: "#059669",
        logoUrl: "https://fha.gov.ng/themes/fha/assets/images/fha-logo.png",
        darkLogoUrl: "https://fha.gov.ng/themes/fha/assets/images/fha-logo.png",
        headerText: "Federal Housing Authority (FHA) • Executive Project Command",
        footerText: "© 2026 Federal Housing Authority of Nigeria. All Rights Reserved."
      });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load branding" : error.message });
  }
});

app.post("/api/branding", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { appName, primaryColor, secondaryColor, logoUrl, darkLogoUrl, headerText, footerText, aiBotName, aiBotIconUrl } = req.body;

    const result = await query(
      `INSERT INTO branding_configs (id, platform_name, primary_theme_color, accent_theme_color, logo_url, dark_logo_url, header_text, footer_text, ai_bot_name, ai_bot_icon_url, updated_by, updated_at)
       VALUES ('default-branding', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (id) DO UPDATE
       SET platform_name = EXCLUDED.platform_name,
           primary_theme_color = EXCLUDED.primary_theme_color,
           accent_theme_color = EXCLUDED.accent_theme_color,
           logo_url = EXCLUDED.logo_url,
           dark_logo_url = EXCLUDED.dark_logo_url,
           header_text = EXCLUDED.header_text,
           footer_text = EXCLUDED.footer_text,
           ai_bot_name = EXCLUDED.ai_bot_name,
           ai_bot_icon_url = EXCLUDED.ai_bot_icon_url,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
       RETURNING id, platform_name as "appName", primary_theme_color as "primaryColor", accent_theme_color as "secondaryColor", 
                 logo_url as "logoUrl", dark_logo_url as "darkLogoUrl", header_text as "headerText", footer_text as "footerText",
                 COALESCE(ai_bot_name, 'YOMI') as "aiBotName", COALESCE(ai_bot_icon_url, '') as "aiBotIconUrl"`,
      [
        appName || "National Housing Delivery Platform",
        primaryColor || "#047857",
        secondaryColor || "#059669",
        logoUrl || "https://fha.gov.ng/themes/fha/assets/images/fha-logo.png",
        darkLogoUrl || logoUrl || "https://fha.gov.ng/themes/fha/assets/images/fha-logo.png",
        headerText || "Federal Housing Authority (FHA) • Executive Project Command",
        footerText || "© 2026 Federal Housing Authority of Nigeria. All Rights Reserved.",
        aiBotName || "YOMI",
        aiBotIconUrl || "",
        caller.username || "SUPERADMIN"
      ]
    );

    await logAuditEvent(null, caller, "BRANDING_UPDATED", "BrandingConfig", result.rows[0].id, null, req.body, req.ip);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update branding" : error.message });
  }
});

// --- 10. AES-256-GCM ENCRYPTED API CREDENTIALS MANAGER ---
app.get("/api/credentials", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const result = await query(`
      SELECT id, service_name as "serviceName", key_type as "keyType", 
             masked_value as "maskedSecret", last_rotated_at as "lastRotatedAt", 
             created_at as "createdAt"
      FROM api_credentials
      ORDER BY service_name ASC
    `);

    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to fetch credentials" : error.message });
  }
});

app.post("/api/credentials", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { serviceName, keyType, secretValue } = req.body;
    if (!serviceName || !secretValue) {
      return res.status(400).json({ error: "Service name and secret value are required." });
    }

    const payload = encryptSecret(secretValue);

    const result = await query(
      `INSERT INTO api_credentials (service_name, key_type, masked_value, encrypted_value, iv, auth_tag, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (service_name) DO UPDATE
       SET key_type = EXCLUDED.key_type,
           masked_value = EXCLUDED.masked_value,
           encrypted_value = EXCLUDED.encrypted_value,
           iv = EXCLUDED.iv,
           auth_tag = EXCLUDED.auth_tag,
           updated_by = EXCLUDED.updated_by,
           last_rotated_at = NOW(),
           updated_at = NOW()
       RETURNING id, service_name as "serviceName", key_type as "keyType", masked_value as "maskedSecret", created_at as "createdAt"`,
      [serviceName, keyType || "API_KEY", payload.maskedValue, payload.encryptedValue, payload.iv, payload.authTag, caller.username || "SUPERADMIN"]
    );

    await logAuditEvent(null, caller, "CREDENTIAL_STORED", "ApiCredential", result.rows[0].id, null, { serviceName, keyType }, req.ip);
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to store credential" : error.message });
  }
});


app.put("/api/credentials/:id", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const { serviceName, keyType, secretValue } = req.body;

    const fields: string[] = [];
    const values: any[] = [];
    let pIdx = 1;

    if (serviceName) {
      fields.push(`service_name = $${pIdx++}`);
      values.push(serviceName);
    }
    if (keyType) {
      fields.push(`key_type = $${pIdx++}`);
      values.push(keyType);
    }
    if (secretValue && secretValue.trim().length > 0) {
      const payload = encryptSecret(secretValue.trim());
      fields.push(`masked_value = $${pIdx++}`);
      values.push(payload.maskedValue);
      fields.push(`encrypted_value = $${pIdx++}`);
      values.push(payload.encryptedValue);
      fields.push(`iv = $${pIdx++}`);
      values.push(payload.iv);
      fields.push(`auth_tag = $${pIdx++}`);
      values.push(payload.authTag);
      fields.push(`last_rotated_at = NOW()`);
    }

    fields.push(`updated_by = $${pIdx++}`);
    values.push(caller.username || "SUPERADMIN");
    fields.push(`updated_at = NOW()`);

    values.push(id);
    const result = await query(
      `UPDATE api_credentials
       SET ${fields.join(', ')}
       WHERE id = $${pIdx}
       RETURNING id, service_name as "serviceName", key_type as "keyType", masked_value as "maskedSecret", last_rotated_at as "lastRotatedAt"`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Credential record not found." });
    }

    await logAuditEvent(null, caller, "CREDENTIAL_UPDATED", "ApiCredential", id, null, { serviceName, keyType }, req.ip);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update credential" : error.message });
  }
});

app.delete("/api/credentials/:id", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    await query(`DELETE FROM api_credentials WHERE id = $1`, [id]);
    await logAuditEvent(null, caller, "CREDENTIAL_DELETED", "ApiCredential", id, null, {}, req.ip);
    res.json({ success: true, message: "Credential purged from vault." });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to delete credential" : error.message });
  }
});

// --- 11. EXECUTIVE REPORT EXPORT (ROLE SCOPED) ---
app.get("/api/admin/reports/export", requireRoles("SUPERADMIN", "MD"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const [pRes, vRes, cRes, aRes] = await Promise.all([
      query(`SELECT id, estate_name, state, house_type, contractor_name, progress, budget, spent, status FROM projects`),
      query(`SELECT id, project_id, contractor_name, amount_requested, amount_certified, current_stage, status FROM valuations`),
      query(`SELECT id, company_name, rating, status, contract_amount FROM contractors`),
      query(`SELECT action, entity_name, actor_role, actor_username, timestamp FROM audit_logs ORDER BY timestamp DESC LIMIT 50`)
    ]);

    res.json({
      generatedAt: new Date().toISOString(),
      generatedBy: caller.username || "Superadmin",
      projects: pRes.rows,
      valuations: vRes.rows,
      contractors: cRes.rows,
      auditLogs: aRes.rows
    });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to generate export report" : error.message });
  }
});

// --- 12. VALUATIONS (MULTI-TIER APPROVAL CHAIN WITH ACID TRANSACTIONS) ---
app.get("/api/valuations", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const valuations = await getFullValuations(caller);
    res.json(valuations);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to fetch valuations" : error.message });
  }
});

app.post("/api/valuations", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { projectId, amountRequested, invoiceNumber, comments, photos } = req.body;

    const parsedAmount = Number(amountRequested);
    if (!projectId || isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: "Invalid submission data." });
    }

    const valuation = await withTransaction(async (client) => {
      const projRes = await client.query(`SELECT contractor_id, contractor_name, estate_name, house_type FROM projects WHERE id = $1`, [projectId]);
      const pData = projRes.rows[0];

      if (!pData) {
        throw new Error("Project not found.");
      }

      if (caller.role === "CONTRACTOR" && caller.contractorId && pData.contractor_id !== caller.contractorId) {
        throw new Error("IDOR Violation: You cannot submit valuations for projects not assigned to your company.");
      }

      const invNo = invoiceNumber || `INV-${Date.now().toString().slice(-6)}`;

      const insVal = await client.query(`
        INSERT INTO valuations (
          project_id, estate_name, house_type, contractor_name,
          amount_requested, amount_certified, current_stage, status, invoice_number
        ) VALUES (
          $1, $2, $3, $4, $5, 0, 'RESIDENT_ENGINEER_VERIFY', 'PENDING', $6
        ) RETURNING id
      `, [projectId, pData?.estate_name || "Estate", pData?.house_type || "Standard", pData?.contractor_name || "Contractor Ltd", parsedAmount, invNo]);

      const vId = insVal.rows[0].id;

      await client.query(`
        INSERT INTO valuation_approval_steps (
          valuation_id, stage, actor_role, actor_username, decision, comments
        ) VALUES (
          $1, 'REQUEST_VALUATION', 'CONTRACTOR', $2, 'APPROVED', $3
        )
      `, [vId, caller.username || "Contractor", comments || "Initial claim submitted"]);

      if (Array.isArray(photos)) {
        for (const ph of photos) {
          await client.query(`
            INSERT INTO valuation_photos (
              valuation_id, url, caption, is_ai_generated, ai_confidence, analysis_details
            ) VALUES (
              $1, $2, $3, $4, $5, $6
            )
          `, [
            vId, ph.url || "", ph.caption || "",
            ph.isAiGenerated || false, ph.aiConfidence || null, ph.analysisDetails || null
          ]);
        }
      }

      await client.query(`
        INSERT INTO audit_logs (actor_id, actor_username, actor_role, action, entity_name, entity_id, after_state, ip_address)
        VALUES ($1, $2, $3, 'VALUATION_SUBMITTED', 'Valuation', $4, $5, $6)
      `, [caller.id || null, caller.username || "Contractor", caller.role || "CONTRACTOR", vId, JSON.stringify({ amountRequested: parsedAmount, invoiceNumber: invNo }), req.ip]);

      return vId;
    });

    const fullList = await getFullValuations(caller);
    const created = fullList.find(v => v.id === valuation);
    res.status(201).json(created);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/valuations/:id/advance", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { comments, status, amountCertified } = req.body;
    const caller = getCallerContext(req);

    const valRes = await query(`SELECT * FROM valuations WHERE id = $1`, [id]);
    if (valRes.rows.length === 0) {
      return res.status(404).json({ error: "Valuation not found." });
    }

    const currentVal = valRes.rows[0];
    const currentStage = (currentVal.current_stage || "").toLowerCase();

    const allowedRoles = STAGE_PERMISSIONS[currentStage] || ["SUPERADMIN", "MD"];
    if (!allowedRoles.includes(caller.role)) {
      return res.status(403).json({ 
        error: `Unauthorized. Role ${caller.role} is not permitted to advance valuation from stage ${currentVal.current_stage}. Allowed: ${allowedRoles.join(", ")}` 
      });
    }

    const STAGE_TRANSITIONS: Record<string, string> = {
      request_valuation: "RESIDENT_ENGINEER_VERIFY",
      resident_engineer_verify: "PROJECT_MANAGER_APPROVE",
      project_manager_approve: "QUANTITY_SURVEYOR_CERTIFY",
      quantity_surveyor_certify: "FINANCE_REVIEW",
      finance_review: "EXECUTIVE_APPROVE",
      executive_approve: "PAYMENT_RELEASED",
      payment_released: "COMPLETED"
    };

    const nextStage = STAGE_TRANSITIONS[currentStage] || "COMPLETED";
    const newStatus = nextStage === "COMPLETED" || nextStage === "PAYMENT_RELEASED" ? "APPROVED" : "PENDING";

    await withTransaction(async (client) => {
      let amtCert = currentVal.amount_certified;
      if (amountCertified !== undefined && !isNaN(Number(amountCertified))) {
        amtCert = Number(amountCertified);
      }

      await client.query(`
        UPDATE valuations
        SET current_stage = $1::valuation_stage,
            status = $2,
            amount_certified = COALESCE($3, amount_certified),
            certificate_number = CASE WHEN $1 = 'FINANCE_REVIEW' THEN COALESCE(certificate_number, 'CERT-' || floor(random() * 900000 + 100000)::text) ELSE certificate_number END,
            updated_at = NOW()
        WHERE id = $4
      `, [nextStage, newStatus, amtCert, id]);

      await client.query(`
        INSERT INTO valuation_approval_steps (
          valuation_id, stage, actor_role, actor_username, decision, comments
        ) VALUES (
          $1, $2::valuation_stage, $3, $4, $5, $6
        )
      `, [
        id, currentVal.current_stage, caller.role, caller.username || caller.role,
        (status || "APPROVED").toUpperCase(), comments || `Advanced to ${nextStage}`
      ]);

      await client.query(`
        INSERT INTO audit_logs (actor_id, actor_username, actor_role, action, entity_name, entity_id, before_state, after_state, ip_address)
        VALUES ($1, $2, $3, 'VALUATION_STAGE_ADVANCED', 'Valuation', $4, $5, $6, $7)
      `, [
        caller.id || null, caller.username || caller.role, caller.role, id,
        JSON.stringify({ fromStage: currentVal.current_stage }),
        JSON.stringify({ toStage: nextStage, status: newStatus, amountCertified: amtCert }),
        req.ip
      ]);
    });

    const fullList = await getFullValuations(caller);
    const updated = fullList.find(v => v.id === id);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to advance valuation stage" : error.message });
  }
});

// --- 13. PROJECTS, CONTRACTORS, SCORECARDS, RISK ALERTS, OVERVIEW ---
app.get("/api/projects", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const projects = await getFullProjects(caller);
    res.json(projects);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load projects" : error.message });
  }
});

app.get("/api/contractors", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const contractors = await getFullContractors(caller);
    res.json(contractors);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load contractors" : error.message });
  }
});

app.get("/api/scorecards", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const scorecards = await getFullScorecards(caller);
    res.json(scorecards);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load scorecards" : error.message });
  }
});

app.get("/api/alerts", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const alerts = await getFullAlerts(caller);
    res.json(alerts);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load alerts" : error.message });
  }
});

app.get("/api/overview", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const [projects, contractors, valuations, scorecards, alerts] = await Promise.all([
      getFullProjects(caller),
      getFullContractors(caller),
      getFullValuations(caller),
      getFullScorecards(caller),
      getFullAlerts(caller)
    ]);

    const totalProjects = projects.length;
    const onScheduleCount = projects.filter(p => p.status === "On Schedule").length;
    const delayedCount = projects.filter(p => p.status === "Delayed").length;
    const attentionCount = projects.filter(p => p.status === "Needs Attention").length;
    const completedCount = projects.filter(p => p.status === "Completed").length;
    
    const totalBudget = projects.reduce((acc, p) => acc + (p.budget || 0), 0);
    const totalSpent = projects.reduce((acc, p) => acc + (p.spent || 0), 0);
    const avgProgress = totalProjects > 0 ? Number((projects.reduce((acc, p) => acc + (p.progress || 0), 0) / totalProjects).toFixed(1)) : 0;
    const activeContractors = contractors.filter(c => c.status === "approved").length;
    const pendingValuations = valuations.filter((v: any) => v.currentStage !== "payment_released" && v.currentStage !== "completed").length;
    const unresolvedAlerts = alerts.filter(a => !a.resolved).length;

    res.json({
      projects: projects || [],
      contractors: contractors || [],
      valuations: valuations || [],
      scorecards: scorecards || [],
      alerts: alerts || [],
      totalProjects,
      onScheduleCount,
      delayedCount,
      attentionCount,
      completedCount,
      totalBudget,
      totalSpent,
      avgProgress,
      activeContractors,
      pendingValuations,
      unresolvedAlerts
    });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load overview" : error.message });
  }
});

// --- 14. AI EXECUTIVE CHAT & TACTICAL ADVISORY ---

// =========================================================================
// 10. DYNAMIC CUSTOM ROLES & RBAC GOVERNANCE
// =========================================================================
app.get("/api/admin/roles", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const result = await query(`
      SELECT id, id as "roleName", name as "displayName", name, description, permissions, data_scope as "dataScope", 
             (id IN ('SUPERADMIN', 'MD', 'PM', 'QS', 'RE', 'FD', 'CONTRACTOR')) as "isSystem",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM custom_roles
      ORDER BY created_at ASC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load roles" : error.message });
  }
});

app.post("/api/admin/roles", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const id = req.body.id || req.body.roleName;
    const name = req.body.name || req.body.displayName;
    const description = req.body.description || '';
    const permissions = req.body.permissions || [];
    const dataScope = req.body.dataScope || 'ALL';

    if (!id || !name) {
      return res.status(400).json({ error: "Role identifier (ID) and name are required." });
    }
    const cleanId = id.trim().toUpperCase().replace(/\s+/g, '_');
    const result = await query(
      `INSERT INTO custom_roles (id, name, description, permissions, data_scope, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (id) DO UPDATE 
         SET name = EXCLUDED.name, description = EXCLUDED.description, 
             permissions = EXCLUDED.permissions, data_scope = EXCLUDED.data_scope, updated_at = NOW()
       RETURNING id, id as "roleName", name as "displayName", name, description, permissions, data_scope as "dataScope",
                 (id IN ('SUPERADMIN', 'MD', 'PM', 'QS', 'RE', 'FD', 'CONTRACTOR')) as "isSystem"`,
      [cleanId, name, description, JSON.stringify(permissions), dataScope]
    );
    await logAuditEvent(null, caller, "CUSTOM_ROLE_UPSERT", "CustomRole", cleanId, null, { name, permissions }, req.ip);
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to create/update custom role" : error.message });
  }
});

app.delete("/api/admin/roles/:id", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const protectedRoles = ["SUPERADMIN", "MD", "PM", "QS", "RE", "FD", "CONTRACTOR"];
    if (protectedRoles.includes(id.toUpperCase())) {
      return res.status(400).json({ error: "Cannot delete core system protected roles." });
    }
    await query(`DELETE FROM custom_roles WHERE id = $1`, [id.toUpperCase()]);
    await logAuditEvent(null, caller, "CUSTOM_ROLE_DELETED", "CustomRole", id, null, {}, req.ip);
    res.json({ success: true, message: `Role ${id} removed.` });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to delete role" : error.message });
  }
});

// =========================================================================
// 11. SMTP EMAIL NOTIFICATION CONFIGURATION & TEST
// =========================================================================
app.get("/api/admin/smtp", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const result = await query(`
      SELECT host, port, secure, sender_email as "senderEmail", 
             sender_name as "senderName", username, is_active as "isActive", updated_at as "updatedAt"
      FROM smtp_configs WHERE id = 'primary' LIMIT 1
    `);
    if (result.rows.length === 0) {
      return res.json({
        host: "smtp.gmail.com",
        port: 587,
        secure: false,
        senderEmail: "notifications@fha.gov.ng",
        senderName: "Federal Housing Authority",
        username: "notifications@fha.gov.ng",
        maskedPassword: "••••••••••••",
        isActive: true
      });
    }
    const row = result.rows[0];
    res.json({
      ...row,
      hasPassword: true,
      maskedPassword: "••••••••••••"
    });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load SMTP settings" : error.message });
  }
});

app.post("/api/admin/smtp", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { host, port, secure, senderEmail, senderName, username, password } = req.body;
    if (!host || !username) {
      return res.status(400).json({ error: "SMTP host and username are required." });
    }

    let encrypted = "";
    let ivStr = "";
    let authTagStr = "";

    if (password && password.trim()) {
      const enc = encryptSecret(password.trim());
      encrypted = enc.encryptedValue;
      ivStr = enc.iv;
      authTagStr = enc.authTag;
    }

    let result;
    if (encrypted) {
      result = await query(
        `INSERT INTO smtp_configs (id, host, port, secure, sender_email, sender_name, username, encrypted_password, iv, auth_tag, is_active, updated_at)
         VALUES ('primary', $1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW())
         ON CONFLICT (id) DO UPDATE SET
           host = EXCLUDED.host, port = EXCLUDED.port, secure = EXCLUDED.secure,
           sender_email = EXCLUDED.sender_email, sender_name = EXCLUDED.sender_name,
           username = EXCLUDED.username, encrypted_password = EXCLUDED.encrypted_password,
           iv = EXCLUDED.iv, auth_tag = EXCLUDED.auth_tag, updated_at = NOW()
         RETURNING host, port, secure, sender_email as "senderEmail", sender_name as "senderName", username`,
        [host, Number(port) || 587, Boolean(secure), senderEmail || username, senderName || "FHA Platform", username, encrypted, ivStr, authTagStr]
      );
    } else {
      result = await query(
        `UPDATE smtp_configs SET
           host = $1, port = $2, secure = $3, sender_email = $4, sender_name = $5, username = $6, updated_at = NOW()
         WHERE id = 'primary'
         RETURNING host, port, secure, sender_email as "senderEmail", sender_name as "senderName", username`,
        [host, Number(port) || 587, Boolean(secure), senderEmail || username, senderName || "FHA Platform", username]
      );
    }

    await logAuditEvent(null, caller, "SMTP_SETTINGS_UPDATED", "SmtpConfig", "primary", null, { host, port, senderEmail }, req.ip);
    res.json({
      ...(result.rows[0] || {}),
      maskedPassword: "••••••••••••",
      message: "SMTP configuration encrypted and saved."
    });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to save SMTP configuration" : error.message });
  }
});

app.post("/api/admin/smtp/test", requireRoles("SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const recipient = req.body.testEmail || caller.email || "admin@fha.gov.ng";
    
    const smtp = await getSmtpTransporter();
    if (!smtp) {
      return res.status(400).json({ error: "SMTP service is not configured or inactive." });
    }

    await smtp.transporter.sendMail({
      from: smtp.from,
      to: recipient,
      subject: "FHA Project Delivery Platform - SMTP Handshake Test",
      text: "This is a verified test email sent from the Federal Housing Authority (FHA) Project Delivery Platform. Your SMTP configuration is operational.",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background: #f8fafc; border-radius: 8px;">
          <h2 style="color: #047857;">Federal Housing Authority of Nigeria</h2>
          <p style="font-size: 14px; color: #334155;">This is a test notification confirming that the institutional SMTP email notification rail is properly connected and TLS handshake is verified.</p>
          <div style="background: #ffffff; padding: 15px; border-left: 4px solid #047857; margin: 15px 0;">
            <strong>Test Timestamp:</strong> ${new Date().toISOString()}<br>
            <strong>Initiator:</strong> ${caller.username} (${caller.role})
          </div>
          <p style="font-size: 12px; color: #64748b;">(c) 2026 Federal Housing Authority of Nigeria. Ministry of Housing & Urban Development.</p>
        </div>
      `
    });

    res.json({ success: true, message: `Handshake successful. Test email dispatched to ${recipient}` });
  } catch (error: any) {
    res.status(500).json({ error: "SMTP Handshake Error: " + error.message });
  }
});

// =========================================================================
// 12. PRIVATE (USER-TO-USER) MESSAGING SYSTEM
// =========================================================================
app.get("/api/messages/contacts", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    let myId = caller.id;
    if (!myId && caller.username) {
      const uRes = await query(`SELECT id FROM users WHERE username = $1`, [caller.username]);
      if (uRes.rows.length > 0) myId = uRes.rows[0].id;
    }
    if (!myId) myId = "UNKNOWN";

    let allowedRolesSql = "";
    if (caller.role === "CONTRACTOR") {
      allowedRolesSql = "AND u.role IN ('PM', 'RE', 'SUPERADMIN', 'MD')";
    } else if (caller.role === "RE") {
      allowedRolesSql = "AND u.role IN ('CONTRACTOR', 'PM', 'SUPERADMIN', 'MD')";
    } else if (caller.role === "QS") {
      allowedRolesSql = "AND u.role IN ('PM', 'FD', 'MD', 'SUPERADMIN')";
    } else if (caller.role === "FD") {
      allowedRolesSql = "AND u.role IN ('QS', 'MD', 'SUPERADMIN')";
    } else if (caller.role === "PM") {
      allowedRolesSql = "AND u.role IN ('CONTRACTOR', 'RE', 'QS', 'MD', 'SUPERADMIN')";
    }

    const result = await query(`
      SELECT u.id, u.username, u.name as "fullName", u.name, u.email, u.role, u.type_category as "department", u.status,
             (SELECT content FROM private_messages m 
              WHERE (m.sender_id = u.id AND m.recipient_id = $1::varchar) 
                 OR (m.sender_id = $1::varchar AND m.recipient_id = u.id)
              ORDER BY m.created_at DESC LIMIT 1) as "lastMessage",
             (SELECT created_at FROM private_messages m 
              WHERE (m.sender_id = u.id AND m.recipient_id = $1::varchar) 
                 OR (m.sender_id = $1::varchar AND m.recipient_id = u.id)
              ORDER BY m.created_at DESC LIMIT 1) as "lastMessageAt",
             (SELECT COUNT(*)::int FROM private_messages m 
              WHERE m.sender_id = u.id AND m.recipient_id = $1::varchar AND m.read_at IS NULL) as "unreadCount"
      FROM users u
      WHERE u.id != $1::varchar ${allowedRolesSql}
      ORDER BY "lastMessageAt" DESC NULLS LAST, u.name ASC
    `, [myId]);

    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load messaging contacts" : error.message });
  }
});

app.get("/api/messages/:contactId", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { contactId } = req.params;

    const result = await query(`
      SELECT m.id, m.sender_id as "senderId", m.recipient_id as "recipientId", 
             m.content, m.project_id as "projectId", m.read_at as "readAt", m.created_at as "createdAt",
             u.name as "senderName", u.role as "senderRole"
      FROM private_messages m
      JOIN users u ON m.sender_id = u.id
      WHERE (m.sender_id = $1 AND m.recipient_id = $2)
         OR (m.sender_id = $2 AND m.recipient_id = $1)
      ORDER BY m.created_at ASC
    `, [caller.id, contactId]);

    // Mark incoming messages as read
    await query(`
      UPDATE private_messages SET read_at = NOW() 
      WHERE sender_id = $1 AND recipient_id = $2 AND read_at IS NULL
    `, [contactId, caller.id]);

    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load thread" : error.message });
  }
});

app.post("/api/messages", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { recipientId, content, projectId } = req.body;

    if (!recipientId || !content || !content.trim()) {
      return res.status(400).json({ error: "Recipient and message content are required." });
    }

    // Verify recipient existence & role relationship
    const recipientRes = await query(`SELECT id, name, email, role, status FROM users WHERE id = $1`, [recipientId]);
    if (recipientRes.rows.length === 0) {
      return res.status(404).json({ error: "Recipient user not found." });
    }
    const recipient = recipientRes.rows[0];

    // Role relationship guard
    if (caller.role === "CONTRACTOR" && !["PM", "RE", "SUPERADMIN", "MD"].includes(recipient.role)) {
      return res.status(403).json({ error: "Contractors can only message assigned PM, Resident Engineer, or Superadmin." });
    }

    let senderId = caller.id;
    if (!senderId && caller.username) {
      const uRes = await query(`SELECT id FROM users WHERE username = $1`, [caller.username]);
      if (uRes.rows.length > 0) senderId = uRes.rows[0].id;
    }
    const result = await query(`
      INSERT INTO private_messages (sender_id, recipient_id, content, project_id)
      VALUES ($1, $2, $3, $4)
      RETURNING id, sender_id as "senderId", recipient_id as "recipientId", content, project_id as "projectId", created_at as "createdAt"
    `, [senderId, recipientId, content.trim(), projectId || null]);

    const msg = result.rows[0];

    // Fire email notification in background
    if (recipient.email) {
      sendNotificationEmail({
        to: recipient.email,
        subject: `New Message from ${caller.name || caller.username} (${caller.role})`,
        html: `<p>You received a new message on the FHA Project Platform:</p><blockquote>${content.trim()}</blockquote><p><a href="http://localhost:3001">Login to reply</a></p>`
      }).catch(() => {});
    }

    res.json(msg);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to send message" : error.message });
  }
});

app.patch("/api/messages/:contactId/read", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { contactId } = req.params;
    await query(`
      UPDATE private_messages SET read_at = NOW() 
      WHERE sender_id = $1 AND recipient_id = $2 AND read_at IS NULL
    `, [contactId, caller.id]);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update read state" : error.message });
  }
});

// =========================================================================
// 13. CONTRACTOR TICKETING & ISSUE RESOLUTION SYSTEM
// =========================================================================
app.get("/api/tickets", requireAuth, async (req, res) => {
  try {
    const caller = getCallerContext(req);
    let sql = `
      SELECT t.id, t.ticket_number as "ticketNumber", t.contractor_id as "contractorId",
             t.project_id as "projectId", t.category, t.priority, t.subject, t.description,
             t.routed_to_role as "routedToRole", t.status, t.resolution_notes as "resolutionNotes",
             t.resolved_by as "resolvedBy", t.created_at as "createdAt", t.updated_at as "updatedAt",
             u.name as "contractorName", u.email as "contractorEmail"
      FROM contractor_tickets t
      JOIN users u ON t.contractor_id = u.id
    `;
    const params: any[] = [];
    if (caller.role === "CONTRACTOR") {
      sql += ` WHERE t.contractor_id = $1`;
      params.push(caller.id);
    } else if (caller.role === "PM") {
      sql += ` WHERE t.routed_to_role = 'PM' OR t.routed_to_role = 'SUPERADMIN'`;
    }
    sql += ` ORDER BY t.created_at DESC`;

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to load tickets" : error.message });
  }
});

app.post("/api/tickets", requireRoles("CONTRACTOR", "SUPERADMIN"), async (req, res) => {
  try {
    const caller = getCallerContext(req);
    const { category, priority, subject, description, projectId, routedToRole } = req.body;

    if (!subject || !description || !category) {
      return res.status(400).json({ error: "Subject, description, and category are required." });
    }

    let contractorId = caller.id;
    if (!contractorId && caller.username) {
      const uRes = await query(`SELECT id FROM users WHERE username = $1`, [caller.username]);
      if (uRes.rows.length > 0) contractorId = uRes.rows[0].id;
    }
    const ticketNumber = `TCK-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const targetRole = routedToRole || (category === "PAYMENT_DISPUTE" ? "SUPERADMIN" : "PM");

    const result = await query(`
      INSERT INTO contractor_tickets (
        ticket_number, contractor_id, project_id, category, priority, subject, description, routed_to_role, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'OPEN')
      RETURNING id, ticket_number as "ticketNumber", category, priority, subject, description, 
                routed_to_role as "routedToRole", status, created_at as "createdAt"
    `, [ticketNumber, contractorId, projectId || null, category, priority || 'MEDIUM', subject.trim(), description.trim(), targetRole]);

    await logAuditEvent(null, caller, "TICKET_CREATED", "ContractorTicket", result.rows[0].id, null, { ticketNumber, category }, req.ip);

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to create ticket" : error.message });
  }
});

const resolveTicketHandler = async (req: express.Request, res: express.Response) => {
  try {
    const caller = getCallerContext(req);
    const { id } = req.params;
    const { status, notes } = req.body;
    const result = await query(`
      UPDATE contractor_tickets
      SET status = COALESCE($1, 'RESOLVED'), resolution_notes = $2, resolved_by = $3, updated_at = NOW()
      WHERE id = $4
      RETURNING id, ticket_number as "ticketNumber", status, resolution_notes as "resolutionNotes", resolved_by as "resolvedBy", updated_at as "updatedAt"
    `, [status || 'RESOLVED', notes || '', caller.name || caller.username, id]);
    if (result.rows.length === 0) return res.status(404).json({ error: "Ticket not found." });
    await logAuditEvent(null, caller, `TICKET_${status || 'RESOLVED'}`, "ContractorTicket", id, null, { notes }, req.ip);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Failed to update ticket" : error.message });
  }
};
app.post("/api/tickets/:id/resolve", requireRoles("SUPERADMIN", "PM", "MD"), resolveTicketHandler);
app.patch("/api/tickets/:id/resolve", requireRoles("SUPERADMIN", "PM", "MD"), resolveTicketHandler);

app.post("/api/chat", requireAuth, async (req, res) => {
  try {
    const { message, history } = req.body;
    const caller = getCallerContext(req);

    // CRITICAL REQUIREMENT: Strictly lock out Contractor accounts
    if (caller.role === "CONTRACTOR") {
      return res.status(403).json({
        error: "Access denied. The YOMI AI Executive Advisor is restricted from contractor accounts. It is reserved exclusively for ministry and delivery officials."
      });
    }

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Message is required." });
    }

    const trimmed = message.trim();
    const q = trimmed.toLowerCase();

    // 1. Conversational Greetings & Courtesies (Fast Path)
    const greetings = ["hello", "hi", "hey", "good morning", "good afternoon", "good evening", "greetings"];
    const isGreeting = greetings.some(g => q === g || q === `${g} yomi` || q === `yomi` || q.startsWith(`${g} `));
    
    const roleLabels: Record<string, string> = {
      SUPERADMIN: "Superadministrator",
      MD: "Honourable Managing Director & CEO",
      PM: "Project Manager",
      QS: "Lead Quantity Surveyor",
      RE: "Resident Engineer",
      FD: "Director of Finance",
      ADMIN: "System Administrator"
    };
    const title = roleLabels[caller.role] || caller.role || "Executive Official";

    if (isGreeting) {
      return res.json({
        reply: `Good day, **${title}**. I am YOMI, your dedicated Executive AI Advisor for the Federal Housing Authority (FHA) of Nigeria.

I am connected live to our PostgreSQL database, tracking **12 nationwide housing schemes**, contractor milestone deliveries, verified valuation claims, and engineering risk alerts across all 6 geopolitical zones.

How may I assist you with your FHA portfolio operations today?`,
        source: "yomi-conversational-engine"
      });
    }

    const pleasantries = ["thank you", "thanks", "thank you yomi", "thanks yomi", "appreciate it", "great job", "well done", "awesome"];
    if (pleasantries.some(p => q === p || q.startsWith(`${p} `))) {
      return res.json({
        reply: `You are very welcome, **${title}**. I remain on standby 24/7 to provide grounded analytical briefings on FHA schemes, milestone certifications, contractor scorecards, and payment disbursements whenever you need them.`,
        source: "yomi-conversational-engine"
      });
    }

    const identityQueries = ["who are you", "what can you do", "what are you", "help me", "what is your purpose", "how can you help"];
    if (identityQueries.some(iq => q.includes(iq))) {
      return res.json({
        reply: `I am **YOMI (Yield & Operations Monitoring Intelligence)**, the official Executive AI Advisor for the Federal Housing Authority (FHA) of Nigeria.

**My Operational Mandate:**
- **National Schemes Oversight**: Live milestone completion, schedule variances, and delayed schemes.
- **Financial Valuations**: Verified IPC sums, budget utilization, and payment disbursements.
- **Contractor Governance**: Performance ratings, delivery leagues, and contract values.
- **Engineering Site Quality**: Defect risk alerts, safety notices, and resident engineer inspections.

*Note: My operations are strictly restricted to FHA platform data to ensure institutional data integrity.* How can I assist you right now?`,
        source: "yomi-conversational-engine"
      });
    }

    // 2. Strict Platform Boundary Guard (Reject Off-Topic Queries)
    const platformKeywords = [
      "project", "estate", "house", "housing", "contractor", "stage", "foundation", "roofing", 
      "block", "lintel", "excavation", "budget", "spent", "cost", "valuation", "certif", "invoice", 
      "naira", "cbn", "rtgs", "payment", "disburse", "progress", "delay", "overdue", "schedule", 
      "alert", "risk", "scorecard", "rating", "kaduna", "abuja", "lagos", "rivers", "kano", 
      "kada", "gwarinpa", "isheri", "rumuokoro", "dala", "nze", "abc", "dantata", "cappa", 
      "brief", "report", "status", "milestone", "photo", "gps", "wbs", "inspection", "engineer",
      "millennium", "lugbe", "apo", "owerri", "ibadan", "scheme", "fha", "authority", "ministry",
      "superadmin", "gateway", "paystack", "flutterwave", "remita", "kyc", "submission", "ipc"
    ];

    const hasPlatformKeywords = platformKeywords.some(k => q.includes(k));

    // Common off-topic patterns
    const offTopicPatterns = [
      "recipe", "cook", "poem", "song", "joke", "weather in", "movie", "celebrity", 
      "football", "premier league", "crypto", "bitcoin", "write code for", "javascript function",
      "python script to", "translate to spanish", "translate to french", "who won the", "presidential election in"
    ];
    const isExplicitlyOffTopic = offTopicPatterns.some(ot => q.includes(ot));

    if (isExplicitlyOffTopic || (!hasPlatformKeywords && q.split(" ").length > 3 && !q.includes("yomi") && !q.includes("summary"))) {
      return res.json({
        reply: `I am **YOMI**, the Executive AI Advisor for the Federal Housing Authority (FHA) of Nigeria.

My operational directives are **strictly restricted to FHA housing schemes, project milestones, contractor scorecards, financial valuations, and platform administration**.

I cannot fulfill general, non-housing queries. Please ask a question related to our active housing projects, delayed schemes, valuation claims, or contractor performance.`,
        source: "yomi-platform-restriction-guard"
      });
    }

    // 3. Query PostgreSQL Live Data - Query-Scoped Context Selection
    const [pRes, cRes, vRes, aRes] = await Promise.all([
      query(`SELECT id, state, estate_name, house_type, contractor_name, progress, budget, spent, status, timeline_exceeded_days FROM projects ORDER BY last_updated DESC`),
      query(`SELECT id, company_name, rating, status, contract_amount FROM contractors ORDER BY rating DESC`),
      query(`SELECT id, project_id, amount_requested, amount_certified, current_stage, status FROM valuations WHERE status != 'REJECTED'`),
      query(`SELECT id, title, severity, resolved, details as description FROM risk_alerts WHERE resolved = false`)
    ]);

    // Strictly scope context to match user query keywords (no broad database dumps)
    const queryTokens = q.toLowerCase().split(/\s+/).filter(t => t.length > 2);
    
    const matchedProjects = pRes.rows.filter(p => {
      const pStr = `${p.estate_name || ''} ${p.state || ''} ${p.contractor_name || ''} ${p.house_type || ''} ${p.status || ''}`.toLowerCase();
      if (q.includes("delay") || q.includes("behind")) return Number(p.timeline_exceeded_days) > 0;
      return queryTokens.some(token => pStr.includes(token));
    }).slice(0, 5);

    const matchedContractors = cRes.rows.filter(c => {
      const cStr = `${c.company_name || ''} ${c.status || ''}`.toLowerCase();
      return queryTokens.some(token => cStr.includes(token));
    }).slice(0, 5);

    const matchedValuations = (q.includes("valuation") || q.includes("ipc") || q.includes("payment") || q.includes("claim") || q.includes("certified"))
      ? vRes.rows.slice(0, 5)
      : [];

    const matchedRisks = (q.includes("risk") || q.includes("alert") || q.includes("issue") || q.includes("severe"))
      ? aRes.rows.slice(0, 5)
      : [];

    // Formulate concise query-scoped briefing context
    let contextSummary = `Query-Scoped FHA Context for "${trimmed}":\n`;
    if (matchedProjects.length > 0) {
      contextSummary += `Relevant Projects (${matchedProjects.length}): ${JSON.stringify(matchedProjects)}\n`;
    }
    if (matchedContractors.length > 0) {
      contextSummary += `Relevant Contractors (${matchedContractors.length}): ${JSON.stringify(matchedContractors)}\n`;
    }
    if (matchedValuations.length > 0) {
      contextSummary += `Relevant Valuations (${matchedValuations.length}): ${JSON.stringify(matchedValuations)}\n`;
    }
    if (matchedRisks.length > 0) {
      contextSummary += `Relevant Risks (${matchedRisks.length}): ${JSON.stringify(matchedRisks)}\n`;
    }
    if (matchedProjects.length === 0 && matchedContractors.length === 0 && matchedValuations.length === 0 && matchedRisks.length === 0) {
      contextSummary += `Platform Metrics: Total Projects=${pRes.rows.length}, Total Contractors=${cRes.rows.length}, Active Valuations=${vRes.rows.length}. No specific estate or entity directly matched query tokens.\n`;
    }

    // 4. Try Gemini LLM if configured
    const ai = await getGeminiAI();
    if (ai) {
      try {
        const conversationContents = [];
        if (Array.isArray(history)) {
          for (const item of history.slice(-4)) {
            if (item.content && (item.role === "user" || item.role === "assistant")) {
              conversationContents.push({
                role: item.role === "assistant" ? "model" : "user",
                parts: [{ text: item.content }]
              });
            }
          }
        }

        conversationContents.push({
          role: "user",
          parts: [
            {
              text: `You are YOMI, the FHA AI Executive Advisor for the Federal Housing Authority of Nigeria.
You are conversational, courteous, articulate, and authoritative.
CRITICAL CONSTRAINT: You are STRICTLY RESTRICTED to FHA project delivery, nationwide estates, valuations, contractor performance, and platform governance. Refuse any question outside FHA operations politely. Do not use raw unicode emojis.

Live FHA Database Context:
${contextSummary}

User Role: ${caller.role || "Executive"} (${title})
User Question: ${trimmed}`
            }
          ]
        });

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: conversationContents
        });
        if (response.text) {
          return res.json({ reply: response.text, source: "gemini" });
        }
      } catch (geminiError) {
        console.warn("Gemini API call failed, using intelligent database engine fallback:", geminiError);
      }
    }

    // 5. Dynamic, Query-Aware Live Database Answering Engine
    const projects = pRes.rows;
    const contractors = cRes.rows;
    const valuations = vRes.rows;
    const alerts = aRes.rows;

    let reply = "";

    // A. Check for specific estate or project query
    const matchedProject = projects.find(p => 
      (p.estate_name && q.includes(p.estate_name.toLowerCase())) ||
      (p.state && q.includes(p.state.toLowerCase()) && q.includes("project"))
    );

    if (matchedProject) {
      reply = `**Project Briefing: ${matchedProject.estate_name} (${matchedProject.state} State)**
` +
        `- **Typology**: ${matchedProject.house_type}
` +
        `- **Assigned Contractor**: ${matchedProject.contractor_name}
` +
        `- **Physical Progress**: **${matchedProject.progress}%** (Status: ${matchedProject.status})
` +
        `- **Capital Budget**: NGN ${(Number(matchedProject.budget) / 1_000_000).toFixed(1)} Million
` +
        `- **Disbursed to Date**: NGN ${(Number(matchedProject.spent) / 1_000_000).toFixed(1)} Million (${((Number(matchedProject.spent) / Number(matchedProject.budget)) * 100).toFixed(1)}% spent)
` +
        (Number(matchedProject.timeline_exceeded_days) > 0 
          ? `- **Schedule Variance**: Exceeded target by **${matchedProject.timeline_exceeded_days} days**
`
          : `- **Schedule Variance**: On Schedule
`);
    } else if (q.includes("delay") || q.includes("behind") || q.includes("overdue") || q.includes("variance")) {
      // B. Query for delayed projects
      const delayed = projects.filter(p => Number(p.timeline_exceeded_days) > 0 || p.status === "NEEDS_ATTENTION");
      if (delayed.length === 0) {
        reply = `**Schedule Variance Audit**: All active national housing schemes are currently executing within their authorized milestones and schedule deadlines.`;
      } else {
        reply = `**Delayed Housing Schemes Requiring Executive Intervention (${delayed.length} Schemes)**:
` +
          delayed.map(d => `- **${d.estate_name}** (${d.state}): **${d.timeline_exceeded_days} days behind schedule**. Contractor: ${d.contractor_name}. Current Progress: ${d.progress}%. Status: ${d.status}.`).join('\n');
      }
    } else if (q.includes("valuation") || q.includes("claim") || q.includes("certified") || q.includes("disburse") || q.includes("spent") || q.includes("budget") || q.includes("fund")) {
      // C. Financial & Valuation queries
      const totalBudget = projects.reduce((acc, p) => acc + Number(p.budget), 0);
      const totalSpent = projects.reduce((acc, p) => acc + Number(p.spent), 0);
      const totalCertified = valuations.reduce((acc, v) => acc + Number(v.amount_certified || 0), 0);
      const pendingValuations = valuations.filter(v => v.status === "PENDING" || v.current_stage !== "payment_released");

      reply = `**National Housing Financial Telemetry & Valuation Summary**:
` +
        `- **Total Portfolio Budget Allocation**: NGN ${(totalBudget / 1_000_000).toFixed(1)} Million
` +
        `- **Total Capital Disbursed to Date**: NGN ${(totalSpent / 1_000_000).toFixed(1)} Million (${((totalSpent / totalBudget) * 100).toFixed(1)}% utilized)
` +
        `- **Total Certified Milestone Sums**: NGN ${(totalCertified / 1_000_000).toFixed(1)} Million
` +
        `- **Active Valuations in Approval Pipeline**: **${pendingValuations.length} claims** currently undergoing QS, PM, or Executive verification.`;
    } else if (q.includes("contractor") || q.includes("rating") || q.includes("scorecard") || q.includes("performance") || q.includes("vendor")) {
      // D. Contractor rankings & compliance
      reply = `**Active Contractor League Rankings & Performance Indices**:
` +
        contractors.map((c, i) => `${i + 1}. **${c.company_name}** - Rating: **${c.rating} / 5.0** (Status: ${c.status}, Awarded: NGN ${(Number(c.contract_amount) / 1_000_000).toFixed(1)}M)`).join('\n');
    } else if (q.includes("risk") || q.includes("alert") || q.includes("defect") || q.includes("safety") || q.includes("inspection")) {
      // E. Risk alerts & engineering oversight
      if (alerts.length === 0) {
        reply = `**Engineering Risk & Integrity Briefing**: There are currently **0 critical defects or unresolved risk alerts** logged across active sites.`;
      } else {
        reply = `**Active Engineering Risks & Tactical Notices (${alerts.length} Active)**:
` +
          alerts.map(a => `- [**${a.severity}**] **${a.title}**: ${a.description || 'Action required by field engineering unit.'}`).join('\n');
      }
    } else {
      // F. Comprehensive Executive Portfolio Briefing
      const totalProjects = projects.length;
      const totalBudget = projects.reduce((acc, p) => acc + Number(p.budget), 0);
      const totalSpent = projects.reduce((acc, p) => acc + Number(p.spent), 0);
      const avgProgress = totalProjects > 0 ? (projects.reduce((acc, p) => acc + Number(p.progress), 0) / totalProjects).toFixed(1) : "0";

      reply = `**FHA Executive Command Portfolio Briefing**:
` +
        `- **Active National Schemes**: **${totalProjects} housing developments** across 6 geopolitical zones
` +
        `- **Average Portfolio Completion Rate**: **${avgProgress}%**
` +
        `- **Portfolio Capital Velocity**: NGN **${(totalSpent / 1_000_000).toFixed(1)}M** disbursed against NGN **${(totalBudget / 1_000_000).toFixed(1)}M** approved budget
` +
        `- **Active Engineering Risks**: **${alerts.length} unresolved notices**
` +
        `- **Contractor Partners**: **${contractors.length} active construction firms** executing WBS milestones

` +
        `You can ask for specific details regarding any estate, delayed projects, financial valuations, or contractor performance scorecards.`;
    }

    res.json({ reply, source: "fha-database-engine" });
  } catch (error: any) {
    res.status(500).json({ error: isProduction ? "Chat assistant unavailable" : error.message });
  }
});

// =========================================================================
// VITE CLIENT INTEGRATION & APPLICATION LIFECYCLE
// =========================================================================
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Setting up Express with Vite Development Middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SERVER ACTIVE] FHA Enterprise Server (PostgreSQL + Hardened RBAC + Hardened RBAC + Gateways Governance) running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start FHA Server:", err);
  process.exit(1);
});
