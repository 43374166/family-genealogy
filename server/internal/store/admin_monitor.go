package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/43374166/family-genealogy/server/internal/model"
)

type AdminUserFilter struct {
	Query  string
	Status string
	Limit  int
}

type AdminAuditFilter struct {
	Query string
	Limit int
}

type PlatformAdminEventInput struct {
	ActorUserID string
	Action      string
	TargetType  string
	TargetID    string
	Detail      any
	Meta        AuditMeta
}

func (s *Store) GetAdminSchemaVersion(ctx context.Context) (int64, error) {
	var version int64
	err := s.db.QueryRowContext(ctx, `
		SELECT COALESCE(MAX(version_id), 0)
		FROM goose_db_version WHERE is_applied = 1`,
	).Scan(&version)
	if err != nil {
		return 0, fmt.Errorf("load admin schema version: %w", err)
	}
	return version, nil
}

func (s *Store) GetAdminDashboardStats(
	ctx context.Context,
) (model.AdminDashboardStats, error) {
	var stats model.AdminDashboardStats
	err := s.db.QueryRowContext(ctx, `
		SELECT
			(SELECT COUNT(*) FROM users),
			(SELECT COUNT(*) FROM users WHERE status = 'active'),
			(SELECT COUNT(*) FROM users
			 WHERE CONVERT_TZ(created_at, '+00:00', '+08:00')
			       >= DATE(CONVERT_TZ(UTC_TIMESTAMP(6), '+00:00', '+08:00'))),
			(SELECT COUNT(*) FROM families),
			(SELECT COUNT(*) FROM families WHERE status = 'active'),
			(SELECT COUNT(*) FROM families
			 WHERE CONVERT_TZ(created_at, '+00:00', '+08:00')
			       >= DATE(CONVERT_TZ(UTC_TIMESTAMP(6), '+00:00', '+08:00'))),
			(SELECT COUNT(*) FROM persons WHERE status = 'active'),
			(SELECT COUNT(*) FROM family_stories WHERE status = 'active'),
			(SELECT COUNT(*) FROM family_photos WHERE status = 'active'),
			(SELECT COALESCE(SUM(size_bytes), 0) FROM family_photos WHERE status = 'active'),
			(SELECT COUNT(*) FROM user_sessions
			 WHERE revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(6)),
			(SELECT COUNT(*) FROM users WHERE failed_login_attempts > 0),
			(SELECT COUNT(*) FROM users WHERE locked_until > UTC_TIMESTAMP(6)),
			(SELECT COUNT(*) FROM edit_requests WHERE status = 'pending'),
			(SELECT COUNT(*) FROM person_binding_requests WHERE status = 'pending'),
			(SELECT COUNT(*) FROM family_merge_requests WHERE status = 'pending'),
			(SELECT COUNT(*) FROM billing_orders WHERE status = 'pending'),
			(SELECT COUNT(*) FROM billing_orders WHERE status = 'paid'),
			(SELECT COUNT(*) FROM billing_orders WHERE status = 'refunded'),
			(SELECT COALESCE(SUM(amount_cents), 0)
			 FROM billing_orders WHERE status = 'paid'),
			(SELECT COALESCE(SUM(amount_cents), 0)
			 FROM billing_orders
			 WHERE status = 'paid'
			   AND paid_at >= DATE_FORMAT(UTC_TIMESTAMP(6), '%Y-%m-01'))`,
	).Scan(
		&stats.UsersTotal, &stats.UsersActive, &stats.UsersNewToday,
		&stats.FamiliesTotal, &stats.FamiliesActive, &stats.FamiliesNewToday,
		&stats.PersonsTotal, &stats.StoriesTotal, &stats.PhotosTotal,
		&stats.StorageBytes, &stats.SessionsActive, &stats.FailedLoginAccounts,
		&stats.LockedAccounts, &stats.PendingEditRequests, &stats.PendingBindings,
		&stats.PendingMerges, &stats.PendingOrders, &stats.OrdersPaid,
		&stats.OrdersRefunded, &stats.RevenueCents, &stats.MonthlyRevenueCents,
	)
	if err != nil {
		return model.AdminDashboardStats{}, fmt.Errorf("load admin dashboard stats: %w", err)
	}
	return stats, nil
}

