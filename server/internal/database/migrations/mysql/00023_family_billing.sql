-- +goose Up
CREATE TABLE billing_orders (
    id                  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    family_id           CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_by_user_id  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    plan_code           VARCHAR(32) NOT NULL,
    billing_months      INT UNSIGNED NOT NULL,
    amount_cents        INT UNSIGNED NOT NULL,
    currency            CHAR(3) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL DEFAULT 'CNY',
    provider            VARCHAR(32) NOT NULL,
    provider_order_id   VARCHAR(128) NULL,
    status              VARCHAR(16) NOT NULL DEFAULT 'pending',
    checkout_url        TEXT NULL,
    paid_at             DATETIME(6) NULL,
    created_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY ix_billing_orders_family (family_id, created_at DESC),
    KEY ix_billing_orders_status (status, created_at DESC),
    KEY ix_billing_orders_provider (provider, provider_order_id),
    CONSTRAINT fk_billing_orders_family FOREIGN KEY (family_id) REFERENCES families (id) ON DELETE RESTRICT,
    CONSTRAINT fk_billing_orders_user FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT chk_billing_orders_amount CHECK (amount_cents >= 0),
    CONSTRAINT chk_billing_orders_status CHECK (status IN ('pending', 'paid', 'failed', 'cancelled', 'refunded'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='家族会员订单；金额以分为单位保存';

CREATE TABLE family_subscriptions (
    family_id           CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    plan_code           VARCHAR(32) NOT NULL DEFAULT 'free',
    status              VARCHAR(16) NOT NULL DEFAULT 'active',
    started_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    expires_at          DATETIME(6) NULL,
    source_order_id     CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    updated_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (family_id),
    KEY ix_family_subscriptions_expiry (expires_at),
    CONSTRAINT fk_family_subscriptions_family FOREIGN KEY (family_id) REFERENCES families (id) ON DELETE CASCADE,
    CONSTRAINT fk_family_subscriptions_order FOREIGN KEY (source_order_id) REFERENCES billing_orders (id) ON DELETE SET NULL,
    CONSTRAINT chk_family_subscriptions_status CHECK (status IN ('active', 'expired', 'cancelled')),
    CONSTRAINT chk_family_subscriptions_plan CHECK (plan_code IN ('free', 'plus', 'pro'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='家族当前会员权益；普通成员共享族长购买的家族权益';

CREATE TABLE billing_events (
    id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    provider            VARCHAR(32) NOT NULL,
    event_id            VARCHAR(128) NOT NULL,
    event_type          VARCHAR(32) NOT NULL,
    order_id            CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    provider_trade_id   VARCHAR(128) NULL,
    amount_cents        INT UNSIGNED NULL,
    payload             JSON NULL,
    created_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_billing_events_provider_event (provider, event_id),
    KEY ix_billing_events_order (order_id, created_at DESC),
    CONSTRAINT fk_billing_events_order FOREIGN KEY (order_id) REFERENCES billing_orders (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='支付回调原始事件；按 provider + event_id 幂等';

-- +goose Down
DROP TABLE IF EXISTS billing_events;
DROP TABLE IF EXISTS family_subscriptions;
DROP TABLE IF EXISTS billing_orders;
