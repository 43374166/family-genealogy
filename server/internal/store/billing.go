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
	"github.com/google/uuid"
)

type NewBillingOrder struct {
	FamilyID        string
	CreatedByUserID string
	PlanCode        string
	BillingMonths   int
	AmountCents     int
	Currency        string
	Provider        string
}

type BillingEventInput struct {
	Provider        string
	EventID         string
	EventType       string
	OrderID         string
	ProviderTradeID string
	AmountCents     int
	Payload         []byte
}

type BillingSubscriptionAdjustment struct {
	PlanCode  string
	Status    string
	ExpiresAt *time.Time
	Note      string
}

func (s *Store) GetBillingSubscription(
	ctx context.Context,
	familyID string,
) (model.BillingSubscription, error) {
	var subscription model.BillingSubscription
	var expiresAt sql.NullTime
	err := s.db.QueryRowContext(ctx, `
		SELECT COALESCE(s.plan_code, 'free'),
		       COALESCE(s.status, 'active'),
		       COALESCE(s.started_at, f.created_at),
		       s.expires_at
		FROM families f
		LEFT JOIN family_subscriptions s ON s.family_id = f.id
		WHERE f.id = ? AND f.status = 'active'
		LIMIT 1`, familyID,
	).Scan(
		&subscription.PlanCode,
		&subscription.Status,
		&subscription.StartedAt,
		&expiresAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.BillingSubscription{}, ErrNotFound
	}
	if err != nil {
		return model.BillingSubscription{}, fmt.Errorf("lookup family subscription: %w", err)
	}
	if expiresAt.Valid {
		value := expiresAt.Time.UTC()
		subscription.ExpiresAt = &value
	}

	now := time.Now().UTC()
	if subscription.Status != "active" ||
		(subscription.ExpiresAt != nil &&
			!subscription.ExpiresAt.After(now) &&
			subscription.PlanCode != "free") {
		subscription.PlanCode = "free"
		subscription.Status = "active"
		subscription.ExpiresAt = nil
	}
	return subscription, nil
}

func (s *Store) GetBillingUsage(
	ctx context.Context,
	familyID string,
) (model.BillingUsage, error) {
	var usage model.BillingUsage
	err := s.db.QueryRowContext(ctx, `
		SELECT
			(SELECT COUNT(*) FROM persons WHERE family_id = ? AND status = 'active'),
			(SELECT COUNT(*) FROM family_memberships WHERE family_id = ? AND status = 'active'),
			(SELECT COUNT(*) FROM branches WHERE family_id = ?),
			(SELECT COALESCE(SUM(size_bytes), 0) FROM family_photos WHERE family_id = ?)`,
		familyID, familyID, familyID, familyID,
	).Scan(&usage.People, &usage.Members, &usage.Branches, &usage.StorageBytes)
	if err != nil {
		return model.BillingUsage{}, fmt.Errorf("load billing usage: %w", err)
	}
	return usage, nil
}

