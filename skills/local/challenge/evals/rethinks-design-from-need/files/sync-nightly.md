# Nightly sync (synthetic)

The nightly job copies the day's records from the vendor API into the reporting store at 02:00 every night.
Failures are rare. When the API times out, the job exits, and nobody is paged until someone notices the morning report is stale.
The reporting team needs the data fresh by 07:00.
The job is idempotent per day: a rerun overwrites that day's partial copy.
