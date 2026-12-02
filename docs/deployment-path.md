# Deployment path

Unit 3 builds its infrastructure on AWS: Terraform for infrastructure as
code, GitHub Actions for the pipeline, EKS for orchestration, Argo CD for
GitOps. This project is scoped to local execution, so none of that is here.

This document exists so the gap is a documented decision rather than a
silence. For each piece of the book's infrastructure: what BiteBasket uses
instead, and what would change if it were deployed.

The honest summary: the **application** is deployment-ready — twelve-factor
configuration, stateless services, health probes, one image per service. The
**infrastructure** is not, and deliberately so.

---

## Immutable infrastructure

This one is already followed, and it is a principle rather than a tool.

A container is never changed in place. A change means a rebuilt image and a
replaced container; nothing is ever installed into a running one. No service
writes to its own filesystem except the notification service's SQLite file,
which is on a named volume rather than in the image.

`make rebuild` is `docker compose build --no-cache`: destroy and recreate,
which is the principle exactly.

Configuration drift is prevented by the same mechanism. Every environment
comes from the same images and the same `.env` file, and `.env.example` is
the single declaration of every tunable value. There is no step anywhere in
the project that says "then edit the config on the server".

---

## Infrastructure as code

**What the book uses:** Terraform, in HCL, with four building blocks —
providers, resources, input variables and outputs — and state stored in a
versioned S3 bucket.

**What BiteBasket uses:** `docker-compose.yml` and
`infrastructure/postgres/init.sql`. Together they declare nine containers,
one network, three volumes, five database logins and five databases, in
version control, with no manual console steps. That is infrastructure as
code; it is simply a smaller target.

### Terraform

The four building blocks map cleanly, which is the useful part of the
comparison:

| Terraform | BiteBasket equivalent |
|---|---|
| **Provider** (`aws`) | The Docker Engine itself — the thing Compose talks to |
| **Resource** (`aws_instance`, `aws_eks_cluster`) | A `services:` entry, a `networks:` entry, a `volumes:` entry |
| **Input variable** | A `${VAR:-default}` substitution, declared in `.env.example` |
| **Output** | A published port, and the `make urls` target that prints them |
| **State file in S3** | Docker's own state. Compose reconciles against what is running, so there is no separate state file to store or lock |
| **`terraform plan`** | `docker compose build` — nothing is started |
| **`terraform apply`** | `docker compose up` |
| **`terraform destroy`** | `make clean` (`docker compose down -v`) |
| **`terraform validate`** | `docker compose config --quiet`, which runs in CI |
| **Modules, encapsulation, DRY** | The `x-service-common` and `x-service-env` YAML anchors, which hold the shared service definition once instead of nine times |

**If this were deployed**, Terraform would own what Compose cannot: a VPC,
subnets, an EKS cluster, managed PostgreSQL, a managed broker and DNS. The
container definitions themselves would move to Kubernetes manifests, not to
Terraform.

---

## Network

**What the book uses:** a VPC with four subnets across two availability
zones — two public, two private. Public subnets reach the internet through
an internet gateway; private subnets reach out through NAT gateways and
accept no inbound internet traffic. Load balancers go in the public subnets;
the microservice containers run in the private ones.

**What BiteBasket uses:** one Docker bridge network, `bitebasket`. Every
container resolves every other by its service name, which is why
`http://restaurant-service:8002` works from inside the network and not from
a browser.

The divergence is that every service also publishes its port on localhost,
so each service's Swagger page can be opened during an evaluation. That is a
demonstration decision with a stated trade-off
([ADR-0010](adr/0010-publish-every-service-port-for-demonstration.md)), and
it is why authorisation is enforced inside each service rather than only at
the gateway.

**If this were deployed**, only the gateway would be reachable. The six
services would sit in private subnets with no inbound route, `/docs` would
be disabled or served internally, and the gateway would sit behind a load
balancer in a public subnet.

---

## CI/CD

**What the book uses:** GitHub Actions, triggered by a pushed `v*` tag,
running `fmt → init → validate → plan → apply` on an `ubuntu-latest`
runner, with AWS credentials injected from GitHub Secrets and the kubeconfig
uploaded as an artifact.

**What BiteBasket uses:** `.github/workflows/ci.yml` — the same tool, the
same stage structure, and no deploy stage.

| The book's stage | Its purpose | BiteBasket |
|---|---|---|
| `terraform fmt -check` | formatting | `ruff format --check`, `eslint` |
| `terraform init` | fetch providers, wire the backend | `npm ci`, `pip install -r tests/requirements.txt` |
| `terraform validate` | is the configuration valid | `ruff check`, `tsc -b`, `docker compose config` |
| `terraform plan` | preview without changing anything | `docker compose build` — every image builds, nothing starts |
| `terraform apply` | make the change | `docker compose up -d`, then the acceptance suite against the running system |
| `upload-artifact: kubeconfig` | hand the cluster to `kubectl` | not applicable |

