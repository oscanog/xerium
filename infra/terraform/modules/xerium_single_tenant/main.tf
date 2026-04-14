terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

locals {
  name_prefix       = "${var.service_name}-${var.environment}"
  network_name      = "${local.name_prefix}-vpc"
  subnet_name       = "${local.name_prefix}-subnet"
  connector_name    = "${local.name_prefix}-connector"
  sql_instance_name = substr("${var.service_name}-${var.environment}-pg", 0, 98)
  service_labels = merge(
    {
      environment = var.environment
      managed_by  = "terraform"
      service     = var.service_name
    },
    var.labels,
  )
}

resource "google_project_service" "apis" {
  for_each = toset([
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "compute.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "servicenetworking.googleapis.com",
    "sqladmin.googleapis.com",
    "vpcaccess.googleapis.com",
  ])

  project            = var.project_id
  service            = each.key
  disable_on_destroy = false
}

resource "google_compute_network" "main" {
  project                 = var.project_id
  name                    = local.network_name
  auto_create_subnetworks = false
  depends_on              = [google_project_service.apis]
}

resource "google_compute_subnetwork" "app" {
  project       = var.project_id
  name          = local.subnet_name
  ip_cidr_range = var.subnet_cidr
  region        = var.region
  network       = google_compute_network.main.id

  private_ip_google_access = true
}

resource "google_compute_global_address" "private_service_range" {
  project       = var.project_id
  name          = "${local.name_prefix}-private-service-range"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.main.id
}

resource "google_service_networking_connection" "private_vpc" {
  network                 = google_compute_network.main.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_service_range.name]

  depends_on = [google_project_service.apis]
}

resource "google_vpc_access_connector" "run" {
  project       = var.project_id
  name          = local.connector_name
  region        = var.region
  network       = google_compute_network.main.name
  ip_cidr_range = var.connector_cidr
  min_instances = var.connector_min_instances
  max_instances = var.connector_max_instances
}

resource "random_password" "db_password" {
  length           = 32
  special          = true
  override_special = "_%@"
}

resource "random_password" "session_secret" {
  length  = 64
  special = false
}

