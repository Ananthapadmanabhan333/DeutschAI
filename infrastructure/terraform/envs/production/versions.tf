terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # Remote state in S3 with native locking. Configure at init time (docs/DEPLOYMENT.md):
  #   terraform init -backend-config=backend.hcl
  # with bucket, key = "production/terraform.tfstate", region = "ap-south-1", use_lockfile = true,
  # encrypt = true.
  backend "s3" {}
}

provider "aws" {
  region = "ap-south-1"

  default_tags {
    tags = {
      Project     = "deutschai"
      Environment = "production"
    }
  }
}

# CloudFront's WAF and certificate live in us-east-1.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = "deutschai"
      Environment = "production"
    }
  }
}