The last row is the substitution that matters. The book's `apply` provisions
infrastructure; this pipeline brings the entire nine-container system up
inside the runner, waits for the gateway to report all six services ready,
and runs the end-to-end tests against it. A change that breaks order
confirmation, the saga's compensations or the notification projection fails
there in about four minutes.

Those stages are also the **types of infrastructure testing** the exam asks
about: formatting, validity, a preview before changing anything, and
verification after.

### Secrets

The pipeline needs none, and that is deliberate: it can be forked and run
by anybody. Every value comes from `.env.example`, which contains only local
development defaults.

**If this were deployed**, the secrets would be exactly the ones Unit 3
names — `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` — stored as GitHub
Secrets and injected at run time so they never enter the repository.
`JWT_SECRET` would join them, since the committed value is explicitly a
development one, and the five database passwords would move to a secret
manager.

---

## Kubernetes

**What the book uses:** Amazon EKS, a managed Kubernetes service, so AWS
runs the control plane. A cluster has two parts: the **control plane** (the
Kubernetes system software, managed) and a **node group** (the VMs that
actually run the containers).

**What BiteBasket uses:** Docker Compose, which provides some of what
Kubernetes does and not the rest.

| Capability | Compose | Kubernetes |
|---|---|---|
| Start containers in dependency order | yes, `depends_on` with `condition: service_healthy` | yes, with readiness gates |
| Health checks | yes, `HEALTHCHECK` plus Compose conditions | yes, liveness and readiness probes — the distinction this project already implements |
| Restart a failed container | yes, `restart: unless-stopped` | yes, and reschedules onto another node |
| Service discovery | yes, by service name | yes, by DNS |
| Horizontal scaling | no, in practice | yes |
| Rolling deployment with no downtime | no | yes |
| Multiple nodes, surviving a node failure | no | yes |
| Resource limits and requests | partly | yes |

The project does not use local Kubernetes, and Unit 4 gives the reason
better than this document could: avoid it unless you must, because it shines
at orchestrating a *fleet* of containers — production, pre-production,
staging, performance testing — and that is rarely what a development laptop
needs. Minikube, k3s and MicroK8s exist for when it is; this project is not
that case.

**If this were deployed**, each service would need a `Deployment` (replicas,
resource limits, the two probes it already serves), a `Service` for
discovery, a `ConfigMap` for its non-secret configuration, a `Secret` for
its database URL and the JWT key, and one `Ingress` routing to the gateway
alone. PostgreSQL and RabbitMQ would become managed services rather than
pods, because running a database in Kubernetes is a specialist job.

One thing worth noting: **the services need no code changes for this.** They
already read every address from the environment, already expose separate
liveness and readiness endpoints, already run as non-root, and already keep
no local state. That is what twelve-factor configuration buys.

---

## GitOps

**What the book uses:** Argo CD, which treats a Git repository as the single
source of truth for what should be deployed and continuously syncs the
cluster to match it — a declarative deployment model. The manifests live in
a **deployment monorepo**.

**What BiteBasket has:** structurally, that monorepo already. Every
service's deployment definition lives in one versioned place,
`docker-compose.yml`, and the repository is the source of truth for what the
system consists of. What is missing is the controller that reconciles a
cluster against it: `docker compose up` is a push, run by a human, not a
pull loop run by an agent.

**If this were deployed**, the Kubernetes manifests would live in
`deploy/` in this repository, Argo CD would watch that directory, and a
merge to `main` would be the deployment. The improvement over a push is
visibility: Argo CD shows what is actually running versus what Git says
should be, and reverting a bad release becomes reverting a commit.

---

## Verifying the environment

The book verifies with `kubectl get nodes` and `kubectl get pods -n argocd`.
The local equivalents:

```bash
docker compose ps        # every container and its health status
make health              # all six readiness probes, through the gateway
```

and the Service Monitor page at `/admin/services`, which probes all six
services live and shows response times and database connectivity. That is
the richest of the three, and it exists because an evaluator should be able
to see independence rather than be told about it.

---

## Cleaning up

```bash
make stop     # stop the containers, keep the data
make clean    # docker compose down -v — containers and volumes both go
```

The book's `terraform destroy -auto-approve` removes cloud resources in
reverse dependency order to stop AWS charges. Nothing here costs money, but
`make clean` is the same idea, and it is the right thing to run before
demonstrating a cold start — which is the thing most worth testing before an
evaluation.
