provider "google" {
  project = var.project_id
  region  = var.region
}

module "xerium" {
  source = "../../modules/xerium_single_tenant"

  project_id                     = var.project_id
  region                         = var.region
  environment                    = "prod"
  app_image                      = var.app_image
  subnet_cidr                    = "10.30.0.0/24"
  connector_cidr                 = "10.30.8.0/28"
  sql_tier                       = "db-custom-2-7680"
  sql_disk_size_gb               = 100
  sql_availability_type          = "REGIONAL"
  min_instance_count             = 2
  max_instance_count             = 10
  app_cpu                        = "2"
  app_memory                     = "2Gi"
  transaction_log_retention_days = 7
  backup_retained_backups        = 14
  labels = {
    phase = "phase7"
  }
}