func (s *Store) GetAdminTrends(
	ctx context.Context,
) ([]model.AdminTrendPoint, error) {
	location, err := time.LoadLocation("Asia/Shanghai")
	if err != nil {
		location = time.FixedZone("CST", 8*60*60)
	}
	today := time.Now().In(location)
	points := make([]model.AdminTrendPoint, 14)
	index := make(map[string]int, len(points))
	for offset := 0; offset < len(points); offset++ {
		date := today.AddDate(0, 0, offset-len(points)+1).Format("2006-01-02")
		points[offset] = model.AdminTrendPoint{Date: date}
		index[date] = offset
	}

	rows, err := s.db.QueryContext(ctx, `
		SELECT 'users' AS kind,
		       DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+08:00'), '%Y-%m-%d') AS day,
		       COUNT(*) AS amount, 0 AS revenue
		FROM users
		WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 14 DAY)
		GROUP BY day
		UNION ALL
		SELECT 'families',
		       DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+08:00'), '%Y-%m-%d'),
		       COUNT(*), 0
		FROM families
		WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 14 DAY)
		GROUP BY 2
		UNION ALL
		SELECT 'persons',
		       DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+08:00'), '%Y-%m-%d'),
		       COUNT(*), 0
		FROM persons
		WHERE status = 'active'
		  AND created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 14 DAY)
		GROUP BY 2
		UNION ALL
		SELECT 'stories',
		       DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+08:00'), '%Y-%m-%d'),
		       COUNT(*), 0
		FROM family_stories
		WHERE status = 'active'
		  AND created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 14 DAY)
		GROUP BY 2
		UNION ALL
		SELECT 'photos',
		       DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+08:00'), '%Y-%m-%d'),
		       COUNT(*), 0
		FROM family_photos
		WHERE status = 'active'
		  AND created_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 14 DAY)
		GROUP BY 2
		UNION ALL
		SELECT 'orders',
		       DATE_FORMAT(CONVERT_TZ(paid_at, '+00:00', '+08:00'), '%Y-%m-%d'),
		       COUNT(*), COALESCE(SUM(amount_cents), 0)
		FROM billing_orders
		WHERE status = 'paid'
		  AND paid_at >= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 14 DAY)
		GROUP BY 2`,
	)
	if err != nil {
		return nil, fmt.Errorf("load admin trends: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var (
			kind    string
			date    string
			amount  int
			revenue int
		)
		if err := rows.Scan(&kind, &date, &amount, &revenue); err != nil {
			return nil, fmt.Errorf("scan admin trend: %w", err)
		}
		pointIndex, found := index[date]
		if !found {
			continue
		}
		point := &points[pointIndex]
		switch kind {
		case "users":
			point.Users = amount
		case "families":
			point.Families = amount
		case "persons":
			point.Persons = amount
		case "stories":
			point.Stories = amount
		case "photos":
			point.Photos = amount
		case "orders":
			point.Orders = amount
			point.RevenueCents = revenue
		}
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate admin trends: %w", err)
	}
	return points, nil
}

