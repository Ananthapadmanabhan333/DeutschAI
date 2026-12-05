output "vpc_id" {
  value = aws_vpc.this.id
}

output "cidr_block" {
  value = aws_vpc.this.cidr_block
}

output "public_subnet_ids" {
  value = [for s in aws_subnet.public : s.id]
}

output "private_subnet_ids" {
  value = [for s in aws_subnet.private : s.id]
}

output "nat_public_ips" {
  description = "Outbound addresses (allowlist these with providers that need it, such as Razorpay webhooks callers or Supabase network restrictions)."
  value       = [for e in aws_eip.nat : e.public_ip]
}
