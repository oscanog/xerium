provider "google" {
  project = var.project_id
  region  = var.region
}

module "xerium" {
  source = "../../modules/xerium_single_tenant"

  project_id            = var.project_id
  region                = var.region
  environment           = "stage"
  app_image             = var.app_image
  subnet_cidr           = "10.20.0.0/24"
  connector_cidr        = "10.20.8.0/28"
  sql_tier              = "db-custom-2-7680"
  sql_disk_size_gb      = 50
  sql_availability_type = "ZONAL"
  min_instance_count    = 1
  max_instance_count    = 5
  app_cpu               = "2"
  app_memory            = "2Gi"
  labels = {
    phase = "phase7"
  }
}