func (s *Store) GetAdminPlanDistribution(
	ctx context.Context,
) ([]model.AdminPlanShare, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT plan_code, COUNT(*)
		FROM (
			SELECT CASE
				WHEN s.plan_code IS NULL OR s.plan_code = 'free'
				     OR s.status <> 'active'
				     OR (s.expires_at IS NOT NULL AND s.expires_at <= UTC_TIMESTAMP(6))
				THEN 'free'
				ELSE s.plan_code
			END AS plan_code
			FROM families f
			LEFT JOIN family_subscriptions s ON s.family_id = f.id
			WHERE f.status = 'active'
		) active_plans
		GROUP BY plan_code
		ORDER BY plan_code`)
	if err != nil {
		return nil, fmt.Errorf("load admin plan distribution: %w", err)
	}
	defer rows.Close()
	items := make([]model.AdminPlanShare, 0, 3)
	for rows.Next() {
		var item model.AdminPlanShare
		if err := rows.Scan(&item.PlanCode, &item.Families); err != nil {
			return nil, fmt.Errorf("scan admin plan distribution: %w", err)
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate admin plan distribution: %w", err)
	}
	return items, nil
}

func (s *Store) ListAdminUsers(
	ctx context.Context,
	filter AdminUserFilter,
) ([]model.AdminUser, error) {
	if filter.Limit < 1 || filter.Limit > 200 {
		filter.Limit = 50
	}
	query := strings.TrimSpace(filter.Query)
	pattern := "%" + query + "%"
	rows, err := s.db.QueryContext(ctx, `
		SELECT u.id, u.login_name, u.display_name, u.phone, u.status,
		       u.failed_login_attempts, u.locked_until, u.last_login_at, u.created_at,
		       COALESCE(m.family_id, ''), COALESCE(f.name, ''), COALESCE(m.role, ''),
		       (SELECT COUNT(*) FROM user_sessions us
		         WHERE us.user_id = u.id AND us.revoked_at IS NULL
		           AND us.expires_at > UTC_TIMESTAMP(6))
		FROM users u
		LEFT JOIN (
			SELECT ranked.user_id, ranked.family_id, ranked.role
			FROM (
				SELECT fm.user_id, fm.family_id, fm.role,
				       ROW_NUMBER() OVER (
				           PARTITION BY fm.user_id
				           ORDER BY fm.joined_at ASC, fm.created_at ASC
				       ) AS row_no
				FROM family_memberships fm
				WHERE fm.status = 'active'
			) ranked
			WHERE ranked.row_no = 1
		) m ON m.user_id = u.id
		LEFT JOIN families f ON f.id = m.family_id
		WHERE (? = ''
		       OR u.login_name LIKE ?
		       OR u.display_name LIKE ?
		       OR COALESCE(u.phone, '') LIKE ?
		       OR CONVERT(u.id USING utf8mb4) LIKE ?)
		  AND (? = '' OR u.status = ?)
		ORDER BY u.created_at DESC
		LIMIT ?`,
		query, pattern, pattern, pattern, pattern,
		filter.Status, filter.Status, filter.Limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list admin users: %w", err)
	}
	defer rows.Close()
	items := make([]model.AdminUser, 0)
	for rows.Next() {
		item, err := scanAdminUser(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate admin users: %w", err)
	}
	return items, nil
}

func scanAdminUser(scanner rowScanner) (model.AdminUser, error) {
	var (
		item        model.AdminUser
		phone       sql.NullString
		lockedUntil sql.NullTime
		lastLogin   sql.NullTime
	)
	if err := scanner.Scan(
		&item.ID, &item.LoginName, &item.DisplayName, &phone, &item.Status,
		&item.FailedLoginAttempts, &lockedUntil, &lastLogin, &item.CreatedAt,
		&item.FamilyID, &item.FamilyName, &item.FamilyRole, &item.ActiveSessions,
	); err != nil {
		return model.AdminUser{}, fmt.Errorf("scan admin user: %w", err)
	}
	if phone.Valid {
		item.PhoneMasked = maskPhone(phone.String)
	}
	if lockedUntil.Valid {
		value := lockedUntil.Time.UTC()
		item.LockedUntil = &value
	}
	if lastLogin.Valid {
		value := lastLogin.Time.UTC()
		item.LastLoginAt = &value
	}
	return item, nil
}

func maskPhone(value string) string {
	value = strings.TrimSpace(value)
	if len(value) <= 7 {
		return value
	}
	return value[:4] + strings.Repeat("*", len(value)-7) + value[len(value)-3:]
}

func (s *Store) SetAdminUserStatus(
	ctx context.Context,
	userID, status, actorUserID string,
	meta AuditMeta,
) error {
	if status != "active" && status != "disabled" {
		return ErrInvalidRequest
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin admin user status update: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var oldStatus string
	err = tx.QueryRowContext(ctx, `
		SELECT status FROM users WHERE id = ? FOR UPDATE`, userID,
	).Scan(&oldStatus)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("lock admin user status: %w", err)
	}
	if _, err := tx.ExecContext(ctx, `
		UPDATE users
		SET status = ?, failed_login_attempts = 0, locked_until = NULL
		WHERE id = ?`, status, userID,
	); err != nil {
		return fmt.Errorf("update admin user status: %w", err)
	}
	if status == "disabled" {
		if _, err := tx.ExecContext(ctx, `
			UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP(6)
			WHERE user_id = ? AND revoked_at IS NULL`, userID,
		); err != nil {
			return fmt.Errorf("revoke disabled user sessions: %w", err)
		}
	}
	if err := insertPlatformAdminEvent(
		ctx, tx,
		PlatformAdminEventInput{
			ActorUserID: actorUserID,
			Action:      "admin.user.status_changed",
			TargetType:  "user",
			TargetID:    userID,
			Detail: map[string]any{
				"oldStatus": oldStatus,
				"newStatus": status,
			},
			Meta: meta,
		},
	); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit admin user status update: %w", err)
	}
	return nil
}

func (s *Store) RevokeAdminUserSessions(
	ctx context.Context,
	userID, actorUserID string,
	meta AuditMeta,
) (int64, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, fmt.Errorf("begin admin session revoke: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var exists int
	if err := tx.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM users WHERE id = ?`, userID,
	).Scan(&exists); err != nil {
		return 0, fmt.Errorf("check admin session user: %w", err)
	}
	if exists == 0 {
		return 0, ErrNotFound
	}
	result, err := tx.ExecContext(ctx, `
		UPDATE user_sessions SET revoked_at = UTC_TIMESTAMP(6)
		WHERE user_id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP(6)`,
		userID,
	)
	if err != nil {
		return 0, fmt.Errorf("revoke admin sessions: %w", err)
	}
	revoked, err := result.RowsAffected()
	if err != nil {
		return 0, fmt.Errorf("read revoked session count: %w", err)
	}
	if err := insertPlatformAdminEvent(
		ctx, tx,
		PlatformAdminEventInput{
			ActorUserID: actorUserID,
			Action:      "admin.user.sessions_revoked",
			TargetType:  "user",
			TargetID:    userID,
			Detail:      map[string]any{"revoked": revoked},
			Meta:        meta,
		},
	); err != nil {
		return 0, err
	}
	if err := tx.Commit(); err != nil {
		return 0, fmt.Errorf("commit admin session revoke: %w", err)
	}
	return revoked, nil
}

