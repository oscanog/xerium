output "cloud_run_service_name" {
  value = google_cloud_run_v2_service.app.name
}

output "cloud_run_service_uri" {
  value = google_cloud_run_v2_service.app.uri
}

output "runtime_service_account_email" {
  value = google_service_account.runtime.email
}

output "sql_instance_name" {
  value = google_sql_database_instance.primary.name
}

output "sql_connection_name" {
  value = google_sql_database_instance.primary.connection_name
}

output "network_name" {
  value = google_compute_network.main.name
}

output "subnet_name" {
  value = google_compute_subnetwork.app.name
}

output "db_password_secret_id" {
  value = google_secret_manager_secret.db_password.secret_id
}

output "session_secret_id" {
  value = google_secret_manager_secret.session_secret.secret_id
}