func (s *Store) ListBillingOrders(
	ctx context.Context,
	familyID string,
	limit int,
) ([]model.BillingOrder, error) {
	if limit < 1 || limit > 100 {
		limit = 20
	}
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, family_id, plan_code, billing_months, amount_cents, currency,
		       provider, COALESCE(provider_order_id, ''), status,
		       COALESCE(checkout_url, ''), paid_at, created_at, updated_at
		FROM billing_orders
		WHERE family_id = ?
		ORDER BY created_at DESC
		LIMIT ?`, familyID, limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list billing orders: %w", err)
	}
	defer rows.Close()

	items := make([]model.BillingOrder, 0)
	for rows.Next() {
		var item model.BillingOrder
		var paidAt sql.NullTime
		if err := rows.Scan(
			&item.ID, &item.FamilyID, &item.PlanCode, &item.BillingMonths,
			&item.AmountCents, &item.Currency, &item.Provider,
			&item.ProviderOrderID, &item.Status, &item.CheckoutURL,
			&paidAt, &item.CreatedAt, &item.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan billing order: %w", err)
		}
		if paidAt.Valid {
			value := paidAt.Time.UTC()
			item.PaidAt = &value
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate billing orders: %w", err)
	}
	return items, nil
}

func (s *Store) GetBillingAdminOverview(
	ctx context.Context,
) (model.BillingAdminOverview, error) {
	var stats model.BillingAdminStats
	err := s.db.QueryRowContext(ctx, `
		SELECT
			(SELECT COUNT(*) FROM families WHERE status = 'active'),
			(SELECT COUNT(*)
			 FROM families f
			 LEFT JOIN family_subscriptions s ON s.family_id = f.id
			 WHERE f.status = 'active'
			   AND COALESCE(s.plan_code, 'free') <> 'free'
			   AND COALESCE(s.status, 'active') = 'active'
			   AND (s.expires_at IS NULL OR s.expires_at > UTC_TIMESTAMP(6))),
			(SELECT COUNT(*)
			 FROM family_subscriptions
			 WHERE plan_code <> 'free' AND status = 'active'
			   AND expires_at > UTC_TIMESTAMP(6)
			   AND expires_at <= DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 30 DAY)),
			(SELECT COUNT(*) FROM billing_orders WHERE status = 'pending'),
			(SELECT COALESCE(SUM(amount_cents), 0)
			 FROM billing_orders WHERE status = 'paid'),
			(SELECT COALESCE(SUM(amount_cents), 0)
			 FROM billing_orders
			 WHERE status = 'paid'
			   AND paid_at >= DATE_FORMAT(UTC_TIMESTAMP(6), '%Y-%m-01'))`,
	).Scan(
		&stats.TotalFamilies,
		&stats.PaidFamilies,
		&stats.ExpiringSoon,
		&stats.PendingOrders,
		&stats.RevenueCents,
		&stats.MonthlyRevenueCents,
	)
	if err != nil {
		return model.BillingAdminOverview{}, fmt.Errorf("load billing admin stats: %w", err)
	}
	orders, err := s.ListBillingAdminOrders(ctx, "", "", 10)
	if err != nil {
		return model.BillingAdminOverview{}, err
	}
	return model.BillingAdminOverview{
		Stats: stats, RecentOrders: orders,
	}, nil
}

func (s *Store) ListBillingAdminFamilies(
	ctx context.Context,
	search, planCode string,
	limit int,
) ([]model.BillingAdminFamily, error) {
	if limit < 1 || limit > 200 {
		limit = 50
	}
	search = strings.TrimSpace(search)
	pattern := "%" + search + "%"
	rows, err := s.db.QueryContext(ctx, `
		SELECT x.id, x.name, x.surname, x.status, x.plan_code,
		       x.subscription_status, x.expires_at, x.people, x.members,
		       x.storage_bytes, x.stories, x.photos, x.owner_name, x.owner_login,
		       x.created_at, x.last_order_at, x.last_activity_at
		FROM (
			SELECT f.id, f.name, f.surname, f.status,
			       CASE
			           WHEN s.plan_code IS NULL OR s.plan_code = 'free'
			                OR s.status <> 'active'
			                OR (s.expires_at IS NOT NULL AND s.expires_at <= UTC_TIMESTAMP(6))
			           THEN 'free'
			           ELSE s.plan_code
			       END AS plan_code,
			       CASE
			           WHEN s.plan_code IS NOT NULL AND s.plan_code <> 'free'
			                AND s.status = 'active'
			                AND s.expires_at IS NOT NULL
			                AND s.expires_at <= UTC_TIMESTAMP(6)
			           THEN 'expired'
			           ELSE COALESCE(s.status, 'active')
			       END AS subscription_status,
			       s.expires_at,
			       (SELECT COUNT(*) FROM persons p
			         WHERE p.family_id = f.id AND p.status = 'active') AS people,
			       (SELECT COUNT(*) FROM family_memberships m
			         WHERE m.family_id = f.id AND m.status = 'active') AS members,
			       (SELECT COALESCE(SUM(size_bytes), 0) FROM family_photos fp
			         WHERE fp.family_id = f.id) AS storage_bytes,
			       (SELECT COUNT(*) FROM family_stories fs
			         WHERE fs.family_id = f.id AND fs.status = 'active') AS stories,
			       (SELECT COUNT(*) FROM family_photos fp2
			         WHERE fp2.family_id = f.id AND fp2.status = 'active') AS photos,
			       (SELECT COALESCE(u.display_name, '')
			         FROM family_memberships m
			         JOIN users u ON u.id = m.user_id
			         WHERE m.family_id = f.id AND m.status = 'active' AND m.role = 'owner'
			         ORDER BY m.joined_at ASC LIMIT 1) AS owner_name,
			       (SELECT COALESCE(u.login_name, '')
			         FROM family_memberships m
			         JOIN users u ON u.id = m.user_id
			         WHERE m.family_id = f.id AND m.status = 'active' AND m.role = 'owner'
			         ORDER BY m.joined_at ASC LIMIT 1) AS owner_login,
			       f.created_at,
			       (SELECT MAX(created_at) FROM billing_orders bo
			         WHERE bo.family_id = f.id) AS last_order_at,
			       (SELECT MAX(created_at) FROM audit_logs al
			         WHERE al.family_id = f.id) AS last_activity_at
			FROM families f
			LEFT JOIN family_subscriptions s ON s.family_id = f.id
			WHERE f.status = 'active'
		) x
		WHERE (? = ''
		       OR x.name LIKE ?
		       OR x.surname LIKE ?
		       OR x.id LIKE ?
		       OR x.owner_name LIKE ?
		       OR x.owner_login LIKE ?)
		  AND (? = '' OR x.plan_code = ?)
		ORDER BY x.last_order_at DESC, x.name ASC
		LIMIT ?`,
		search, pattern, pattern, pattern, pattern, pattern,
		planCode, planCode, limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list billing admin families: %w", err)
	}
	defer rows.Close()

	items := make([]model.BillingAdminFamily, 0)
	for rows.Next() {
		var item model.BillingAdminFamily
		var expiresAt, lastOrderAt, lastActivityAt sql.NullTime
		if err := rows.Scan(
			&item.ID, &item.Name, &item.Surname, &item.Status,
			&item.PlanCode, &item.SubscriptionStatus, &expiresAt,
			&item.People, &item.Members, &item.StorageBytes,
			&item.Stories, &item.Photos, &item.OwnerName, &item.OwnerLogin,
			&item.CreatedAt, &lastOrderAt, &lastActivityAt,
		); err != nil {
			return nil, fmt.Errorf("scan billing admin family: %w", err)
		}
		if expiresAt.Valid {
			value := expiresAt.Time.UTC()
			item.ExpiresAt = &value
		}
		if lastOrderAt.Valid {
			value := lastOrderAt.Time.UTC()
			item.LastOrderAt = &value
		}
		if lastActivityAt.Valid {
			value := lastActivityAt.Time.UTC()
			item.LastActivityAt = &value
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate billing admin families: %w", err)
	}
	return items, nil
}

func (s *Store) ListBillingAdminOrders(
	ctx context.Context,
	search, status string,
	limit int,
) ([]model.BillingAdminOrder, error) {
	if limit < 1 || limit > 200 {
		limit = 50
	}
	search = strings.TrimSpace(search)
	status = strings.TrimSpace(status)
	pattern := "%" + search + "%"
	rows, err := s.db.QueryContext(ctx, `
		SELECT o.id, o.family_id, o.plan_code, o.billing_months,
		       o.amount_cents, o.currency, o.provider,
		       COALESCE(o.provider_order_id, ''), o.status,
		       COALESCE(o.checkout_url, ''), o.paid_at, o.created_at, o.updated_at,
		       f.name, u.display_name
		FROM billing_orders o
		JOIN families f ON f.id = o.family_id
		JOIN users u ON u.id = o.created_by_user_id
		WHERE (? = ''
		       OR CONVERT(o.id USING utf8mb4) LIKE ?
		       OR f.name LIKE ?
		       OR u.display_name LIKE ?)
		  AND (? = '' OR o.status = ?)
		ORDER BY o.created_at DESC
		LIMIT ?`,
		search, pattern, pattern, pattern,
		status, status, limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list billing admin orders: %w", err)
	}
	defer rows.Close()

	items := make([]model.BillingAdminOrder, 0)
	for rows.Next() {
		var item model.BillingAdminOrder
		var paidAt sql.NullTime
		if err := rows.Scan(
			&item.ID, &item.FamilyID, &item.PlanCode, &item.BillingMonths,
			&item.AmountCents, &item.Currency, &item.Provider,
			&item.ProviderOrderID, &item.Status, &item.CheckoutURL,
			&paidAt, &item.CreatedAt, &item.UpdatedAt,
			&item.FamilyName, &item.CreatedByName,
		); err != nil {
			return nil, fmt.Errorf("scan billing admin order: %w", err)
		}
		if paidAt.Valid {
			value := paidAt.Time.UTC()
			item.PaidAt = &value
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate billing admin orders: %w", err)
	}
	return items, nil
}

func (s *Store) AdjustFamilySubscription(
	ctx context.Context,
	familyID, actorUserID string,
	input BillingSubscriptionAdjustment,
	meta AuditMeta,
) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin subscription adjustment: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var (
		oldPlan   string
		oldStatus string
		oldStart  time.Time
		oldExpiry sql.NullTime
	)
	err = tx.QueryRowContext(ctx, `
		SELECT COALESCE(s.plan_code, 'free'),
		       COALESCE(s.status, 'active'),
		       COALESCE(s.started_at, f.created_at),
		       s.expires_at
		FROM families f
		LEFT JOIN family_subscriptions s ON s.family_id = f.id
		WHERE f.id = ? AND f.status = 'active'
		LIMIT 1
		FOR UPDATE`, familyID,
	).Scan(&oldPlan, &oldStatus, &oldStart, &oldExpiry)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("lock family subscription adjustment: %w", err)
	}

	oldStartedAt := oldStart.UTC()
	startedAt := oldStartedAt
	if oldPlan != input.PlanCode {
		startedAt = time.Now().UTC()
	}
	before, _ := json.Marshal(map[string]any{
		"planCode": oldPlan, "status": oldStatus,
		"startedAt": oldStartedAt, "expiresAt": nullableTime(oldExpiry),
	})
	_, err = tx.ExecContext(ctx, `
		INSERT INTO family_subscriptions
			(family_id, plan_code, status, started_at, expires_at, source_order_id)
		VALUES (?, ?, ?, ?, ?, NULL)
		ON DUPLICATE KEY UPDATE
			plan_code = VALUES(plan_code),
			status = VALUES(status),
			started_at = VALUES(started_at),
			expires_at = VALUES(expires_at),
			source_order_id = NULL`,
		familyID, input.PlanCode, input.Status, startedAt, input.ExpiresAt,
	)
	if err != nil {
		return fmt.Errorf("adjust family subscription: %w", err)
	}
	after, _ := json.Marshal(map[string]any{
		"planCode": input.PlanCode, "status": input.Status,
		"startedAt": startedAt, "expiresAt": input.ExpiresAt,
		"note": input.Note, "operatorUserId": actorUserID,
	})
	if err := insertAudit(
		ctx, tx, familyID, actorUserID, "billing.admin.adjusted",
		"family", familyID, "", before, after, meta,
	); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit subscription adjustment: %w", err)
	}
	return nil
}

func (s *Store) AdminActivateBillingOrder(
	ctx context.Context,
	orderID, providerTradeID, actorUserID, note string,
	paidAt time.Time,
	meta AuditMeta,
) (model.BillingOrder, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("begin admin order approval: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var familyID, status string
	err = tx.QueryRowContext(ctx, `
		SELECT family_id, status FROM billing_orders
		WHERE id = ? FOR UPDATE`, orderID,
	).Scan(&familyID, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return model.BillingOrder{}, ErrNotFound
	}
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("lock admin billing order: %w", err)
	}
	if status != "pending" {
		return model.BillingOrder{}, ErrConflict
	}
	if err := activateBillingOrderTx(ctx, tx, orderID, providerTradeID, paidAt); err != nil {
		return model.BillingOrder{}, err
	}
	after, _ := json.Marshal(map[string]any{
		"status": "paid", "providerTradeId": providerTradeID,
		"note": note, "operatorUserId": actorUserID,
	})
	if err := insertAudit(
		ctx, tx, familyID, actorUserID, "billing.order.approved",
		"billing_order", orderID, "", nil, after, meta,
	); err != nil {
		return model.BillingOrder{}, err
	}
	if err := tx.Commit(); err != nil {
		return model.BillingOrder{}, fmt.Errorf("commit admin order approval: %w", err)
	}
	return s.GetBillingOrder(ctx, orderID)
}

func (s *Store) AdminRefundBillingOrder(
	ctx context.Context,
	orderID, actorUserID, note string,
	meta AuditMeta,
) (model.BillingOrder, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("begin admin order refund: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var familyID, status string
	err = tx.QueryRowContext(ctx, `
		SELECT family_id, status FROM billing_orders
		WHERE id = ? FOR UPDATE`, orderID,
	).Scan(&familyID, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return model.BillingOrder{}, ErrNotFound
	}
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("lock refund order: %w", err)
	}
	if status != "paid" {
		return model.BillingOrder{}, ErrConflict
	}
	if _, err := tx.ExecContext(ctx, `
		UPDATE billing_orders SET status = 'refunded' WHERE id = ?`, orderID,
	); err != nil {
		return model.BillingOrder{}, fmt.Errorf("mark billing order refunded: %w", err)
	}
	if _, err := tx.ExecContext(ctx, `
		UPDATE family_subscriptions
		SET status = 'cancelled'
		WHERE source_order_id = ? AND plan_code <> 'free'`, orderID,
	); err != nil {
		return model.BillingOrder{}, fmt.Errorf("cancel refunded subscription: %w", err)
	}
	after, _ := json.Marshal(map[string]any{
		"status": "refunded", "note": note, "operatorUserId": actorUserID,
	})
	if err := insertAudit(
		ctx, tx, familyID, actorUserID, "billing.order.refunded",
		"billing_order", orderID, "", nil, after, meta,
	); err != nil {
		return model.BillingOrder{}, err
	}
	if err := tx.Commit(); err != nil {
		return model.BillingOrder{}, fmt.Errorf("commit admin order refund: %w", err)
	}
	return s.GetBillingOrder(ctx, orderID)
}

func nullableTime(value sql.NullTime) any {
	if !value.Valid {
		return nil
	}
	return value.Time.UTC()
}

func (s *Store) CreateBillingOrder(
	ctx context.Context,
	input NewBillingOrder,
) (model.BillingOrder, error) {
	now := time.Now().UTC()
	item := model.BillingOrder{
		ID:            uuid.NewString(),
		FamilyID:      input.FamilyID,
		PlanCode:      input.PlanCode,
		BillingMonths: input.BillingMonths,
		AmountCents:   input.AmountCents,
		Currency:      input.Currency,
		Provider:      input.Provider,
		Status:        "pending",
		CreatedAt:     now,
		UpdatedAt:     now,
	}
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO billing_orders
			(id, family_id, created_by_user_id, plan_code, billing_months,
			 amount_cents, currency, provider, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
		item.ID, input.FamilyID, input.CreatedByUserID, input.PlanCode,
		input.BillingMonths, input.AmountCents, input.Currency,
		input.Provider, now, now,
	)
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("create billing order: %w", err)
	}
	return item, nil
}

func (s *Store) SetBillingOrderCheckoutURL(
	ctx context.Context,
	orderID, checkoutURL string,
) error {
	result, err := s.db.ExecContext(ctx, `
		UPDATE billing_orders
		SET checkout_url = ?
		WHERE id = ? AND status = 'pending'`, checkoutURL, orderID)
	if err != nil {
		return fmt.Errorf("save checkout URL: %w", err)
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("read checkout URL rows: %w", err)
	}
	if affected != 1 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ActivateBillingOrder(
	ctx context.Context,
	orderID, providerTradeID string,
	paidAt time.Time,
) (model.BillingOrder, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("begin billing activation: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if err := activateBillingOrderTx(ctx, tx, orderID, providerTradeID, paidAt); err != nil {
		return model.BillingOrder{}, err
	}
	if err := tx.Commit(); err != nil {
		return model.BillingOrder{}, fmt.Errorf("commit billing activation: %w", err)
	}
	return s.GetBillingOrder(ctx, orderID)
}

func (s *Store) GetBillingOrder(
	ctx context.Context,
	orderID string,
) (model.BillingOrder, error) {
	var item model.BillingOrder
	var paidAt sql.NullTime
	err := s.db.QueryRowContext(ctx, `
		SELECT id, family_id, plan_code, billing_months, amount_cents, currency,
		       provider, COALESCE(provider_order_id, ''), status,
		       COALESCE(checkout_url, ''), paid_at, created_at, updated_at
		FROM billing_orders WHERE id = ? LIMIT 1`, orderID,
	).Scan(
		&item.ID, &item.FamilyID, &item.PlanCode, &item.BillingMonths,
		&item.AmountCents, &item.Currency, &item.Provider,
		&item.ProviderOrderID, &item.Status, &item.CheckoutURL,
		&paidAt, &item.CreatedAt, &item.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return model.BillingOrder{}, ErrNotFound
	}
	if err != nil {
		return model.BillingOrder{}, fmt.Errorf("load billing order: %w", err)
	}
	if paidAt.Valid {
		value := paidAt.Time.UTC()
		item.PaidAt = &value
	}
	return item, nil
}

func (s *Store) ProcessBillingEvent(
	ctx context.Context,
	input BillingEventInput,
) (duplicate bool, err error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return false, fmt.Errorf("begin billing event: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.ExecContext(ctx, `
		INSERT INTO billing_events
			(provider, event_id, event_type, order_id, provider_trade_id,
			 amount_cents, payload)
		VALUES (?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), ?, ?)`,
		input.Provider, input.EventID, input.EventType, input.OrderID,
		input.ProviderTradeID, input.AmountCents, string(input.Payload),
	)
	if isDuplicateError(err) {
		return true, nil
	}
	if err != nil {
		return false, fmt.Errorf("record billing event: %w", err)
	}

	if input.OrderID == "" {
		return false, errors.New("billing event has no order id")
	}
	var (
		orderProvider string
		orderAmount   int
		orderStatus   string
	)
	err = tx.QueryRowContext(ctx, `
		SELECT provider, amount_cents, status
		FROM billing_orders WHERE id = ? FOR UPDATE`, input.OrderID,
	).Scan(&orderProvider, &orderAmount, &orderStatus)
	if errors.Is(err, sql.ErrNoRows) {
		return false, ErrNotFound
	}
	if err != nil {
		return false, fmt.Errorf("lock billing order: %w", err)
	}
	if orderProvider != input.Provider {
		return false, ErrConflict
	}
	if input.AmountCents > 0 && input.AmountCents != orderAmount {
		return false, ErrConflict
	}

	now := time.Now().UTC()
	switch input.EventType {
	case "paid":
		if orderStatus == "paid" {
			break
		}
		if orderStatus != "pending" {
			return false, ErrConflict
		}
		if err := activateBillingOrderTx(
			ctx, tx, input.OrderID, input.ProviderTradeID, now,
		); err != nil {
			return false, err
		}
	case "failed", "cancelled", "refunded":
		_, err = tx.ExecContext(ctx, `
			UPDATE billing_orders
			SET status = ?, provider_order_id = COALESCE(NULLIF(?, ''), provider_order_id)
			WHERE id = ?`, input.EventType, input.ProviderTradeID, input.OrderID)
		if err != nil {
			return false, fmt.Errorf("update billing order event: %w", err)
		}
		if input.EventType == "refunded" {
			_, err = tx.ExecContext(ctx, `
				UPDATE family_subscriptions
				SET status = 'cancelled'
				WHERE source_order_id = ? AND plan_code <> 'free'`, input.OrderID)
			if err != nil {
				return false, fmt.Errorf("cancel refunded subscription: %w", err)
			}
		}
	default:
		return false, fmt.Errorf("unsupported billing event type %q", input.EventType)
	}

	if err := tx.Commit(); err != nil {
		return false, fmt.Errorf("commit billing event: %w", err)
	}
	return false, nil
}

func activateBillingOrderTx(
	ctx context.Context,
	tx *sql.Tx,
	orderID, providerTradeID string,
	paidAt time.Time,
) error {
	var (
		familyID      string
		planCode      string
		billingMonths int
		status        string
	)
	err := tx.QueryRowContext(ctx, `
		SELECT family_id, plan_code, billing_months, status
		FROM billing_orders WHERE id = ? FOR UPDATE`, orderID,
	).Scan(&familyID, &planCode, &billingMonths, &status)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("lock billing order: %w", err)
	}
	if status == "paid" {
		return nil
	}
	if status != "pending" {
		return ErrConflict
	}

	var currentPlan string
	var currentExpiry sql.NullTime
	err = tx.QueryRowContext(ctx, `
		SELECT plan_code, expires_at
		FROM family_subscriptions
		WHERE family_id = ? FOR UPDATE`, familyID,
	).Scan(&currentPlan, &currentExpiry)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("lock family subscription: %w", err)
	}

	start := paidAt.UTC()
	if currentPlan == planCode && currentExpiry.Valid && currentExpiry.Time.After(start) {
		start = currentExpiry.Time.UTC()
	}
	expiresAt := start.AddDate(0, billingMonths, 0)
	_, err = tx.ExecContext(ctx, `
		INSERT INTO family_subscriptions
			(family_id, plan_code, status, started_at, expires_at, source_order_id)
		VALUES (?, ?, 'active', ?, ?, ?)
		ON DUPLICATE KEY UPDATE
			plan_code = VALUES(plan_code),
			status = 'active',
			started_at = VALUES(started_at),
			expires_at = VALUES(expires_at),
			source_order_id = VALUES(source_order_id)`,
		familyID, planCode, paidAt.UTC(), expiresAt, orderID,
	)
	if err != nil {
		return fmt.Errorf("activate family subscription: %w", err)
	}
	_, err = tx.ExecContext(ctx, `
		UPDATE billing_orders
		SET status = 'paid', provider_order_id = COALESCE(NULLIF(?, ''), provider_order_id),
		    paid_at = ?
		WHERE id = ?`, providerTradeID, paidAt.UTC(), orderID)
	if err != nil {
		return fmt.Errorf("mark billing order paid: %w", err)
	}
	return nil
}
