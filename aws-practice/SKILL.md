---
name: aws-practice
description: Use when configuring ECS blue/green traffic shifts, diagnosing IPv6 Service Connect failures on Fargate, scoping GitHub Actions OIDC roles for AWS, or troubleshooting MFA with aws-vault.
---

# AWS practice

Choose the reference that matches the service boundary or error you are investigating.

| Task or symptom | Reference |
|---|---|
| Shift ECS traffic between target groups or configure CodeDeploy rollback | [ECS blue/green deployments](references/ecs-codedeploy-blue-green.md) |
| An ECS Service Connect alias returns IPv6 and an IPv4-only Fargate task reports a connection error | [Service Connect DNS and IPv6](references/ecs-service-connect-ipv6.md) |
| Restrict which GitHub workflow can assume an IAM role, or scope its Bedrock permissions | [GitHub Actions OIDC and IAM](references/github-oidc-scoped-role.md) |
| Migrate an OIDC subject template used by a reusable workflow | [OIDC subject customization](references/oidc-subjects.md) |
| STS identity succeeds but IAM calls through aws-vault fail under an MFA requirement | [aws-vault and MFA](references/vault-mfa-iam.md) |
