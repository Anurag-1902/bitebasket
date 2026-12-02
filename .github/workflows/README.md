# Workflows

`ci.yml` is the project's pipeline. It runs on every push to `main`, every
pull request, and on a pushed `v*` tag.

## Why there is no deploy job

The book's pipeline ends with `terraform apply` against AWS. This project is
scoped to local development and demonstration: there is no cloud account, no
AWS credentials, and nothing to deploy to. Adding a deploy job that cannot
run would make the pipeline a lie.

What the pipeline does instead is the part that actually protects the
project: it brings the entire nine-container system up inside the runner and
runs the end-to-end suite against it. A change that breaks order
confirmation, the saga's compensations or the notification projection fails
here, in about four minutes, rather than in front of an evaluator.

`docs/deployment-path.md` sets out what the missing deploy stage would
contain, and which of the book's pieces each local component maps onto.

## Secrets

None are required. Every value the pipeline needs comes from
`.env.example`, which contains only local development defaults. That is
deliberate: a pipeline that needs no secrets can be forked and run by
anybody, including an evaluator.

If this project were deployed, the secrets would be the ones Unit 3 names:
`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, stored as GitHub Secrets
and injected into the workflow at run time so they never enter the
repository. The `JWT_SECRET` would join them, since the committed default
is explicitly a development value.
