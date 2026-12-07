# Building Microservices and a CI/CD Pipeline with AWS

Arya Raditya Ardana\
24/536660/TK/59543\
Cloud Computing Final Project


A monolithic Node.js supplier directory (use case: Lab Equipment Supplier Directory) split into two Docker microservices and deployed on Amazon ECS Fargate behind an Application Load Balancer, with blue/green CI/CD through CodePipeline and CodeDeploy. Track B – Containers.

## Architecture

![Architecture](docs/architecture.png)

- **customer** : read-only supplier list (`/`, `/suppliers`), port 8080
- **employee** : full CRUD under `/admin/*`, port 8080, restricted to the admin IP at the ALB
- Both services share Amazon RDS MySQL `supplierdb` (database `COFFEE`, table `suppliers`)
- ALB `microservicesLB`: HTTP:80 production, HTTP:8080 test; `/admin/*` routes to employee
- CI/CD: CodeCommit + ECR → CodePipeline → CodeDeploy (blue/green, ECSAllAtOnce)

## Repository structure

| Branch / path | Contents |
| --- | --- |
| dev: README.md | This file |
| dev: docs/ | architecture.png, architecture.drawio, cost-estimate.pdf |
| dev: customer/ | Read-only microservice + Dockerfile |
| dev: employee/ | CRUD microservice under /admin + Dockerfile |
| deployment: taskdef-\*.json | ECS Fargate task definitions (IMAGE1_NAME placeholder) |
| deployment: appspec-\*.yaml | CodeDeploy AppSpec files |
| deployment: create-\*-tg-two.json | ECS service definitions |
| deployment: dg-\*.json | CodeDeploy deployment group configs |

## CRUD endpoints

| Operation | Method and path | Service |
| --- | --- | --- |
| Create | POST /admin/supplier-add | employee |
| Read | GET /admin/suppliers, GET /admin/supplier-update/:id | employee |
| Update | POST /admin/supplier-update | employee |
| Delete | POST /admin/supplier-remove/:id | employee |
| Read (public) | GET /suppliers | customer |

## Configuration

Database settings are read from environment variables only, so no credentials are stored in Git:

| Variable | Description |
| --- | --- |
| `APP_DB_HOST` | RDS endpoint of `supplierdb` |
| `APP_DB_USER` | Database user |
| `APP_DB_PASSWORD` | Database password |
| `APP_DB_NAME` | Database name (default `COFFEE`) |

In ECS these are set in the `environment` section of each task definition.

## Run locally (Docker)

```bash
cd customer && docker build -t customer .
docker run -d --name customer_1 -p 8080:8080 \
  -e APP_DB_HOST=<rds-endpoint> -e APP_DB_USER=<user> -e APP_DB_PASSWORD=<password> customer

cd ../employee && docker build -t employee .
docker run -d --name employee_1 -p 8081:8080 \
  -e APP_DB_HOST=<rds-endpoint> -e APP_DB_USER=<user> -e APP_DB_PASSWORD=<password> employee
```

## Deployment plan

1. Build and test each image in Cloud9.
2. Tag and push images to ECR repositories `customer` and `employee`.
3. Register task definitions; create ECS services with the CODE_DEPLOY controller.
4. Create 4 target groups and `microservicesLB` with listeners 80/8080 and `/admin/*` rules.
5. Create CodeDeploy application `microservices` with two blue/green deployment groups.
6. Create pipelines `update-customer-microservice` and `update-employee-microservice` (source: CodeCommit `deployment` + ECR image; deploy: ECS Blue/Green).
7. Release by pushing a new image to ECR or committing to `deployment`.

## Deployed AWS services (as built)

| Service | Resource | Purpose |
| --- | --- | --- |
| Amazon VPC | `LabVPC`, Public Subnet 1/2, private DB subnets | Network for all resources |
| Elastic Load Balancing | `microservicesLB` (ALB), 4 target groups | Path routing, blue/green traffic shift |
| Amazon ECS (Fargate) | cluster `microservices-serverlesscluster`, services `customer-microservice`, `employee-microservice` | Runs the two containers |
| Amazon ECR | repositories `customer`, `employee` | Docker images |
| Amazon RDS for MySQL | `supplierdb` (db.t3.micro, not public) | Persistent supplier data |
| AWS CodeCommit | `microservices`, `deployment` | Source and deployment files |
| AWS CodePipeline + CodeDeploy | 2 pipelines, application `microservices` | Automated blue/green releases |
| Amazon CloudWatch Logs | log group `awslogs-capstone` | Container logs |
| AWS Cloud9 | `MicroservicesIDE` | Build and test environment |
| IAM | `PipelineRole`, `DeployRole` | Service permissions |

## Testing

- **API / CRUD:** create, read, update and delete through `/admin/*` on the ALB; changes appear on the customer page.
- **Security:** `/admin/*` only answers the admin source IP; other IPs get 404. RDS is not publicly accessible.
- **Failure/recovery:** a running customer task was stopped manually; ECS started a replacement task and the service returned to a steady state in about one minute.
- **Persistence:** a test record was added, the employee task was restarted, and the record was still there (stored in RDS, not in the container).
- **Observability:** application logs are in CloudWatch Logs (`awslogs-capstone`).

## Cleanup

To stop billable resources after a session:

1. ECS → `microservices-serverlesscluster` → update `customer-microservice` and `employee-microservice` to **0 desired tasks**.
2. End the Learner Lab session (RDS and Cloud9 are stopped with the lab).

To remove everything completely, delete in this order: CodePipeline pipelines → CodeDeploy application → ECS services and cluster → ALB, listeners and target groups → ECR repositories → RDS `supplierdb` → Cloud9 environment → CodeCommit repositories.

To bring the app back: start the lab, set both services to 1 desired task, and update the `/admin/*` rule source IP if your IP has changed.

## Cost estimate

About 86.44 USD per month, 1,037.28 USD per 12 months in us-east-1. Details: `docs/cost-estimate.pdf` and the [AWS Pricing Calculator estimate](https://calculator.aws/#/estimate?id=2a5456ea0e4f1adbf5dea6b497cdf9a3b2970b0a).
