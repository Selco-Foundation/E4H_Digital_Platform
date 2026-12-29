-- One row per installation report submission (SUBMIT_REPORT_A / SUBMIT_REPORT_B). Append-only.
CREATE TABLE IF NOT EXISTS activity_facility_report_version (
    id VARCHAR PRIMARY KEY,
    tenant_id VARCHAR NOT NULL,
    activity_facility_id VARCHAR NOT NULL,
    version INTEGER NOT NULL,
    action VARCHAR NOT NULL,
    submitted_by VARCHAR,
    submitted_at BIGINT NOT NULL,
    process_instance_id VARCHAR,
    report_data JSONB NOT NULL,
    documents JSONB,
    CONSTRAINT uk_activity_facility_report_version UNIQUE (activity_facility_id, version)
);
