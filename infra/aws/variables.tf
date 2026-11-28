variable "region" {
  type    = string
  default = "ap-south-1"
}
variable "name" {
  type    = string
  default = "agroconnect-staging"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,23}$", var.name))
    error_message = "Use 3–24 lowercase letters, digits and hyphens."
  }
}
variable "vpc_id" {
  type = string
}
variable "public_subnet_ids" {
  type = list(string)
  validation {
    condition     = length(var.public_subnet_ids) >= 2
    error_message = "Provide public subnets in at least two availability zones."
  }
}
variable "private_subnet_ids" {
  type = list(string)
  validation {
    condition     = length(var.private_subnet_ids) >= 2
    error_message = "Provide private subnets in at least two availability zones."
  }
}
variable "certificate_arn" {
  type = string
}
variable "origin" {
  type = string
  validation {
    condition     = can(regex("^https://[a-zA-Z0-9.-]+$", var.origin))
    error_message = "Provide an HTTPS origin without a path."
  }
}
variable "allowed_client_cidrs" {
  type = list(string)
  validation {
    condition     = length(var.allowed_client_cidrs) > 0 && alltrue([for c in var.allowed_client_cidrs : can(cidrnetmask(c)) && c != "0.0.0.0/0"])
    error_message = "Use explicit staging IPv4 CIDRs, not public unrestricted ingress."
  }
}
variable "secret_arn" {
  type = string
  description = "Existing Secrets Manager JSON secret ARN. Do not pass secret values to Terraform."
}
variable "secret_kms_key_arn" {
  type    = string
  default = null
}
variable "app_image_digest" {
  type    = string
  default = ""
}
variable "pricing_image_digest" {
  type    = string
  default = ""
}
variable "enable_service" {
  type    = bool
  default = false
}
variable "desired_count" {
  type    = number
  default = 1
  validation {
    condition     = var.desired_count >= 1 && var.desired_count <= 4 && floor(var.desired_count) == var.desired_count
    error_message = "Staging desired count must be 1–4."
  }
}
