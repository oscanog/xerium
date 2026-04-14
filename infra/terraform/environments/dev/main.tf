provider "google" {
  project = var.project_id
  region  = var.region
}

module "xerium" {
  source = "../../modules/xerium_single_tenant"

  project_id            = var.project_id
  region                = var.region
  environment           = "dev"
  app_image             = var.app_image
  subnet_cidr           = "10.10.0.0/24"
  connector_cidr        = "10.10.8.0/28"
  sql_tier              = "db-custom-1-3840"
  sql_disk_size_gb      = 20
  sql_availability_type = "ZONAL"
  min_instance_count    = 0
  max_instance_count    = 3
  app_cpu               = "2"
  app_memory            = "1Gi"
  labels = {
    phase = "phase7"
  }
}