func (s *Store) ListAdminAuditEvents(
	ctx context.Context,
	filter AdminAuditFilter,
) ([]model.AdminAuditEvent, error) {
	if filter.Limit < 1 || filter.Limit > 300 {
		filter.Limit = 100
	}
	query := strings.TrimSpace(filter.Query)
	pattern := "%" + query + "%"
	rows, err := s.db.QueryContext(ctx, `
		SELECT event_id, source, action, entity_type, entity_id,
		       actor_name, family_id, family_name, detail, ip, trace_id, created_at
		FROM (
			SELECT CONCAT('business:', a.id) AS event_id,
			       'business' AS source,
			       a.action,
			       a.entity_type,
			       CONVERT(COALESCE(a.entity_id, '') USING utf8mb4) AS entity_id,
			       COALESCE(actor.display_name, '系统') AS actor_name,
			       CONVERT(a.family_id USING utf8mb4) AS family_id,
			       COALESCE(f.name, '') AS family_name,
			       COALESCE(CAST(a.after_data AS CHAR), '') AS detail,
			       COALESCE(a.ip, '') AS ip,
			       COALESCE(a.trace_id, '') AS trace_id,
			       a.created_at
			FROM audit_logs a
			LEFT JOIN users actor ON actor.id = a.actor_user_id
			LEFT JOIN families f ON f.id = a.family_id
			UNION ALL
			SELECT CONCAT('admin:', p.id),
			       'admin',
			       p.action,
			       p.target_type,
			       CONVERT(p.target_id USING utf8mb4),
			       COALESCE(actor.display_name, '系统'),
			       '',
			       '',
			       COALESCE(CAST(p.detail AS CHAR), ''),
			       COALESCE(p.ip, ''),
			       COALESCE(p.trace_id, ''),
			       p.created_at
			FROM platform_admin_events p
			LEFT JOIN users actor ON actor.id = p.actor_user_id
		) events
		WHERE (? = ''
		       OR action LIKE ?
		       OR actor_name LIKE ?
		       OR family_name LIKE ?
		       OR entity_id LIKE ?
		       OR detail LIKE ?)
		ORDER BY created_at DESC
		LIMIT ?`,
		query, pattern, pattern, pattern, pattern, pattern, filter.Limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list admin audit events: %w", err)
	}
	defer rows.Close()
	items := make([]model.AdminAuditEvent, 0)
	for rows.Next() {
		var item model.AdminAuditEvent
		if err := rows.Scan(
			&item.ID, &item.Source, &item.Action, &item.EntityType, &item.EntityID,
			&item.ActorName, &item.FamilyID, &item.FamilyName, &item.Detail,
			&item.IP, &item.TraceID, &item.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan admin audit event: %w", err)
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate admin audit events: %w", err)
	}
	return items, nil
}

func (s *Store) ListAdminPendingItems(
	ctx context.Context,
	limit int,
) ([]model.AdminPendingItem, error) {
	if limit < 1 || limit > 200 {
		limit = 100
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT item_id, kind, title, family_id, family_name, requester, status, created_at
		FROM (
			SELECT CONVERT(e.id USING utf8mb4) AS item_id,
			       'edit_request' AS kind,
			       e.request_type AS title,
			       CONVERT(e.family_id USING utf8mb4) AS family_id,
			       f.name AS family_name,
			       COALESCE(u.display_name, '') AS requester,
			       e.status,
			       e.created_at
			FROM edit_requests e
			JOIN families f ON f.id = e.family_id
			LEFT JOIN users u ON u.id = e.requester_user_id
			WHERE e.status = 'pending'
			UNION ALL
			SELECT CONVERT(b.id USING utf8mb4),
			       'binding_request',
			       '人物档案绑定',
			       CONVERT(b.family_id USING utf8mb4),
			       f.name,
			       COALESCE(u.display_name, ''),
			       b.status,
			       b.submitted_at AS created_at
			FROM person_binding_requests b
			JOIN families f ON f.id = b.family_id
			LEFT JOIN users u ON u.id = b.requester_user_id
			WHERE b.status = 'pending'
			UNION ALL
			SELECT CONVERT(m.id USING utf8mb4),
			       'family_merge',
			       '家族合并申请',
			       CONVERT(m.target_family_id USING utf8mb4),
			       f.name,
			       COALESCE(u.display_name, ''),
			       m.status,
			       m.created_at
			FROM family_merge_requests m
			JOIN families f ON f.id = m.target_family_id
			LEFT JOIN users u ON u.id = m.requester_user_id
			WHERE m.status = 'pending'
			UNION ALL
			SELECT CONVERT(o.id USING utf8mb4),
			       'billing_order',
			       CONCAT('会员订单 · ', o.plan_code),
			       CONVERT(o.family_id USING utf8mb4),
			       f.name,
			       COALESCE(u.display_name, ''),
			       o.status,
			       o.created_at
			FROM billing_orders o
			JOIN families f ON f.id = o.family_id
			LEFT JOIN users u ON u.id = o.created_by_user_id
			WHERE o.status = 'pending'
		) pending
		ORDER BY created_at DESC
		LIMIT ?`, limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list admin pending items: %w", err)
	}
	defer rows.Close()
	items := make([]model.AdminPendingItem, 0)
	for rows.Next() {
		var item model.AdminPendingItem
		if err := rows.Scan(
			&item.ID, &item.Kind, &item.Title, &item.FamilyID,
			&item.FamilyName, &item.Requester, &item.Status, &item.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan admin pending item: %w", err)
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate admin pending items: %w", err)
	}
	return items, nil
}

func (s *Store) RecordPlatformAdminEvent(
	ctx context.Context,
	input PlatformAdminEventInput,
) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin platform admin event: %w", err)
	}
	defer func() { _ = tx.Rollback() }()
	if err := insertPlatformAdminEvent(ctx, tx, input); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit platform admin event: %w", err)
	}
	return nil
}

func insertPlatformAdminEvent(
	ctx context.Context,
	tx *sql.Tx,
	input PlatformAdminEventInput,
) error {
	detail, err := json.Marshal(input.Detail)
	if err != nil {
		return fmt.Errorf("encode platform admin event: %w", err)
	}
	_, err = tx.ExecContext(ctx, `
		INSERT INTO platform_admin_events
			(actor_user_id, action, target_type, target_id, detail, ip, user_agent, trace_id)
		VALUES (?, ?, ?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''))`,
		input.ActorUserID, input.Action, input.TargetType, input.TargetID,
		string(detail), input.Meta.IP, input.Meta.UserAgent, input.Meta.TraceID,
	)
	if err != nil {
		return fmt.Errorf("insert platform admin event: %w", err)
	}
	return nil
}
