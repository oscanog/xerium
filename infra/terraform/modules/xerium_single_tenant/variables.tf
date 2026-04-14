variable "project_id" {
  description = "GCP project id."
  type        = string
}

variable "region" {
  description = "Primary region for app, connector, and database."
  type        = string
}

variable "environment" {
  description = "Environment slug: dev, stage, prod."
  type        = string
}

variable "service_name" {
  description = "Logical service prefix."
  type        = string
  default     = "xerium"
}

variable "app_image" {
  description = "Immutable container image digest for Bun app."
  type        = string
}

variable "labels" {
  description = "Extra labels for infra resources."
  type        = map(string)
  default     = {}
}

variable "subnet_cidr" {
  description = "Primary app subnet."
  type        = string
}

variable "connector_cidr" {
  description = "Dedicated VPC connector CIDR."
  type        = string
}

variable "connector_min_instances" {
  type    = number
  default = 2
}

variable "connector_max_instances" {
  type    = number
  default = 3
}

variable "db_name" {
  type    = string
  default = "xerium"
}

variable "db_user" {
  type    = string
  default = "xerium"
}

variable "sql_tier" {
  type    = string
  default = "db-custom-1-3840"
}

variable "sql_availability_type" {
  type    = string
  default = "ZONAL"
}

variable "sql_disk_type" {
  type    = string
  default = "PD_SSD"
}

variable "sql_disk_size_gb" {
  type    = number
  default = 20
}

variable "sql_max_connections" {
  type    = number
  default = 200
}

variable "sql_deletion_protection" {
  type    = bool
  default = true
}

variable "enable_point_in_time_recovery" {
  type    = bool
  default = true
}

variable "transaction_log_retention_days" {
  type    = number
  default = 7
}

variable "backup_retained_backups" {
  type    = number
  default = 7
}

variable "backup_start_time" {
  type    = string
  default = "03:00"
}

variable "min_instance_count" {
  type    = number
  default = 0
}

variable "max_instance_count" {
  type    = number
  default = 10
}

variable "app_concurrency" {
  type    = number
  default = 40
}

variable "request_timeout_seconds" {
  type    = number
  default = 300
}

variable "app_cpu" {
  type    = string
  default = "2"
}

variable "app_memory" {
  type    = string
  default = "1Gi"
}

variable "pgbouncer_image" {
  type    = string
  default = "edoburu/pgbouncer:latest"
}

variable "pgbouncer_pool_mode" {
  type    = string
  default = "transaction"
}

variable "pgbouncer_max_client_conn" {
  type    = number
  default = 1000
}

variable "pgbouncer_default_pool_size" {
  type    = number
  default = 20
}

variable "pgbouncer_cpu" {
  type    = string
  default = "1"
}

variable "pgbouncer_memory" {
  type    = string
  default = "512Mi"
}

variable "cloud_sql_proxy_image" {
  type    = string
  default = "gcr.io/cloud-sql-connectors/cloud-sql-proxy:2.18.2"
}

variable "proxy_cpu" {
  type    = string
  default = "1"
}

variable "proxy_memory" {
  type    = string
  default = "256Mi"
}

variable "sync_poll_ms" {
  type    = number
  default = 250
}

