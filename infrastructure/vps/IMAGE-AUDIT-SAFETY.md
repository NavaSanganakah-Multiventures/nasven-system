# Read-only rollback image audit safety

This safety note supersedes the remote-check dispatch paragraph in the VPS
README. It applies only to the optional read-only diagnostic workflow.

- The Director must dispatch from main using the exact reviewed main commit
  SHA. The release-check must pass and the protected production environment
  must be approved. The live job rechecks the Director and main revision after
  approval and rejects reruns; use a fresh approved dispatch instead.
- The inspection shares the production-schema concurrency group. Do not queue
  diagnostics alongside pending production work.
- The PR job assembles the reviewed script and runs mock Docker and public-log
  redaction tests without connecting to a host or using credentials.
- Repository Actions logs are public. Only four fixed service-status labels
  may be emitted; remote stdout, stderr, immutable image IDs and other raw
  diagnostics are never printed or uploaded. Use authorized private operator
  access for detailed diagnosis.
- A missing fingerprint, incomplete or malformed result, blocked service or
  connection failure stops the workflow. Confirm the host identity privately
  before a later separately approved dispatch. There is no repair mode.

Passing offline tests does not establish live host identity, image retention,
layer integrity, readiness for rollback or authorization to deploy.
