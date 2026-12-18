-- +goose Up
CREATE TABLE platform_admin_events (
    id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    actor_user_id   CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    action          VARCHAR(80) NOT NULL,
    target_type     VARCHAR(40) NOT NULL,
    target_id       VARCHAR(80) NOT NULL,
    detail          JSON NULL,
    ip              VARCHAR(45) NULL,
    user_agent      VARCHAR(512) NULL,
    trace_id        VARCHAR(128) NULL,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY ix_platform_admin_events_time (created_at DESC),
    KEY ix_platform_admin_events_target (target_type, target_id, created_at DESC),
    CONSTRAINT fk_platform_admin_events_actor
        FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_platform_admin_events_action
        CHECK (CHAR_LENGTH(action) BETWEEN 1 AND 80),
    CONSTRAINT chk_platform_admin_events_target
        CHECK (CHAR_LENGTH(target_type) BETWEEN 1 AND 40
               AND CHAR_LENGTH(target_id) BETWEEN 1 AND 80),
    CONSTRAINT chk_platform_admin_events_trace
        CHECK (trace_id IS NULL OR CHAR_LENGTH(trace_id) <= 128)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='平台运营操作审计；与家族业务审计分开';

-- +goose Down
DROP TABLE IF EXISTS platform_admin_events;
