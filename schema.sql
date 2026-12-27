CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL,
    adapter text NOT NULL,
    tool_name text NOT NULL,
    request_fingerprint text NOT NULL,
    idempotency_key text NOT NULL UNIQUE,
    status text NOT NULL CHECK (status IN ('pending', 'confirmed', 'unknown', 'failed', 'superseded')),
    vendor_order_id text,
    cart_key text,
    amount_inr integer,
    payment_state text CHECK (
        payment_state IS NULL
        OR payment_state IN ('not_needed', 'created', 'pending', 'paid', 'abandoned', 'failed')
    ),
    check_count integer NOT NULL DEFAULT 0,
    needs_human boolean NOT NULL DEFAULT false,
    last_response jsonb,
    failure_reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_actions_active_intent
    ON actions (user_id, adapter, tool_name, request_fingerprint)
    WHERE status IN ('pending', 'unknown', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_actions_settler_queue
    ON actions (status, needs_human, updated_at)
    WHERE status = 'unknown' AND needs_human = false;

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id text PRIMARY KEY,
    user_id text NOT NULL,
    access_token_enc text NOT NULL,
    refresh_token_enc text,
    token_expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id
    ON user_sessions (user_id);

CREATE TABLE IF NOT EXISTS oauth_clients (
    provider text NOT NULL,
    redirect_uri text NOT NULL,
    client_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider, redirect_uri)
);