resource "google_secret_manager_secret" "db_password" {
  project   = var.project_id
  secret_id = "${local.name_prefix}-db-password"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "db_password" {
  secret      = google_secret_manager_secret.db_password.id
  secret_data = random_password.db_password.result
}

resource "google_secret_manager_secret" "session_secret" {
  project   = var.project_id
  secret_id = "${local.name_prefix}-session-secret"

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "session_secret" {
  secret      = google_secret_manager_secret.session_secret.id
  secret_data = random_password.session_secret.result
}

resource "google_service_account" "runtime" {
  project      = var.project_id
  account_id   = substr(replace("${local.name_prefix}-runtime", "_", "-"), 0, 30)
  display_name = "XERIUM ${upper(var.environment)} runtime"
}

resource "google_project_iam_member" "runtime_cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_project_iam_member" "runtime_logging" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_project_iam_member" "runtime_metrics" {
  project = var.project_id
  role    = "roles/monitoring.metricWriter"
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_project_iam_member" "runtime_vpcaccess" {
  project = var.project_id
  role    = "roles/vpcaccess.user"
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_secret_manager_secret_iam_member" "runtime_db_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.db_password.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_secret_manager_secret_iam_member" "runtime_session_secret" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.session_secret.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_sql_database_instance" "primary" {
  project             = var.project_id
  name                = local.sql_instance_name
  database_version    = "POSTGRES_16"
  region              = var.region
  deletion_protection = var.sql_deletion_protection

  settings {
    tier                        = var.sql_tier
    availability_type           = var.sql_availability_type
    disk_type                   = var.sql_disk_type
    disk_size                   = var.sql_disk_size_gb
    disk_autoresize             = true
    activation_policy           = "ALWAYS"
    deletion_protection_enabled = var.sql_deletion_protection

    user_labels = local.service_labels

    backup_configuration {
      enabled                        = true
      start_time                     = var.backup_start_time
      point_in_time_recovery_enabled = var.enable_point_in_time_recovery
      transaction_log_retention_days = var.transaction_log_retention_days
      backup_retention_settings {
        retained_backups = var.backup_retained_backups
      }
    }

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.main.id
    }

    insights_config {
      query_insights_enabled  = true
      query_string_length     = 1024
      record_application_tags = true
      record_client_address   = false
    }

    database_flags {
      name  = "max_connections"
      value = tostring(var.sql_max_connections)
    }
  }

  depends_on = [google_service_networking_connection.private_vpc]
}

resource "google_sql_database" "app" {
  project  = var.project_id
  name     = var.db_name
  instance = google_sql_database_instance.primary.name
}

resource "google_sql_user" "app" {
  project  = var.project_id
  instance = google_sql_database_instance.primary.name
  name     = var.db_user
  password = random_password.db_password.result
}

resource "google_cloud_run_v2_service" "app" {
  project  = var.project_id
  name     = "${local.name_prefix}-api"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"

  labels = local.service_labels

  template {
    service_account                  = google_service_account.runtime.email
    timeout                          = "${var.request_timeout_seconds}s"
    max_instance_request_concurrency = var.app_concurrency

    labels = local.service_labels

    scaling {
      min_instance_count = var.min_instance_count
      max_instance_count = var.max_instance_count
    }

    vpc_access {
      connector = google_vpc_access_connector.run.id
      egress    = "PRIVATE_RANGES_ONLY"
    }

    containers {
      name  = "app"
      image = var.app_image

      ports {
        container_port = 3000
      }

      resources {
        limits = {
          cpu    = var.app_cpu
          memory = var.app_memory
        }
      }

      env {
        name  = "PORT"
        value = "3000"
      }

      env {
        name  = "POSTGRES_HOST"
        value = "127.0.0.1"
      }

      env {
        name  = "POSTGRES_PORT"
        value = "6432"
      }

      env {
        name  = "POSTGRES_DB"
        value = google_sql_database.app.name
      }

      env {
        name  = "POSTGRES_USER"
        value = google_sql_user.app.name
      }

      env {
        name = "POSTGRES_PASSWORD"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.db_password.secret_id
            version = "latest"
          }
        }
      }

      env {
        name  = "SYNC_POLL_MS"
        value = tostring(var.sync_poll_ms)
      }

      startup_probe {
        failure_threshold = 30
        timeout_seconds   = 2
        period_seconds    = 2
        tcp_socket {
          port = 3000
        }
      }

      liveness_probe {
        failure_threshold = 3
        timeout_seconds   = 5
        period_seconds    = 10
        http_get {
          path = "/health"
          port = 3000
        }
      }
    }

    containers {
      name  = "pgbouncer"
      image = var.pgbouncer_image

      resources {
        limits = {
          cpu    = var.pgbouncer_cpu
          memory = var.pgbouncer_memory
        }
      }

      env {
        name  = "DB_HOST"
        value = "127.0.0.1"
      }

      env {
        name  = "DB_PORT"
        value = "5432"
      }

      env {
        name  = "DB_NAME"
        value = google_sql_database.app.name
      }

      env {
        name  = "DB_USER"
        value = google_sql_user.app.name
      }

      env {
        name = "DB_PASSWORD"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.db_password.secret_id
            version = "latest"
          }
        }
      }

      env {
        name  = "POOL_MODE"
        value = var.pgbouncer_pool_mode
      }

      env {
        name  = "MAX_CLIENT_CONN"
        value = tostring(var.pgbouncer_max_client_conn)
      }

      env {
        name  = "DEFAULT_POOL_SIZE"
        value = tostring(var.pgbouncer_default_pool_size)
      }

      env {
        name  = "AUTH_TYPE"
        value = "md5"
      }
    }

    containers {
      name  = "cloud-sql-proxy"
      image = var.cloud_sql_proxy_image
      args = [
        "--private-ip",
        "--address=0.0.0.0",
        "--port=5432",
        google_sql_database_instance.primary.connection_name,
      ]

      resources {
        limits = {
          cpu    = var.proxy_cpu
          memory = var.proxy_memory
        }
      }
    }
  }

  depends_on = [
    google_project_iam_member.runtime_cloudsql,
    google_project_iam_member.runtime_logging,
    google_project_iam_member.runtime_metrics,
    google_project_iam_member.runtime_vpcaccess,
    google_secret_manager_secret_iam_member.runtime_db_secret,
  ]
}

